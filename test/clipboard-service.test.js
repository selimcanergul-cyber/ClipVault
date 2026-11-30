const test = require("node:test");
const assert = require("node:assert");
const { createClipboardService } = require("../clipboard-service.js");
const Sensitive = require("../sensitive.js");

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };

// Electron >= 44 gibi davranan sahte pano: tüm metotlar Promise döndürür.
function setup(initial, extra = {}) {
  const state = { text: initial, writes: [] };
  const clipboard = {
    readText: async () => (typeof state.text === "function" ? state.text() : state.text),
    writeText: async (t) => { state.text = t; state.writes.push(t); },
    ...extra,
  };
  const sent = [];
  let timerFn = null, cleared = 0;
  const svc = createClipboardService({
    clipboard, Sensitive, send: (ch, p) => sent.push([ch, p]),
    setIntervalFn: (fn) => { timerFn = fn; return 1; },
    clearIntervalFn: () => { timerFn = null; cleared++; },
  });
  return { state, sent, svc, tick: () => timerFn(), armed: () => timerFn !== null, cleared: () => cleared };
}
const watch = async (s, on = true, filter = true) => { s.svc.applySettings({ watch: on, filter }); await flush(); };

test("Promise döndüren readText: string içerik kabul edilir (hatanın yeniden üretimi)", async () => {
  const s = setup("merhaba dünya");
  assert.deepStrictEqual(await s.svc.capture(), { status: "ok", text: "merhaba dünya" });
});

for (const [ad, val] of [["null", null], ["undefined", undefined], ["sayı", 123], ["nesne", {}], ["dizi", ["a"]], ["boolean", true],
                         ["nesneye çözülen Promise", () => Promise.resolve({})], ["hata fırlatan okuma", () => { throw new Error("x"); }]]) {
  test(`string olmayan değer (${ad}): capture hata vermez`, async () => {
    assert.deepStrictEqual(await setup(val).svc.capture(), { status: "empty" });
  });
  test(`string olmayan değer (${ad}): izleme döngüsü hata vermez ve bir şey göndermez`, async () => {
    const s = setup("x");
    await watch(s);
    s.state.text = val;
    await s.tick();
    assert.deepStrictEqual(s.sent, []);
  });
}

test("boş ve yalnızca boşluk içeren pano: empty", async () => {
  assert.deepStrictEqual(await setup("").svc.capture(), { status: "empty" });
  assert.deepStrictEqual(await setup("  \n\t ").svc.capture(), { status: "empty" });
});
test("çok büyük içerik: too_long", async () => {
  assert.deepStrictEqual(await setup("a".repeat(100001)).svc.capture(), { status: "too_long" });
});

test("hassas içerik engellenir ve metin sonuçta yer almaz", async () => {
  const r = await setup("DB_PASSWORD=supersecret123").svc.capture();
  assert.strictEqual(r.status, "blocked");
  assert.ok(!("text" in r) && !JSON.stringify(r).includes("supersecret"));
});
test("filtre kapalıyken aynı içerik kabul edilir", async () => {
  const s = setup("DB_PASSWORD=supersecret123");
  s.svc.applySettings({ watch: false, filter: false });
  assert.strictEqual((await s.svc.capture()).status, "ok");
});

test("izleme: değişen pano gönderilir, aynı içerik tekrar gönderilmez, mevcut içerik yok sayılır", async () => {
  const s = setup("eski");
  await watch(s);
  assert.ok(s.armed());
  await s.tick();
  assert.deepStrictEqual(s.sent, []);
  s.state.text = "yeni";
  await s.tick(); await s.tick();
  assert.deepStrictEqual(s.sent, [["clip", "yeni"]]);
});
test("izleme kapatılınca döngü durur, açılınca yeniden başlar", async () => {
  const s = setup("a");
  await watch(s);
  assert.ok(s.armed());
  await watch(s, false);
  assert.ok(!s.armed());
  assert.strictEqual(s.cleared(), 1);
  await watch(s, true);
  assert.ok(s.armed());
});
test("hızlı aç-kapat yarışında döngü açık kalmaz", async () => {
  const s = setup("a");
  s.svc.applySettings({ watch: true, filter: true });
  s.svc.applySettings({ watch: false, filter: true });
  await flush();
  assert.ok(!s.armed());
});
test("izleme sırasında hassas içerik: yalnızca sebep gönderilir, metin gönderilmez", async () => {
  const s = setup("a");
  await watch(s);
  s.state.text = "DB_PASSWORD=supersecret123";
  await s.tick();
  assert.deepStrictEqual(s.sent, [["clip-blocked", "parola veya gizli anahtar"]]);
  assert.ok(!JSON.stringify(s.sent).includes("supersecret"));
});
test("write: panoya yazar ve kendi yazdığımız içerik izlemede tekrar yakalanmaz", async () => {
  const s = setup("a");
  await watch(s);
  assert.strictEqual(await s.svc.write("b"), true);
  assert.deepStrictEqual(s.state.writes, ["b"]);
  await s.tick();
  assert.deepStrictEqual(s.sent, []);
});
test("write: geçersiz girdi ve yazma hatası false döner", async () => {
  const s = setup("a", { writeText: async () => { throw new Error("x"); } });
  assert.strictEqual(await s.svc.write(123), false);
  assert.strictEqual(await s.svc.write("x".repeat(100001)), false);
  assert.strictEqual(await s.svc.write("ok"), false);
});
test("applySettings: geçersiz girdiyi reddeder", () => {
  const s = setup("a");
  assert.strictEqual(s.svc.applySettings(null), false);
  assert.strictEqual(s.svc.applySettings({ watch: "evet", filter: true }), false);
  assert.strictEqual(s.svc.applySettings({ watch: true }), false);
});
test("parola yöneticisi işareti: engellenir, doğru MIME biçimi sorulur", async () => {
  const asked = [];
  const s = setup("sıradan metin", { has: async (m) => { asked.push(m); return m.includes("ConcealedType"); } });
  assert.deepStrictEqual(await s.svc.capture(), { status: "blocked", reason: "parola yöneticisi işaretli" });
  assert.ok(asked.includes('electron application/osclipboard;format="org.nspasteboard.ConcealedType"'));
});
test("clipboard.has yoksa veya hata verirse izleme bozulmaz", async () => {
  const s = setup("sıradan metin", { has: () => { throw new Error("yok"); } });
  assert.strictEqual((await s.svc.capture()).status, "ok");
});

test("izleme sırasında çok büyük içerik: sessizce atlanmaz, 'clip-skipped' bildirilir", async () => {
  const s = setup("a");
  await watch(s);
  s.state.text = "x".repeat(100001);
  await s.tick();
  assert.deepStrictEqual(s.sent, [["clip-skipped", "too_long"]]);
});
