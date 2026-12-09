const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const crypto = require("node:crypto");
const fx = require("./fixtures.js");
const { createImageStore } = require("../image-store.js");
const { createImageCapture } = require("../image-capture.js");
const { pngHeader, jpegHeader, FakeItem, fakeClipboard, fakeNativeImage } = require("./image-helpers.js");

const sha = (b) => crypto.createHash("sha256").update(b).digest("hex").slice(0, 32);

async function setup({ types = null, ni = {}, cap = {}, clipboard } = {}) {
  const dir = path.join(await fs.mkdtemp(path.join(os.tmpdir(), "cv-cap-")), "images");
  const store = createImageStore({ fs, path, dir });
  const cb = clipboard || fakeClipboard(types);
  const nat = fakeNativeImage(ni);
  let t = 0;
  const c = createImageCapture({ clipboard: cb, ClipboardItem: FakeItem, nativeImage: nat, store, now: () => t, ...cap });
  return { c, cb, st: cb.st, store, nat, dir, ls: async () => (await fs.readdir(dir)).sort(), at: (x) => { t = x; } };
}

test("yeni PNG: orijinal bayt AYNEN saklanır, hash SHA-256, küçük resim üretilir", async () => {
  const s = await setup({ types: { "image/png": fx.pngBig } });
  const r = await s.c.check();
  const h = sha(fx.pngBig);
  assert.strictEqual(r.status, "new");
  assert.deepStrictEqual(r.meta, { hash: h, fmt: "png", w: 64, h: 48, bytes: fx.pngBig.length, thumb: true });
  assert.deepStrictEqual((await s.store.read(h, "png", "full")).data, fx.pngBig); // kalite kaybı yok: birebir aynı baytlar
  assert.deepStrictEqual(await s.ls(), [`${h}.png`, `${h}.thumb.png`]);
  assert.deepStrictEqual(s.nat.calls.resize, []); // 64x48 zaten küçük: yeniden boyutlandırma yok
});
test("büyük görsel: küçük resim 256, önizleme 1600 kenara indirilir; orijinal dokunulmaz", async () => {
  const big = Buffer.concat([pngHeader(3200, 1600), Buffer.alloc(50, 7)]);
  const s = await setup({ types: { "image/png": big } });
  const r = await s.c.check();
  assert.strictEqual(r.status, "new");
  assert.deepStrictEqual(s.nat.calls.resize, [[256, 128], [1600, 800]]);
  assert.deepStrictEqual(await s.ls(), [`${r.meta.hash}.png`, `${r.meta.hash}.preview.png`, `${r.meta.hash}.thumb.png`]);
  assert.deepStrictEqual((await s.store.read(r.meta.hash, "png", "full")).data, big);
});
test("büyük JPEG: önizleme JPEG olarak üretilir", async () => {
  const s = await setup({ types: { "image/jpeg": Buffer.concat([jpegHeader(4000, 3000), Buffer.alloc(20)]) } });
  const r = await s.c.check();
  assert.strictEqual(r.meta.fmt, "jpg");
  assert.strictEqual(s.nat.calls.toJPEG, 1);
  assert.ok((await s.ls()).includes(`${r.meta.hash}.preview.jpg`));
});
test("aynı görsel: zamanlama kısıtı, sonra 'same'; zorla kontrol 'duplicate' ve aynı meta; farklı görsel 'new'", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  const first = await s.c.check();
  s.at(100); assert.strictEqual((await s.c.check()).status, "throttled");
  s.at(3000); assert.strictEqual((await s.c.check()).status, "same");
  const forced = await s.c.check({ force: true });
  assert.strictEqual(forced.status, "duplicate");
  assert.deepStrictEqual(forced.meta, first.meta);
  s.st.types = { "image/png": fx.pngBig }; s.at(9000);
  assert.strictEqual((await s.c.check()).status, "new");
  assert.strictEqual((await s.ls()).filter((n) => n.endsWith(".png") && !n.includes("thumb")).length, 2);
});
test("dosya zaten depoda ise (kayıt silinmiş) yeniden yazılmaz, 'duplicate' döner", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  await s.c.check(); s.at(5000); s.c.resetSeen();
  assert.strictEqual((await s.c.check()).status, "duplicate");
});
test("panoda görsel yok: none; metin de değil", async () => {
  assert.strictEqual((await (await setup({ types: null })).c.check()).status, "none");
  assert.strictEqual((await (await setup({ types: { "text/plain": Buffer.from("merhaba") } })).c.check()).status, "none");
});
test("geçersiz/bozuk görsel: skipped 'invalid'; aynı bozuk içerik tekrar bildirilmez; hiçbir dosya yazılmaz", async () => {
  const s = await setup({ types: { "image/png": Buffer.from("bu bir görsel değil, sadece metin bayt dizisi") } });
  assert.deepStrictEqual(await s.c.check(), { status: "skipped", reason: "invalid" });
  s.at(3000); assert.strictEqual((await s.c.check()).status, "same");
  const dirExists = await fs.access(s.dir).then(() => true, () => false);
  assert.strictEqual(dirExists ? (await s.ls()).length : 0, 0); // bozuk görsel için hiçbir dosya yazılmadı
});
test("çok büyük dosya: blob boyutundan elenir, baytlar HİÇ okunmaz (bellek)", async () => {
  const s = await setup({ types: { "image/png": fx.png }, cap: { maxBytes: 100 } });
  s.st.blobSize = 5e6;
  assert.deepStrictEqual(await s.c.check(), { status: "skipped", reason: "too_big" });
  assert.strictEqual(s.st.arrayBufferCalls, 0);
});
test("çok yüksek çözünürlük (piksel sınırı): decode edilmeden elenir", async () => {
  const s = await setup({ types: { "image/png": pngHeader(10000, 10000) } });
  assert.deepStrictEqual(await s.c.check(), { status: "skipped", reason: "too_big" });
  assert.deepStrictEqual(s.nat.calls.resize, []);
});
test("PNG ve JPEG birlikte varsa kayıpsız PNG seçilir; yalnızca JPEG varsa jpg saklanır", async () => {
  const both = await setup({ types: { "image/jpeg": fx.jpg, "image/png": fx.png } });
  assert.strictEqual((await both.c.check()).meta.fmt, "png");
  const jp = await setup({ types: { "image/jpeg": fx.jpg } });
  const r = await jp.c.check();
  assert.deepStrictEqual([r.meta.fmt, r.meta.w, r.meta.h], ["jpg", 9, 6]);
});
test("WEBP desteklenir; nativeImage çözemese bile orijinal saklanır, küçük resim 'false'", async () => {
  const s = await setup({ types: { "image/webp": fx.webp }, ni: { undecodable: true } });
  const r = await s.c.check();
  assert.deepStrictEqual([r.status, r.meta.fmt, r.meta.thumb], ["new", "webp", false]);
  assert.deepStrictEqual((await s.store.read(r.meta.hash, "webp", "full")).data, fx.webp);
});
test("küçük resim üretimi hata fırlatırsa orijinal yine kaydedilir", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  s.nat.createFromBuffer = () => { throw new Error("decode patladı"); };
  const orig = console.warn; console.warn = () => {};
  try { const r = await s.c.check(); assert.deepStrictEqual([r.status, r.meta.thumb], ["new", false]); } finally { console.warn = orig; }
});
test("pano okuma hatası: 'error' döner, istisna fırlatmaz; sonraki kontrol çalışır", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  s.st.readError = true;
  const orig = console.error; console.error = () => {};
  try { assert.strictEqual((await s.c.check()).status, "error"); } finally { console.error = orig; }
  s.st.readError = false;
  assert.strictEqual((await s.c.check()).status, "new");
});
test("has() olmayan/hata veren panoda da read() ile çalışır", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  s.cb.has = async () => { throw new Error("yok"); };
  assert.strictEqual((await s.c.check()).status, "none"); // has hep başarısız: görsel yok sayılır, çökmez
  delete s.cb.has;
  assert.strictEqual((await s.c.check()).status, "new");
});
test("eski API (Electron < 44: readImage) desteklenir; boş görsel 'none'", async () => {
  const img = { isEmpty: () => false, toPNG: () => fx.png };
  const s = await setup({ clipboard: { readImage: async () => img } });
  assert.strictEqual((await s.c.check()).status, "new");
  const e = await setup({ clipboard: { readImage: async () => ({ isEmpty: () => true }) } });
  assert.strictEqual((await e.c.check()).status, "none");
});
test("eşzamanlı iki kontrol: biri 'busy' döner (çift kayıt/çift bellek yok)", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  const rs = await Promise.all([s.c.check(), s.c.check()]);
  assert.deepStrictEqual(rs.map((r) => r.status).sort(), ["busy", "new"]);
});

// ---- Geri kopyalama
test("copy PNG: panoya image/png olarak AYNI baytlarla yazılır; sonra yeni kayıt sayılmaz", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  const { meta } = await s.c.check();
  s.st.types = null; // pano başka şeye geçmiş
  assert.deepStrictEqual(await s.c.copyToClipboard(meta.hash, "png"), { ok: true });
  assert.deepStrictEqual(s.st.types["image/png"], fx.png);
  s.at(10000);
  assert.strictEqual((await s.c.check()).status, "same"); // kendi yazdığımız görsel izlemede yeni kayıt olmaz
});
test("copy: panonun yeniden kodladığı baytlar farklı olsa bile kendi görselimiz yeni kayıt olmaz", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  const { meta } = await s.c.check();
  const reenc = Buffer.concat([fx.png, Buffer.from([0])]); // farklı baytlar (pano farklı kodladı)
  s.cb.write = async () => { s.st.types = { "image/png": reenc }; };
  await s.c.copyToClipboard(meta.hash, "png"); s.at(10000);
  assert.strictEqual((await s.c.check()).status, "same");
});
test("copy JPEG: nativeImage ile PNG'ye çevrilip yazılır", async () => {
  const s = await setup({ types: { "image/jpeg": fx.jpg } });
  const { meta } = await s.c.check();
  assert.deepStrictEqual(await s.c.copyToClipboard(meta.hash, "jpg"), { ok: true });
  assert.deepStrictEqual(s.st.types["image/png"], Buffer.from("PNG:9x6"));
});
test("copy hataları: dosya yok, decode edilemiyor, pano desteklemiyor, yazma hatası", async () => {
  const s = await setup({ types: { "image/jpeg": fx.jpg } });
  const { meta } = await s.c.check();
  assert.deepStrictEqual(await s.c.copyToClipboard("d".repeat(32), "png"), { ok: false, reason: "missing" });
  assert.deepStrictEqual(await s.c.copyToClipboard("../x", "png"), { ok: false, reason: "missing" });
  s.nat.createFromBuffer = () => ({ isEmpty: () => true });
  assert.deepStrictEqual(await s.c.copyToClipboard(meta.hash, "jpg"), { ok: false, reason: "decode" });
  const p = await setup({ types: { "image/png": fx.png } });
  const pm = (await p.c.check()).meta;
  p.st.writeError = true;
  assert.deepStrictEqual(await p.c.copyToClipboard(pm.hash, "png"), { ok: false, reason: "write" });
  delete p.cb.write;
  assert.deepStrictEqual(await p.c.copyToClipboard(pm.hash, "png"), { ok: false, reason: "unsupported" });
});
test("copy: eski API (writeImage) ile de çalışır", async () => {
  const s = await setup({ types: { "image/png": fx.png } });
  const { meta } = await s.c.check();
  let written = null;
  delete s.cb.write; s.cb.writeImage = async (img) => { written = img; };
  assert.deepStrictEqual(await s.c.copyToClipboard(meta.hash, "png"), { ok: true });
  assert.ok(written);
});
