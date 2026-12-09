const test = require("node:test");
const assert = require("node:assert");
const { createClipboardService } = require("../clipboard-service.js");
const Sensitive = require("../sensitive.js");

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };
function setup(initialText = "", imgResult = { status: "none" }, noImages = false) {
  const state = { text: initialText }, sent = [], calls = { check: [], reset: 0 }, res = { v: imgResult };
  const images = noImages ? null : { check: async (o) => { calls.check.push(o || {}); return typeof res.v === "function" ? res.v() : res.v; }, resetSeen: () => { calls.reset++; } };
  let timerFn = null;
  const svc = createClipboardService({
    clipboard: { readText: async () => state.text, writeText: async (t) => { state.text = t; } }, Sensitive, images,
    send: (c, p) => sent.push([c, p]), setIntervalFn: (fn) => { timerFn = fn; return 1; }, clearIntervalFn: () => { timerFn = null; },
  });
  const watch = async (on = true, extra = {}) => { svc.applySettings({ watch: on, filter: true, ...extra }); await flush(); };
  return { svc, state, sent, calls, res, watch, tick: () => timerFn() };
}
const META = { hash: "a".repeat(32), fmt: "png", w: 7, h: 5, bytes: 218, thumb: true };

test("izleme: panoda metin yokken yeni görsel 'clip-image' olarak bildirilir", async () => {
  const s = setup("", { status: "new", meta: META });
  await s.watch(); await s.tick();
  assert.deepStrictEqual(s.sent, [["clip-image", META]]);
});
test("kopya görsel de bildirilir (arayüz mevcut kaydı en üste taşır)", async () => {
  const s = setup("", { status: "duplicate", meta: META });
  await s.watch(); await s.tick();
  assert.deepStrictEqual(s.sent, [["clip-image", META]]);
});
test("skipped: sebep 'clip-image-skipped' ile bildirilir", async () => {
  const s = setup("", { status: "skipped", reason: "too_big" });
  await s.watch(); await s.tick();
  assert.deepStrictEqual(s.sent, [["clip-image-skipped", "too_big"]]);
});
test("none / throttled / busy / same / error: hiçbir şey gönderilmez", async () => {
  for (const st of ["none", "throttled", "busy", "same", "error"]) {
    const s = setup("", { status: st }); await s.watch(); await s.tick();
    assert.deepStrictEqual(s.sent, [], st);
  }
});
test("panoda metin varsa görsele hiç bakılmaz ve 'görülmedi' sıfırlanır; metin davranışı değişmez", async () => {
  const s = setup("a", { status: "new", meta: META });
  await s.watch();
  s.state.text = "yeni metin"; await s.tick();
  assert.deepStrictEqual([s.calls.check.length, s.calls.reset >= 1, s.sent], [0, true, [["clip", "yeni metin"]]]);
});
test("izleme kapalıyken (watch=false) hiçbir görsel olayı gönderilmez", async () => {
  const s = setup("", { status: "new", meta: META });
  await s.watch(false);
  assert.strictEqual(s.calls.check.length, 0);
});
test("görsel ayarı kapalıysa görsel kontrolü hiç çalışmaz; yeniden açınca çalışır", async () => {
  const s = setup("", { status: "new", meta: META });
  await s.watch(true, { images: false }); await s.tick();
  assert.deepStrictEqual([s.calls.check.length, s.sent], [0, []]);
  s.svc.applySettings({ watch: true, filter: true, images: true }); await s.tick();
  assert.deepStrictEqual(s.sent, [["clip-image", META]]);
});
test("applySettings: images boolean olmalı; verilmezse eski davranış (geriye dönük uyumlu)", () => {
  const s = setup();
  assert.strictEqual(s.svc.applySettings({ watch: false, filter: true, images: "evet" }), false);
  assert.strictEqual(s.svc.applySettings({ watch: false, filter: true }), true);
  assert.strictEqual(s.svc.applySettings({ watch: false, filter: true, images: false }), true);
});
test("metin → görsel → AYNI metin: aynı metin yeniden algılanır (tekrar algılama için)", async () => {
  const s = setup("A");
  await s.watch();
  s.state.text = ""; s.res.v = { status: "new", meta: META }; await s.tick();   // görsel kopyalandı
  s.state.text = "A"; s.res.v = { status: "none" }; await s.tick();             // aynı metin tekrar kopyalandı
  assert.deepStrictEqual(s.sent, [["clip-image", META], ["clip", "A"]]);
});
test("görsel kontrolü istisna fırlatırsa izleme döngüsü çökmez", async () => {
  const s = setup("", () => { throw new Error("patladı"); });
  await s.watch();
  const orig = console.error; console.error = () => {};
  try { await s.tick(); await s.tick(); } finally { console.error = orig; }
  assert.deepStrictEqual(s.sent, []);
});
test("images verilmemişse (eski kullanım) boş pano 'empty' kalır", async () => {
  const s = setup("", undefined, true);
  assert.deepStrictEqual(await s.svc.capture(), { status: "empty" });
  await s.watch(); await s.tick(); assert.deepStrictEqual(s.sent, []);
});
test("capture: metin yoksa görsel zorla kontrol edilir ve meta döner", async () => {
  const s = setup("", { status: "new", meta: META });
  assert.deepStrictEqual(await s.svc.capture(), { status: "image", meta: META });
  assert.deepStrictEqual(s.calls.check, [{ force: true }]);
  s.res.v = { status: "duplicate", meta: META };
  assert.strictEqual((await s.svc.capture()).status, "image");
});
test("capture: skipped / error / none durumları", async () => {
  const s = setup("", { status: "skipped", reason: "invalid" });
  assert.deepStrictEqual(await s.svc.capture(), { status: "image_skipped", reason: "invalid" });
  s.res.v = { status: "error" };  assert.deepStrictEqual(await s.svc.capture(), { status: "error" });
  s.res.v = { status: "none" };   assert.deepStrictEqual(await s.svc.capture(), { status: "empty" });
  s.res.v = { status: "busy" };   assert.deepStrictEqual(await s.svc.capture(), { status: "empty" });
});
test("capture: metin varsa görsele bakılmaz (metin davranışı ve hassas bilgi filtresi aynen)", async () => {
  const s = setup("DB_PASSWORD=supersecret123", { status: "new", meta: META });
  const r = await s.svc.capture();
  assert.deepStrictEqual([r.status, s.calls.check.length], ["blocked", 0]);
  s.state.text = "normal metin";
  assert.deepStrictEqual(await s.svc.capture(), { status: "ok", text: "normal metin" });
});
test("capture: görsel ayarı kapalıysa görsele bakılmaz", async () => {
  const s = setup("", { status: "new", meta: META });
  s.svc.applySettings({ watch: false, filter: true, images: false });
  assert.deepStrictEqual(await s.svc.capture(), { status: "empty" });
});
