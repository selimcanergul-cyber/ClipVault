const test = require("node:test");
const assert = require("node:assert");
const H = require("../history.js");

const IMG = (n, o = {}) => ({ hash: String(n).repeat(32).slice(0, 32).replace(/[^a-f0-9]/g, "a"), fmt: "png", w: 100, h: 50, bytes: 1000, thumb: true, ...o });
const imgClip = (n, extra = {}, imgExtra = {}) => ({ id: "i" + n, text: "100×50 PNG", kind: "image", fav: false, tags: [], ts: 1000, img: IMG(n, imgExtra), ...extra });
const txt = (t, extra = {}) => ({ id: "t-" + t, text: t, kind: "text", fav: false, tags: [], ts: 1000, ...extra });
const create = (m) => ({ id: "yeni-" + m.hash.slice(0, 2), text: H.imageLabel(m), kind: "image", fav: false, tags: [], ts: 0, img: m });

test("upsertImage: yeni görsel en üste eklenir, meta temizlenir", () => {
  const clips = [txt("a")];
  const r = H.upsertImage(clips, { ...IMG("b"), ekstra: "x" }, { create, now: () => 5 });
  assert.deepStrictEqual([r.duplicate, clips.length, clips[0].kind, clips[0].ts, "ekstra" in clips[0].img], [false, 2, "image", 5, false]);
  assert.strictEqual(clips[0].text, "100×50 PNG");
});
test("upsertImage: AYNI hash tekrar gelirse yeni kayıt OLUŞMAZ; mevcut kayıt en üste taşınır; id/etiket/favori/ek alan korunur, ts güncellenir", () => {
  const eski = imgClip("c", { id: "kalici", fav: true, tags: ["tatil", "x"], ts: 1000, not: "ek" });
  const clips = [txt("a"), txt("b"), eski];
  const r = H.upsertImage(clips, IMG("c"), { create, now: () => 9000 });
  assert.strictEqual(r.clip, eski);
  assert.deepStrictEqual(clips.map((c) => c.id), ["kalici", "t-a", "t-b"]);
  assert.deepStrictEqual([eski.fav, eski.tags, eski.ts, eski.not], [true, ["tatil", "x"], 9000, "ek"]);
});
test("upsertImage: aynı görsel tekrar tekrar kopyalanınca tek kayıt kalır; küçük resim sonradan gelirse güncellenir", () => {
  const clips = [];
  H.upsertImage(clips, IMG("d", { thumb: false }), { create });
  for (let i = 0; i < 5; i++) H.upsertImage(clips, IMG("d", { thumb: true }), { create, now: () => i });
  assert.deepStrictEqual([clips.length, clips[0].img.thumb], [1, true]);
});
test("upsertImage: farklı hash yeni kayıt; geçersiz meta null ve liste değişmez", () => {
  const clips = [imgClip("e")];
  assert.strictEqual(H.upsertImage(clips, IMG("f"), { create }).duplicate, false);
  assert.strictEqual(clips.length, 2);
  for (const bad of [null, {}, { ...IMG("a"), hash: "../x" }, { ...IMG("a"), fmt: "gif" }, { ...IMG("a"), w: 0 }, { ...IMG("a"), bytes: -1 }, { ...IMG("a"), w: 1.5 }, "x"])
    assert.strictEqual(H.upsertImage(clips, bad, { create }), null);
  assert.strictEqual(clips.length, 2);
  assert.throws(() => H.upsertImage(clips, IMG("a"), {}), /create/);
});
test("metin kayıtları görsellerle karışmaz: metin tekrarı görseli etkilemez, boş metinli görsel metin olarak eşleşmez", () => {
  const clips = [imgClip("a", { text: "" }), txt("kod")];
  assert.strictEqual(H.upsert(clips, "kod", { create: (t) => txt(t) }).duplicate, true);
  assert.strictEqual(H.upsert(clips, "yeni", { create: (t) => txt(t) }).duplicate, false);
  assert.strictEqual(clips.filter((c) => c.kind === "image").length, 1);
});
test("mergeDuplicates: görseller metin anahtarıyla karışmaz; aynı hash'li görseller birleşir; hash'siz görsel atlanır", () => {
  const clips = [imgClip("a", { text: "" }), imgClip("b", { text: "" }), txt("x"), imgClip("a", { id: "eski", fav: true, tags: ["t"], text: "" })];
  assert.strictEqual(H.mergeDuplicates(clips), 1);
  assert.deepStrictEqual(clips.map((c) => c.id), ["ia", "ib", "t-x"]);
  assert.deepStrictEqual([clips[0].fav, clips[0].tags], [true, ["t"]]);
  const bozuk = [{ kind: "image", text: "" }, { kind: "image", text: "" }];
  assert.doesNotThrow(() => H.mergeDuplicates(bozuk));
  assert.strictEqual(bozuk.length, 2);
});
test("prune: sınır aşılınca silinen kayıtlar 'into' listesine eklenir (görsel dosyaları silinebilsin); favoriler korunur", () => {
  const clips = [txt("1"), imgClip("a"), txt("3", { fav: true }), imgClip("b")];
  const gone = [];
  assert.strictEqual(H.prune(clips, 2, gone), 2);
  assert.deepStrictEqual(gone.map((c) => c.id), ["ib", "ia"]);
  assert.deepStrictEqual(clips.map((c) => c.id), ["t-1", "t-3"]);
  assert.strictEqual(H.prune([txt("a")], 5), 0); // 'into' isteğe bağlı: eski kullanım bozulmaz
});
test("pruneImages: toplam boyut aşılınca en eski favori olmayan görseller silinir; en yeni ve favoriler korunur", () => {
  const clips = [imgClip("a", {}, { bytes: 400 }), imgClip("b", { fav: true }, { bytes: 400 }), txt("x"), imgClip("c", {}, { bytes: 400 }), imgClip("d", {}, { bytes: 400 })];
  const gone = [];
  assert.strictEqual(H.pruneImages(clips, 1000, gone), 2);
  assert.deepStrictEqual(gone.map((c) => c.id), ["id", "ic"]);
  assert.deepStrictEqual(clips.map((c) => c.id), ["ia", "ib", "t-x"]);
  const tek = [imgClip("a", {}, { bytes: 900 })];
  assert.strictEqual(H.pruneImages(tek, 100), 0); // tek/en yeni kayıt asla silinmez
  assert.strictEqual(H.pruneImages([txt("a")], 0), 0);
});
test("imageHashes yalnızca görsel kayıtların hash'lerini verir", () => {
  assert.deepStrictEqual(H.imageHashes([txt("a"), imgClip("b"), { kind: "image" }, null]), [IMG("b").hash]);
});

// ---- Doğrulama ve migrasyon
test("sanitizeClip: ESKİ METİN kayıtları eskisi gibi korunur (id, etiket, favori, ts); bilinmeyen tür 'text' olur", () => {
  const eski = { id: "x1", text: "merhaba", kind: "link", fav: true, tags: ["a", 5, "b"], ts: 1700000000000, gereksiz: 1 };
  assert.deepStrictEqual(H.sanitizeClip(eski), { id: "x1", text: "merhaba", kind: "link", fav: true, tags: ["a", "b"], ts: 1700000000000 });
  assert.strictEqual(H.sanitizeClip({ text: "t", kind: "bilinmiyor" }).kind, "text");
  assert.deepStrictEqual(H.sanitizeClip({ id: 1, text: "", tags: "x" }).tags, []);
});
test("sanitizeClip: geçerli görsel kaydı korunur (etiket/favori/id), geçersizleri atılır", () => {
  const c = H.sanitizeClip({ ...imgClip("a", { id: "k", fav: true, tags: ["t"], ts: 5 }), kotu: "alan" });
  assert.deepStrictEqual(c, { id: "k", fav: true, tags: ["t"], ts: 5, text: "100×50 PNG", kind: "image", img: IMG("a") });
  for (const bad of [null, 5, "x", { kind: "image" }, { kind: "image", img: { hash: "zz" } }, { kind: "image", img: { ...IMG("a"), fmt: "exe" } }, { id: "1" }, { text: 5 }])
    assert.strictEqual(H.sanitizeClip(bad), null);
});
test("migrate: v1 verisi v2'ye yükseltilir, metin kayıtları ve ayarlar aynen kalır", () => {
  const v1 = { v: 1, clips: [txt("a"), txt("b")], tagTs: { a: 1 }, set: { filter: true } };
  const m = H.migrate(JSON.parse(JSON.stringify(v1)));
  assert.deepStrictEqual([m.v, m.clips, m.tagTs, m.set], [2, v1.clips, v1.tagTs, v1.set]);
  assert.strictEqual(H.migrate({ clips: [] }).v, 2); // sürümsüz (çok eski) veri
  assert.deepStrictEqual(H.migrate({ v: 1 }).clips, []);
  assert.strictEqual(H.migrate({ v: 3, clips: [] }).v, 3); // gelecek sürüm düşürülmez
  for (const bad of [null, undefined, 5, "x", []]) assert.strictEqual(H.migrate(bad), null);
});
test("uçtan uca: v1 depolama -> sanitize -> görsel ekle -> kaydet -> tekrar yükle: hiçbir veri kaybolmaz", () => {
  const stored = { v: 1, clips: [txt("eski metin", { fav: true, tags: ["is"] }), txt("kod", { kind: "code" })] };
  const loaded = H.migrate(JSON.parse(JSON.stringify(stored)));
  const clips = loaded.clips.map(H.sanitizeClip).filter(Boolean);
  H.upsertImage(clips, IMG("a"), { create });
  const again = JSON.parse(JSON.stringify({ ...loaded, clips })).clips.map(H.sanitizeClip).filter(Boolean);
  assert.deepStrictEqual(again.map((c) => c.id), ["yeni-aa", "t-eski metin", "t-kod"]);
  assert.deepStrictEqual([again[1].fav, again[1].tags, again[2].kind], [true, ["is"], "code"]);
});
