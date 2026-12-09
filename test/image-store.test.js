const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createImageStore } = require("../image-store.js");

const H1 = "a".repeat(32), H2 = "b".repeat(32), H3 = "c".repeat(32);
async function setup(opts = {}) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "cv-store-"));
  const dir = path.join(root, "images");
  const store = createImageStore({ fs, path, dir, ...opts });
  return { root, dir, store, ls: async () => (await fs.readdir(dir)).sort() };
}
const buf = (s) => Buffer.from(s);

test("save: orijinal, küçük resim ve önizleme yazılır; geçici dosya kalmaz", async () => {
  const s = await setup();
  await s.store.save(H1, "png", { original: buf("ORIG"), thumb: buf("THUMB"), preview: buf("PREV"), previewExt: "png" });
  assert.deepStrictEqual(await s.ls(), [`${H1}.png`, `${H1}.preview.png`, `${H1}.thumb.png`]);
  assert.strictEqual(await s.store.has(H1, "png"), true);
  assert.strictEqual(await s.store.hasThumb(H1), true);
});
test("read: full/thumb/preview doğru dosyayı ve MIME türünü verir", async () => {
  const s = await setup();
  await s.store.save(H1, "jpg", { original: buf("JPEGDATA"), thumb: buf("T"), preview: buf("P"), previewExt: "jpg" });
  assert.deepStrictEqual(await s.store.read(H1, "jpg", "full"), { mime: "image/jpeg", data: buf("JPEGDATA") });
  assert.deepStrictEqual(await s.store.read(H1, "jpg", "thumb"), { mime: "image/png", data: buf("T") });
  assert.deepStrictEqual(await s.store.read(H1, "jpg", "preview"), { mime: "image/jpeg", data: buf("P") });
});
test("read: önizleme yoksa orijinale düşer; dosya yoksa null", async () => {
  const s = await setup();
  await s.store.save(H1, "webp", { original: buf("WEBPDATA") });
  assert.deepStrictEqual(await s.store.read(H1, "webp", "preview"), { mime: "image/webp", data: buf("WEBPDATA") });
  assert.strictEqual(await s.store.read(H1, "webp", "thumb"), null);
  assert.strictEqual(await s.store.read(H2, "png", "full"), null);
});
test("geçersiz hash/biçim/varyant reddedilir; yol manipülasyonu mümkün değil", async () => {
  const s = await setup();
  await s.store.init();
  await fs.writeFile(path.join(s.root, "secret.png"), "GİZLİ");
  for (const h of ["../secret", "..", "a/b", "", null, 5, "A".repeat(32), "a".repeat(31)]) {
    assert.strictEqual(await s.store.read(h, "png", "full"), null);
    assert.strictEqual(await s.store.has(h, "png"), false);
    await assert.rejects(s.store.save(h, "png", { original: buf("x") }), TypeError);
  }
  assert.strictEqual(await s.store.read(H1, "exe", "full"), null);
  assert.strictEqual(await s.store.read(H1, "png", "../../secret"), null);
  await assert.rejects(s.store.save(H1, "gif", { original: buf("x") }), TypeError);
  await assert.rejects(s.store.save(H1, "png", {}), TypeError);
  assert.strictEqual(await fs.readFile(path.join(s.root, "secret.png"), "utf8"), "GİZLİ");
});
test("remove: tüm varyantları siler, geçersiz girdileri yok sayar, dışarıdaki dosyalara dokunmaz", async () => {
  const s = await setup();
  await s.store.save(H1, "png", { original: buf("a"), thumb: buf("t"), preview: buf("p"), previewExt: "png" });
  await s.store.save(H2, "png", { original: buf("b") });
  await fs.writeFile(path.join(s.root, "dokunma.txt"), "x");
  assert.strictEqual(await s.store.remove([H1, "../dokunma", 7, null]), 3);
  assert.deepStrictEqual(await s.ls(), [`${H2}.png`]);
  assert.strictEqual(await s.store.remove("liste degil"), 0);
  assert.strictEqual(await s.store.remove([H3]), 0); // olmayan dosya hata vermez
  assert.strictEqual(await fs.readFile(path.join(s.root, "dokunma.txt"), "utf8"), "x");
});
test("gc: kullanılmayan ESKİ dosyalar silinir; kullanılanlar, yeniler ve yabancı dosyalar silinmez", async () => {
  let t = Date.now();
  const s = await setup({ now: () => t });
  await s.store.save(H1, "png", { original: buf("a"), thumb: buf("t") });
  await s.store.save(H2, "png", { original: buf("b") });
  await fs.writeFile(path.join(s.dir, "yabanci.txt"), "bana dokunma");
  assert.strictEqual(await s.store.gc(new Set([H1]), 600000), 0); // hepsi yeni: hiçbir şey silinmez
  t += 20 * 60000;                                                // 20 dk sonra
  assert.strictEqual(await s.store.gc(new Set([H1]), 600000), 1); // yalnızca H2 (yetim ve eski)
  assert.deepStrictEqual(await s.ls(), [`${H1}.png`, `${H1}.thumb.png`, "yabanci.txt"]);
});
test("gc: boş liste ile bile yeni dosyalar silinmez (yarış koruması); eski geçici dosyalar temizlenir", async () => {
  let t = Date.now();
  const s = await setup({ now: () => t });
  await s.store.save(H1, "png", { original: buf("a") });
  await fs.writeFile(path.join(s.dir, `${H2}.png.123.tmp`), "yarım");
  assert.strictEqual(await s.store.gc(new Set(), 600000), 0);
  t += 20 * 60000;
  assert.strictEqual(await s.store.gc(new Set([H1]), 600000), 1);
  assert.deepStrictEqual(await s.ls(), [`${H1}.png`]);
});
test("gc: klasör yoksa 0 döner, hata vermez", async () => {
  const s = await setup();
  assert.strictEqual(await s.store.gc(new Set(), 0), 0);
});
