/* Görsel dosya deposu (ana süreç). Görseller localStorage'a SIĞMAZ (yaklaşık 5 MB sınır), bu yüzden kullanıcı veri
   klasöründe dosya olarak tutulur: <hash>.<png|jpg|webp> (orijinal), <hash>.thumb.png, <hash>.preview.<png|jpg>.
   Dosya adları yalnızca doğrulanmış hash + sabit uzantılardan üretilir: yol manipülasyonu (path traversal) mümkün değildir.
   Veriler şifrelenmez ve hiçbir yere gönderilmez. fs/path dışarıdan verilir (test edilebilirlik). */
"use strict";

const HASH_RE = /^[a-f0-9]{32}$/;
const FORMATS = ["png", "jpg", "webp"];
const MIME = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const ALL_NAMES = ["png", "jpg", "webp", "thumb.png", "preview.png", "preview.jpg"];
const FILE_RE = /^([a-f0-9]{32})\.(png|jpg|webp|thumb\.png|preview\.png|preview\.jpg)(\.\d+\.tmp)?$/;

const isHash = (h) => typeof h === "string" && HASH_RE.test(h);
const isFormat = (f) => FORMATS.includes(f);

function createImageStore({ fs, path, dir, now = Date.now }) {
  const file = (name) => path.join(dir, name);
  const gone = (e) => e && e.code === "ENOENT";

  async function init() { await fs.mkdir(dir, { recursive: true, mode: 0o700 }); }
  async function exists(name) { try { await fs.access(file(name)); return true; } catch { return false; } }
  async function writeAtomic(name, data) { // Yarım yazılmış dosya asla görünmez
    const tmp = file(`${name}.${process.pid}.tmp`);
    await fs.writeFile(tmp, data, { mode: 0o600 });
    await fs.rename(tmp, file(name));
  }

  const has = (hash, fmt) => (isHash(hash) && isFormat(fmt) ? exists(`${hash}.${fmt}`) : Promise.resolve(false));
  const hasThumb = (hash) => (isHash(hash) ? exists(`${hash}.thumb.png`) : Promise.resolve(false));

  async function save(hash, fmt, { original, thumb, preview, previewExt }) {
    if (!isHash(hash) || !isFormat(fmt) || !original) throw new TypeError("geçersiz görsel");
    await init();
    if (thumb) await writeAtomic(`${hash}.thumb.png`, thumb);
    if (preview && (previewExt === "png" || previewExt === "jpg")) await writeAtomic(`${hash}.preview.${previewExt}`, preview);
    await writeAtomic(`${hash}.${fmt}`, original); // orijinal EN SON yazılır: varlığı "kayıt tamam" demektir
  }

  /** variant: "thumb" | "preview" | "full". Dosya yoksa null döner. */
  async function read(hash, fmt, variant) {
    if (!isHash(hash) || !isFormat(fmt)) return null;
    const tries = variant === "thumb" ? [[`${hash}.thumb.png`, MIME.png]]
      : variant === "preview" ? [[`${hash}.preview.png`, MIME.png], [`${hash}.preview.jpg`, MIME.jpg], [`${hash}.${fmt}`, MIME[fmt]]]
      : variant === "full" ? [[`${hash}.${fmt}`, MIME[fmt]]] : [];
    for (const [name, mime] of tries) {
      try { return { mime, data: await fs.readFile(file(name)) }; } catch (e) { if (!gone(e)) throw e; }
    }
    return null;
  }

  async function remove(hashes) {
    let n = 0;
    for (const h of Array.isArray(hashes) ? hashes : []) {
      if (!isHash(h)) continue;
      for (const s of ALL_NAMES) { try { await fs.unlink(file(`${h}.${s}`)); n++; } catch (e) { if (!gone(e)) throw e; } }
    }
    return n;
  }

  /** Hiçbir kayıtta kullanılmayan (yetim) dosyaları siler. Yalnızca KENDİ adlandırma desenimize uyan ve en az minAgeMs
      eski dosyalara dokunur: yeni yakalanıp henüz kaydedilmemiş görseller ve yabancı dosyalar silinmez. */
  async function gc(keep, minAgeMs) {
    let names;
    try { names = await fs.readdir(dir); } catch { return 0; }
    let n = 0;
    for (const name of names) {
      const m = FILE_RE.exec(name);
      if (!m || (!m[3] && keep.has(m[1]))) continue;
      try {
        const st = await fs.stat(file(name));
        if (now() - st.mtimeMs < minAgeMs) continue;
        await fs.unlink(file(name)); n++;
      } catch (e) { if (!gone(e)) throw e; }
    }
    return n;
  }

  return { init, has, hasThumb, save, read, remove, gc };
}

module.exports = { createImageStore, isHash, isFormat, MIME };
