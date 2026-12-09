const test = require("node:test");
const assert = require("node:assert");
const fx = require("./fixtures.js");
const { imageInfo } = require("../image-info.js");
const { pngHeader, jpegHeader } = require("./image-helpers.js");

test("gerçek PNG / JPEG / WEBP dosyalarının biçim ve boyutu doğru okunur", () => {
  assert.deepStrictEqual(imageInfo(fx.png), { fmt: "png", w: 7, h: 5 });
  assert.deepStrictEqual(imageInfo(fx.pngBig), { fmt: "png", w: 64, h: 48 });
  assert.deepStrictEqual(imageInfo(fx.jpg), { fmt: "jpg", w: 9, h: 6 });
  assert.deepStrictEqual(imageInfo(fx.webp), { fmt: "webp", w: 11, h: 4 });
});
test("yalnızca başlığa bakılır: kesilmiş (ilk 40 bayt) PNG de boyutu verir", () => {
  assert.deepStrictEqual(imageInfo(fx.pngBig.subarray(0, 40)), { fmt: "png", w: 64, h: 48 });
});
test("sentetik başlıklar: büyük PNG ve JPEG", () => {
  assert.deepStrictEqual(imageInfo(pngHeader(12000, 8000)), { fmt: "png", w: 12000, h: 8000 });
  assert.deepStrictEqual(imageInfo(jpegHeader(4032, 3024)), { fmt: "jpg", w: 4032, h: 3024 });
});
test("sentetik WEBP: VP8X ve VP8L (kayıpsız) boyutları", () => {
  const x = Buffer.alloc(30); x.write("RIFF", 0, "latin1"); x.write("WEBP", 8, "latin1"); x.write("VP8X", 12, "latin1");
  x.writeUIntLE(1999, 24, 3); x.writeUIntLE(999, 27, 3);
  assert.deepStrictEqual(imageInfo(x), { fmt: "webp", w: 2000, h: 1000 });
  const l = Buffer.alloc(30); l.write("RIFF", 0, "latin1"); l.write("WEBP", 8, "latin1"); l.write("VP8L", 12, "latin1"); l[20] = 0x2f;
  const W = 4095, H = 2047; l[21] = W & 255; l[22] = ((W >> 8) & 0x3f) | ((H & 3) << 6); l[23] = (H >> 2) & 255; l[24] = (H >> 10) & 15;
  assert.deepStrictEqual(imageInfo(l), { fmt: "webp", w: 4096, h: 2048 });
});
test("geçersiz girdiler null döner ve çökmez", () => {
  for (const b of [null, undefined, Buffer.alloc(0), Buffer.alloc(10), Buffer.from("merhaba dünya, bu bir görsel değil"), Buffer.alloc(64, 0xff),
    pngHeader(0, 5), pngHeader(5, 0), pngHeader(2e6, 5), Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xda]), Buffer.alloc(40)])])
    assert.strictEqual(imageInfo(b), null);
});
test("PNG imzası var ama IHDR yok: null", () => {
  const b = pngHeader(5, 5); b.write("XXXX", 12, "latin1");
  assert.strictEqual(imageInfo(b), null);
});
test("rastgele baytlar hiçbir zaman istisna fırlatmaz", () => {
  const crypto = require("node:crypto");
  for (let i = 0; i < 300; i++) { const b = crypto.randomBytes(1 + (i % 120)); if (i % 3 === 0) { b[0] = 0xff; b[1] = 0xd8; b[2] = 0xff; } assert.doesNotThrow(() => imageInfo(b)); }
});
