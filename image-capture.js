/* Panodaki görseli okur, doğrular, kopya kontrolü yapar ve depoya kaydeder (ana süreç).
   Electron 44+ clipboard API'si (read/has/write + ClipboardItem) kullanılır; eski sürümler için readImage/writeImage'a düşer.
   Pano PNG/JPEG/WEBP baytlarını veriyorsa ORİJİNAL baytlar yeniden kodlanmadan saklanır (kalite/çözünürlük korunur).
   Kopya kontrolü: görsel baytlarının SHA-256 özeti (ilk 128 bit). Aynı baytlar = aynı görsel. */
"use strict";
const nodeCrypto = require("crypto");
const { imageInfo } = require("./image-info.js");

const PREFERRED = ["image/png", "image/jpeg", "image/webp"]; // PNG kayıpsızdır, önce o aranır
const THUMB_EDGE = 256, PREVIEW_EDGE = 1600;

function createImageCapture({
  clipboard, ClipboardItem, nativeImage, store, crypto = nodeCrypto, BlobCtor = globalThis.Blob,
  maxBytes = 50 * 1024 * 1024, maxPixels = 36e6, recheckMs = 2500, now = Date.now,
}) {
  let seen = null, nextAt = 0, busy = false;
  const sha = (bytes) => crypto.createHash("sha256").update(bytes).digest("hex").slice(0, 32);

  // Döner: { bytes } | { skipped: "too_big", key } | null (panoda görsel yok)
  async function readClipboardImage() {
    if (typeof clipboard.has === "function") { // Ucuz ön kontrol: görsel yoksa hiçbir şey okunmaz
      let any = false;
      for (const m of PREFERRED) { try { if (await clipboard.has(m)) { any = true; break; } } catch { /* yoksay */ } }
      if (!any) return null;
    }
    if (typeof clipboard.read === "function") {
      const items = await clipboard.read();
      for (const it of items || []) {
        const types = Array.from(it.types || []);
        for (const m of PREFERRED) {
          if (!types.includes(m)) continue;
          const blob = await it.getType(m);
          if (blob.size > maxBytes) return { skipped: "too_big", key: `${m}:${blob.size}` };
          return { bytes: Buffer.from(await blob.arrayBuffer()) };
        }
      }
      return null;
    }
    if (typeof clipboard.readImage === "function") { // Electron < 44
      const img = await clipboard.readImage();
      if (!img || img.isEmpty()) return null;
      const bytes = img.toPNG();
      return bytes.length > maxBytes ? { skipped: "too_big", key: `png:${bytes.length}` } : { bytes };
    }
    return null;
  }

  async function persist(hash, info, bytes) {
    let thumb = null, preview = null, previewExt = null;
    try {
      const img = nativeImage.createFromBuffer(bytes);
      if (!img.isEmpty()) {
        const { width, height } = img.getSize(), edge = Math.max(width, height);
        const scaled = (e) => { const k = e / edge; return img.resize({ width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)), quality: "good" }); };
        thumb = (edge > THUMB_EDGE ? scaled(THUMB_EDGE) : img).toPNG();
        if (edge > PREVIEW_EDGE) {
          const p = scaled(PREVIEW_EDGE);
          if (info.fmt === "jpg") { preview = p.toJPEG(85); previewExt = "jpg"; } else { preview = p.toPNG(); previewExt = "png"; }
        }
      }
    } catch (e) { console.warn("ClipVault: küçük resim üretilemedi:", e && e.message); } // orijinal yine de saklanır
    await store.save(hash, info.fmt, { original: bytes, thumb, preview, previewExt });
  }

  /** Durumlar: new | duplicate | same | none | throttled | busy | skipped (reason: too_big|invalid) | error
      force=true (elle "Panodan ekle"): kısıtlama ve "aynı görsel" kısa devresi atlanır. */
  async function check({ force = false } = {}) {
    if (busy) return { status: "busy" };
    if (!force && now() < nextAt) return { status: "throttled" };
    busy = true;
    try {
      const got = await readClipboardImage();
      if (!got) { seen = null; return { status: "none" }; }
      if (got.skipped) {
        if (!force && seen === got.key) { nextAt = now() + recheckMs; return { status: "same" }; }
        seen = got.key; nextAt = now() + recheckMs;
        return { status: "skipped", reason: got.skipped };
      }
      const hash = sha(got.bytes), info = imageInfo(got.bytes);
      if (!force && seen === hash) { nextAt = now() + recheckMs; return { status: "same" }; }
      seen = hash; nextAt = now() + recheckMs;
      if (!info) return { status: "skipped", reason: "invalid" };
      if (info.w * info.h > maxPixels) return { status: "skipped", reason: "too_big" };
      const isNew = !(await store.has(hash, info.fmt));
      if (isNew) await persist(hash, info, got.bytes);
      return { status: isNew ? "new" : "duplicate", meta: { hash, fmt: info.fmt, w: info.w, h: info.h, bytes: got.bytes.length, thumb: await store.hasThumb(hash) } };
    } catch (e) {
      console.error("ClipVault: görsel okuma hatası:", e);
      return { status: "error" };
    } finally { busy = false; }
  }

  /** Kayıtlı görseli panoya yazar. PNG doğrudan; JPEG/WEBP nativeImage ile PNG'ye çevrilir (pano PNG bekler). */
  async function copyToClipboard(hash, fmt) {
    let r;
    try { r = await store.read(hash, fmt, "full"); } catch { return { ok: false, reason: "missing" }; }
    if (!r) return { ok: false, reason: "missing" };
    let png = r.data;
    if (fmt !== "png") {
      try { const img = nativeImage.createFromBuffer(r.data); if (img.isEmpty()) return { ok: false, reason: "decode" }; png = img.toPNG(); }
      catch { return { ok: false, reason: "decode" }; }
    }
    if (busy) return { ok: false, reason: "busy" };
    busy = true;
    try {
      if (typeof clipboard.write === "function" && ClipboardItem) {
        await clipboard.write([new ClipboardItem({ "image/png": new BlobCtor([new Uint8Array(png)], { type: "image/png" }) })]);
      } else if (typeof clipboard.writeImage === "function") await clipboard.writeImage(nativeImage.createFromBuffer(png));
      else return { ok: false, reason: "unsupported" };
      // Geri oku: panonun yeniden kodladığı baytlar da "görülmüş" sayılsın, yoksa kendi kopyamız yeni kayıt olurdu.
      try { const back = await readClipboardImage(); seen = back && back.bytes ? sha(back.bytes) : hash; } catch { seen = hash; }
      nextAt = now() + recheckMs;
      return { ok: true };
    } catch { return { ok: false, reason: "write" }; }
    finally { busy = false; }
  }

  return { check, copyToClipboard, resetSeen: () => { seen = null; } };
}

module.exports = { createImageCapture, PREFERRED, THUMB_EDGE, PREVIEW_EDGE };
