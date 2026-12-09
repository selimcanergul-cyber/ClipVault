const test = require("node:test");
const assert = require("node:assert");
const { createQuickPaste, createKeystrokeSender } = require("../quick-paste.js");

const flush = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r)); };

function fakeShortcuts({ taken = [], throwOn = [], ghost = [] } = {}) {
  const reg = new Map();
  return {
    reg,
    register: (a, cb) => { if (throwOn.includes(a)) throw new Error("geçersiz"); if (taken.includes(a)) return false; reg.set(a, cb); return true; },
    isRegistered: (a) => reg.has(a) && !ghost.includes(a),
    unregister: (a) => { reg.delete(a); },
  };
}
function setup(o = {}) {
  const events = [], notices = [], statuses = [], gs = fakeShortcuts(o.gs);
  const qp = createQuickPaste({
    globalShortcut: gs,
    write: async (t) => { events.push(["write", t]); return o.writeOk !== false; },
    sendPaste: o.sendPaste || (async () => { events.push(["paste"]); return { ok: true }; }),
    isAppFocused: () => !!o.focused, notify: (m) => notices.push(m),
    ensureAccessibility: () => o.accessible !== false, onStatus: (s) => statuses.push(s),
    platform: o.platform || "win32", env: o.env || {}, settleMs: 0, sleep: async () => {}, now: o.now || Date.now,
  });
  return { qp, gs, events, notices, statuses };
}

// ---- Kayıt, çakışma, kapatma
test("etkinleştirince Control+Alt+1..9 kaydedilir", () => {
  const s = setup(); s.qp.setEnabled(true);
  assert.deepStrictEqual([...s.gs.reg.keys()], [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `Control+Alt+${n}`));
  const st = s.statuses.at(-1);
  assert.deepStrictEqual([st.enabled, st.registered.length, st.failed, st.fresh], [true, 9, [], true]);
  assert.deepStrictEqual(s.notices, []);
});
test("çakışma: başka uygulamanın tuttuğu kısayollar raporlanır, kullanıcı bilgilendirilir, diğerleri çalışır", async () => {
  const s = setup({ gs: { taken: ["Control+Alt+3", "Control+Alt+5"] } });
  s.qp.setEnabled(true);
  const st = s.statuses.at(-1);
  assert.deepStrictEqual([st.registered.length, st.failed], [7, [3, 5]]);
  assert.strictEqual(s.notices.length, 1);
  assert.match(s.notices[0], /Ctrl\+Alt\+3, Ctrl\+Alt\+5/);
  s.qp.setList(["a", "b", "c"]);
  assert.strictEqual((await s.qp.trigger(2)).pasted, true);
});
test("register hata fırlatırsa çökmez, o kısayol başarısız sayılır", () => {
  const s = setup({ gs: { throwOn: ["Control+Alt+1"] } }); s.qp.setEnabled(true);
  assert.deepStrictEqual(s.statuses.at(-1).failed, [1]);
});
test("register true dönse de isRegistered false ise başarısız sayılır", () => {
  const s = setup({ gs: { ghost: ["Control+Alt+9"] } }); s.qp.setEnabled(true);
  assert.deepStrictEqual(s.statuses.at(-1).failed, [9]);
});
test("kapatınca yalnızca kendi kısayolları kaldırılır, başkaları kalır", () => {
  const s = setup(); s.gs.register("CommandOrControl+Alt+V", () => {});
  s.qp.setEnabled(true); s.qp.setEnabled(false);
  assert.deepStrictEqual([...s.gs.reg.keys()], ["CommandOrControl+Alt+V"]);
  assert.strictEqual(s.statuses.at(-1).enabled, false);
});
test("aynı değerle tekrar çağırmak yeniden kaydetmez ve 'fresh' değildir", () => {
  const s = setup(); s.qp.setEnabled(true); s.qp.setEnabled(true);
  assert.strictEqual(s.statuses.at(-1).fresh, false);
  assert.strictEqual(s.gs.reg.size, 9);
});
test("setEnabled boolean olmayan girdiyi reddeder", () => {
  assert.strictEqual(setup().qp.setEnabled("evet"), false);
});
test("Wayland oturumunda uyarı üretilir", () => {
  const s = setup({ platform: "linux", env: { XDG_SESSION_TYPE: "wayland" } }); s.qp.setEnabled(true);
  assert.match(s.statuses.at(-1).warnings[0], /Wayland/);
  assert.strictEqual(s.notices.length, 1);
});

// ---- Yapıştırma davranışı
test("sıralama: 1 = en yeni, 2 = ikinci; önce panoya yazılır, sonra yapıştırılır", async () => {
  const s = setup(); s.qp.setEnabled(true); s.qp.setList(["en yeni", "ikinci", "üçüncü"]);
  await s.qp.trigger(2);
  assert.deepStrictEqual(s.events, [["write", "ikinci"], ["paste"]]);
  s.events.length = 0; await s.qp.trigger(1);
  assert.deepStrictEqual(s.events, [["write", "en yeni"], ["paste"]]);
});
test("kısayol geri çağrısı (gerçek tuş yolu) yapıştırmayı tetikler", async () => {
  const s = setup(); s.qp.setEnabled(true); s.qp.setList(["x", "y"]);
  s.gs.reg.get("Control+Alt+2")(); await flush();
  assert.deepStrictEqual(s.events, [["write", "y"], ["paste"]]);
});
test("kayıt sayısı yetersizse hiçbir şey yapılmaz ve çökmez", async () => {
  const s = setup(); s.qp.setEnabled(true); s.qp.setList(["a", "b"]);
  for (const n of [3, 9]) assert.deepStrictEqual(await s.qp.trigger(n), { done: false, reason: "no-item" });
  assert.deepStrictEqual([s.events, s.notices], [[], []]);
});
test("liste hiç gelmediyse veya boşsa hiçbir şey yapılmaz", async () => {
  const s = setup(); s.qp.setEnabled(true);
  assert.strictEqual((await s.qp.trigger(1)).reason, "no-item");
  s.qp.setList([]); assert.strictEqual((await s.qp.trigger(1)).reason, "no-item");
  assert.deepStrictEqual(s.events, []);
});
test("geçersiz indeks (0, 10, NaN, string) hiçbir şey yapmaz", async () => {
  const s = setup(); s.qp.setEnabled(true); s.qp.setList(["a"]);
  for (const n of [0, 10, NaN, "1", undefined, -1]) assert.strictEqual((await s.qp.trigger(n)).reason, "no-item");
  assert.deepStrictEqual(s.events, []);
});
test("kapalıyken tetiklenirse hiçbir şey yapılmaz", async () => {
  const s = setup(); s.qp.setList(["a"]);
  assert.strictEqual((await s.qp.trigger(1)).reason, "no-item");
  assert.deepStrictEqual(s.events, []);
});
test("setList: geçersiz girdiler indeksi kaydırmaz, fazlası kesilir, aşırı büyük kayıt atlanır", async () => {
  const s = setup(); s.qp.setEnabled(true);
  assert.strictEqual(s.qp.setList("liste"), false);
  s.qp.setList(["a", 5, "c", null, "e", "f", "g", "h", "i", "j"]);
  assert.strictEqual((await s.qp.trigger(2)).reason, "no-item");
  assert.strictEqual((await s.qp.trigger(3)).pasted, true);
  assert.deepStrictEqual(s.events[0], ["write", "c"]);
  s.qp.setList(["x".repeat(100001), "ok"]);
  assert.strictEqual((await s.qp.trigger(1)).reason, "no-item");
});
test("setList geçersizse eski liste korunur", async () => {
  const s = setup(); s.qp.setEnabled(true); s.qp.setList(["a"]); s.qp.setList(null);
  assert.strictEqual((await s.qp.trigger(1)).pasted, true);
});
test("panoya yazma başarısızsa yapıştırılmaz, kullanıcı bilgilendirilir", async () => {
  const s = setup({ writeOk: false }); s.qp.setEnabled(true); s.qp.setList(["a"]);
  assert.strictEqual((await s.qp.trigger(1)).reason, "write-failed");
  assert.deepStrictEqual(s.events, [["write", "a"]]);
  assert.strictEqual(s.notices.length, 1);
});
test("yapıştırma başarısızsa metin panoda kalır ve kullanıcıya elle yapıştırma söylenir", async () => {
  const s = setup({ sendPaste: async () => ({ ok: false, code: "missing-tool", reason: "xdotool kurulu değil." }) });
  s.qp.setEnabled(true); s.qp.setList(["a"]);
  const r = await s.qp.trigger(1);
  assert.deepStrictEqual([r.done, r.pasted, r.reason], [true, false, "missing-tool"]);
  assert.deepStrictEqual(s.events, [["write", "a"]]);
  assert.match(s.notices[0], /xdotool kurulu değil\. Metin panoya kopyalandı/);
});
test("sendPaste hata fırlatırsa çökmez", async () => {
  const s = setup({ sendPaste: async () => { throw new Error("patladı"); } });
  s.qp.setEnabled(true); s.qp.setList(["a"]);
  const orig = console.error; console.error = () => {};
  try { assert.strictEqual((await s.qp.trigger(1)).reason, "error"); } finally { console.error = orig; }
  assert.strictEqual((await s.qp.trigger(1)).reason === "error", true); // busy kilidi takılı kalmadı
});
test("ClipVault penceresi odaktayken yalnızca panoya yazar, tuş göndermez", async () => {
  const s = setup({ focused: true }); s.qp.setEnabled(true); s.qp.setList(["a"]);
  const r = await s.qp.trigger(1);
  assert.deepStrictEqual([r.pasted, r.reason], [false, "app-focused"]);
  assert.deepStrictEqual(s.events, [["write", "a"]]);
});
test("macOS: Erişilebilirlik izni yoksa tuş gönderilmez, metin panoda kalır, kullanıcı bilgilendirilir", async () => {
  const s = setup({ platform: "darwin", accessible: false }); s.qp.setEnabled(true); s.qp.setList(["a"]);
  const r = await s.qp.trigger(1);
  assert.deepStrictEqual([r.pasted, r.reason], [false, "accessibility"]);
  assert.deepStrictEqual(s.events, [["write", "a"]]);
  assert.match(s.notices[0], /Erişilebilirlik/);
});
test("meşgulken gelen ikinci tetikleme yok sayılır; bitince yeniden çalışır", async () => {
  let release, calls = 0; const gate = new Promise((r) => { release = r; });
  const s = setup({ sendPaste: async () => { calls++; await gate; return { ok: true }; } });
  s.qp.setEnabled(true); s.qp.setList(["a", "b"]);
  const p1 = s.qp.trigger(1); await flush();
  assert.strictEqual((await s.qp.trigger(2)).reason, "busy");
  release(); await p1;
  assert.strictEqual((await s.qp.trigger(2)).pasted, true);
  assert.strictEqual(calls, 2);
});
test("aynı hata bildirimi kısa sürede tekrarlanmaz, süre geçince tekrarlanır", async () => {
  let t = 0;
  const s = setup({ now: () => t, sendPaste: async () => ({ ok: false, code: "failed", reason: "Olmadı." }) });
  s.qp.setEnabled(true); s.qp.setList(["a"]);
  await s.qp.trigger(1); t = 1000; await s.qp.trigger(1);
  assert.strictEqual(s.notices.length, 1);
  t = 5000; await s.qp.trigger(1);
  assert.strictEqual(s.notices.length, 2);
});

// ---- Tuş gönderici (sahte execFile)
function sender(platform, err = null, stderr = "", env = {}) {
  const calls = [];
  const execFile = (cmd, args, opts, cb) => { calls.push({ cmd, args, opts }); setImmediate(() => cb(err, "", stderr)); };
  return { calls, send: createKeystrokeSender({ platform, execFile, env }) };
}
test("Windows: powershell -EncodedCommand ile Alt/Ctrl bırakılıp Ctrl+V gönderilir, shell yok", async () => {
  const s = sender("win32"); const r = await s.send();
  assert.strictEqual(r.ok, true);
  const { cmd, args, opts } = s.calls[0];
  assert.strictEqual(cmd, "powershell.exe");
  const script = Buffer.from(args[args.indexOf("-EncodedCommand") + 1], "base64").toString("utf16le");
  assert.match(script, /keybd_event/);
  assert.match(script, /0x12, 0, 2/); assert.match(script, /0x56, 0, 0/);
  assert.strictEqual(opts.windowsHide, true); assert.ok(!("shell" in opts));
});
test("macOS: sabit osascript komutu; izin hatası 'accessibility' koduna çevrilir", async () => {
  const ok = sender("darwin"); assert.strictEqual((await ok.send()).ok, true);
  assert.deepStrictEqual(ok.calls[0].args, ["-e", 'tell application "System Events" to keystroke "v" using command down']);
  const no = sender("darwin", new Error("x"), "osascript is not allowed to send keystrokes. (1002)");
  const r = await no.send(); assert.deepStrictEqual([r.ok, r.code], [false, "accessibility"]);
});
test("Linux: xdotool --clearmodifiers ctrl+v; kurulu değilse 'missing-tool'", async () => {
  const ok = sender("linux"); assert.strictEqual((await ok.send()).ok, true);
  assert.deepStrictEqual([ok.calls[0].cmd, ok.calls[0].args], ["xdotool", ["key", "--clearmodifiers", "ctrl+v"]]);
  const e = new Error("yok"); e.code = "ENOENT";
  const r = await sender("linux", e).send(); assert.deepStrictEqual([r.ok, r.code], [false, "missing-tool"]);
  const w = await sender("linux", new Error("x"), "", { XDG_SESSION_TYPE: "wayland" }).send();
  assert.match(w.reason, /Wayland/);
});
test("desteklenmeyen platformda 'unsupported' döner", async () => {
  const r = await sender("freebsd").send(); assert.deepStrictEqual([r.ok, r.code], [false, "unsupported"]);
});
test("komut argümanlarına pano/kayıt içeriği karışmaz", async () => {
  for (const p of ["win32", "darwin", "linux"]) { const s = sender(p); await s.send(); assert.ok(!JSON.stringify(s.calls).includes("supersecret")); }
});
