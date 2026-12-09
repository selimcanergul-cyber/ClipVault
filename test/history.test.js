const test = require("node:test");
const assert = require("node:assert");
const { keyOf, upsert, prune, mergeDuplicates } = require("../history.js");
const { createQuickPaste } = require("../quick-paste.js");

const mk = (text, extra = {}) => ({ id: "id-" + text, text, kind: "text", fav: false, tags: [], ts: 1000, ...extra });
const create = (t) => mk(t, { id: "yeni-" + t, ts: 0 });
const texts = (clips) => clips.map((c) => c.text);

// ---- Karşılaştırma anahtarı
test("keyOf: \\r\\n ve \\r, \\n ile eşitlenir", () => {
  assert.strictEqual(keyOf("a\r\nb\r\nc"), keyOf("a\nb\nc"));
  assert.strictEqual(keyOf("a\rb"), keyOf("a\nb"));
});
test("keyOf: Unicode NFC/NFD farkı (Türkçe karakterler) eşitlenir", () => {
  const s = "düşün şiir çağrı ığ";
  assert.notStrictEqual(s, s.normalize("NFD"));
  assert.strictEqual(keyOf(s), keyOf(s.normalize("NFD")));
});
test("keyOf: sıfır genişlikli karakterler ve sondaki boşluklar yok sayılır", () => {
  assert.strictEqual(keyOf("ab\u200Bcd\uFEFF"), "abcd");
  assert.strictEqual(keyOf("kod  \n\t "), "kod");
});
test("keyOf: baştaki girinti, iç boşluk ve büyük/küçük harf ANLAMLIDIR", () => {
  assert.notStrictEqual(keyOf("  foo"), keyOf("foo"));
  assert.notStrictEqual(keyOf("a  b"), keyOf("a b"));
  assert.notStrictEqual(keyOf("Foo"), keyOf("foo"));
  assert.notStrictEqual(keyOf("a\nb"), keyOf("a b"));
});
test("keyOf: null/undefined/sayı çökmez", () => {
  assert.strictEqual(keyOf(null), ""); assert.strictEqual(keyOf(undefined), ""); assert.strictEqual(keyOf(12), "12");
});

// ---- upsert: yeni kayıt / tekrar
test("farklı içerik: yeni kayıt en üste eklenir", () => {
  const clips = [mk("a")];
  const r = upsert(clips, "b", { create, now: () => 5 });
  assert.deepStrictEqual([r.duplicate, texts(clips), clips[0].ts], [false, ["b", "a"], 5]);
});
test("birebir tekrar: yeni kayıt OLUŞMAZ, mevcut kayıt en üste taşınır", () => {
  const clips = [mk("a"), mk("b"), mk("c")];
  const r = upsert(clips, "c", { create, now: () => 9 });
  assert.strictEqual(r.duplicate, true);
  assert.deepStrictEqual(texts(clips), ["c", "a", "b"]);
});
test("tekrar: id, etiket, favori, kind ve ek metadata KORUNUR; yalnızca ts güncellenir; nesne aynı kalır", () => {
  const eski = mk("kod", { id: "kalici-id", fav: true, tags: ["sql", "is"], kind: "code", ts: 1000, not: "ek alan" });
  const clips = [mk("x"), eski];
  const r = upsert(clips, "kod", { create, now: () => 2000 });
  assert.strictEqual(r.clip, eski); // aynı nesne
  assert.deepStrictEqual(clips[0], { id: "kalici-id", text: "kod", kind: "code", fav: true, tags: ["sql", "is"], ts: 2000, not: "ek alan" });
  assert.strictEqual(clips.length, 2);
});
test("tekrar: zaten en üstteyse yerinde kalır, ts güncellenir", () => {
  const clips = [mk("a"), mk("b")];
  upsert(clips, "a", { create, now: () => 7 });
  assert.deepStrictEqual([texts(clips), clips[0].ts], [["a", "b"], 7]);
});
test("tekrar: diğer kayıtların sırası bozulmaz", () => {
  const clips = [mk("1"), mk("2"), mk("3"), mk("4"), mk("5")];
  upsert(clips, "4", { create });
  assert.deepStrictEqual(texts(clips), ["4", "1", "2", "3", "5"]);
});
test("CRLF / NFD / sıfır genişlikli farklı sürüm tekrar sayılır; mevcut metin değiştirilmez", () => {
  const clips = [mk("satır1\nsatır2")];
  assert.strictEqual(upsert(clips, "satır1\r\nsatır2", { create }).duplicate, true);
  assert.strictEqual(upsert(clips, "satır1\nsatır2\u200B", { create }).duplicate, true);
  const tr = [mk("düşün")];
  assert.strictEqual(upsert(tr, "düşün".normalize("NFD"), { create }).duplicate, true);
  assert.deepStrictEqual([clips.length, clips[0].text, tr.length, tr[0].text], [1, "satır1\nsatır2", 1, "düşün"]);
});
test("sondaki boşluk/satır sonu farkı tekrar sayılır", () => {
  const clips = [mk("kod")];
  assert.strictEqual(upsert(clips, "kod \n\n", { create }).duplicate, true);
  assert.strictEqual(clips.length, 1);
});
test("anlamlı fark (girinti, büyük/küçük harf, iç boşluk) yeni kayıt oluşturur", () => {
  const clips = [mk("foo bar")];
  for (const t of ["  foo bar", "Foo bar", "foo  bar", "foo bar baz"]) assert.strictEqual(upsert(clips, t, { create }).duplicate, false);
  assert.strictEqual(clips.length, 5);
});
test("aynı içerik tekrar tekrar kopyalanınca hâlâ tek kayıt vardır", () => {
  const clips = [];
  for (let i = 0; i < 10; i++) upsert(clips, "aynı metin", { create, now: () => i });
  assert.strictEqual(clips.length, 1);
  assert.strictEqual(clips[0].ts, 9);
});
test("boş, yalnızca boşluk, yalnızca görünmez karakter ve null: null döner, liste değişmez", () => {
  const clips = [mk("a")];
  for (const t of ["", "  \n\t", "\u200B\uFEFF", null, undefined]) assert.strictEqual(upsert(clips, t, { create }), null);
  assert.deepStrictEqual(texts(clips), ["a"]);
});
test("create verilmezse anlaşılır hata fırlatır", () => {
  assert.throws(() => upsert([], "a", {}), /create/);
});
test("bozuk girdiler (null kayıt, metinsiz kayıt) çökmeye yol açmaz", () => {
  const clips = [null, { id: "x" }, mk("a")];
  assert.strictEqual(upsert(clips, "a", { create }).duplicate, true);
});
test("tekrar sonrası etiket ve favori verileri arama/filtreleme için hâlâ doğru", () => {
  const clips = [mk("a"), mk("sql sorgusu", { fav: true, tags: ["sql"] }), mk("c")];
  upsert(clips, "sql sorgusu", { create });
  assert.deepStrictEqual(clips.filter((c) => c.fav).map((c) => c.text), ["sql sorgusu"]);
  assert.deepStrictEqual(clips.filter((c) => c.tags.includes("sql")).map((c) => c.text), ["sql sorgusu"]);
  assert.deepStrictEqual(clips.filter((c) => c.text.includes("sorgu")).length, 1);
});

// ---- prune / mergeDuplicates
test("prune: en eski favori olmayanı siler, favorileri korur, yalnızca favori kalınca durur", () => {
  const clips = [mk("a"), mk("b", { fav: true }), mk("c"), mk("d", { fav: true })];
  assert.strictEqual(prune(clips, 2), 2);
  assert.deepStrictEqual(texts(clips), ["b", "d"]);
  assert.strictEqual(prune(clips, 1), 0); // yalnızca favori kaldı, sonsuz döngü yok
  assert.strictEqual(clips.length, 2);
});
test("mergeDuplicates: etiketler birleşir, favori korunur, en yeni kayıt (id/metin) kalır", () => {
  const clips = [mk("a\nb", { id: "yeni", ts: 3000, tags: ["x"] }), mk("z"), mk("a\r\nb", { id: "eski", ts: 1000, fav: true, tags: ["x", "y"] })];
  assert.strictEqual(mergeDuplicates(clips), 1);
  assert.deepStrictEqual(clips.map((c) => c.id), ["yeni", "id-z"]);
  assert.deepStrictEqual([clips[0].fav, clips[0].tags, clips[0].ts, clips[0].text], [true, ["x", "y"], 3000, "a\nb"]);
});
test("mergeDuplicates: üçlü tekrar tek kayda iner; tekrar yoksa hiçbir şey değişmez", () => {
  const three = [mk("k", { tags: ["1"] }), mk("k\r", { tags: ["2"] }), mk("k\u200B", { tags: ["3"] })];
  assert.strictEqual(mergeDuplicates(three), 2);
  assert.deepStrictEqual([three.length, three[0].tags], [1, ["1", "2", "3"]]);
  const temiz = [mk("a"), mk("b")];
  assert.strictEqual(mergeDuplicates(temiz), 0);
  assert.deepStrictEqual(texts(temiz), ["a", "b"]);
});

// ---- Quick Paste uyumu
test("Quick Paste: tekrar kopyalanan içerik en üste taşınınca Ctrl+Alt+1 onu yapıştırır, sıra güncellenir", async () => {
  const written = [];
  const gs = { reg: new Map(), register(a, cb) { this.reg.set(a, cb); return true; }, isRegistered(a) { return this.reg.has(a); }, unregister(a) { this.reg.delete(a); } };
  const qp = createQuickPaste({ globalShortcut: gs, write: async (t) => { written.push(t); return true; }, sendPaste: async () => ({ ok: true }), settleMs: 0, sleep: async () => {} });
  qp.setEnabled(true);
  const clips = [mk("c"), mk("b"), mk("a")];
  const quick = () => clips.slice(0, 9).map((c) => c.text); // app.js pushList ile aynı kesit
  qp.setList(quick());
  await qp.trigger(1); assert.strictEqual(written.at(-1), "c");
  upsert(clips, "a", { create }); // en eski kayıt yeniden kopyalandı
  assert.deepStrictEqual(quick(), ["a", "c", "b"]);
  qp.setList(quick());
  await qp.trigger(1); assert.strictEqual(written.at(-1), "a");
  await qp.trigger(2); assert.strictEqual(written.at(-1), "c");
  assert.strictEqual(clips.length, 3); // kopya kayıt yok
});
