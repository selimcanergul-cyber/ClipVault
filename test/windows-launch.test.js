const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { execFile } = require("node:child_process");
const Sensitive = require("../sensitive.js");
const ClipHistory = require("../history.js");
const {
  AUTOSTART_ARG,
  HOTKEY_ARG,
  HOTKEY_WIN,
  HOTKEY_ACCEL,
  parseLaunchFlags,
  secondInstanceAction,
  quoteWinArg,
  resolveLaunchSpec,
  getShortcutPath,
  createWindowsLauncher,
  createToggleController,
} = require("../windows-launch.js");

test("parseLaunchFlags ve secondInstanceAction: --autostart gizli başlatır, --from-hotkey açar/toggle yapar", () => {
  assert.deepStrictEqual(parseLaunchFlags(["ClipVault.exe"]), { autostart: false, fromHotkey: false, startHidden: false });
  assert.deepStrictEqual(parseLaunchFlags(["ClipVault.exe", AUTOSTART_ARG]), { autostart: true, fromHotkey: false, startHidden: true });
  assert.deepStrictEqual(parseLaunchFlags(["ClipVault.exe", HOTKEY_ARG]), { autostart: false, fromHotkey: true, startHidden: false });
  assert.deepStrictEqual(parseLaunchFlags(["ClipVault.exe", AUTOSTART_ARG, HOTKEY_ARG]), { autostart: true, fromHotkey: true, startHidden: false });

  assert.strictEqual(secondInstanceAction(["ClipVault.exe", HOTKEY_ARG]), "toggle");
  assert.strictEqual(secondInstanceAction(["ClipVault.exe"]), "show");
  assert.strictEqual(secondInstanceAction(null), "show");
});

test("resolveLaunchSpec: paketlenmiş .exe ve geliştirme (electron .) yollarını doğru çözer", () => {
  const packed = resolveLaunchSpec({
    isPackaged: true,
    execPath: "C:\\Users\\Selim\\AppData\\Local\\Programs\\ClipVault\\ClipVault.exe",
    appPath: "C:\\Users\\Selim\\AppData\\Local\\Programs\\ClipVault\\resources\\app.asar",
    pathMod: path.win32,
  });
  assert.deepStrictEqual(packed, {
    target: "C:\\Users\\Selim\\AppData\\Local\\Programs\\ClipVault\\ClipVault.exe",
    baseArgs: [],
    cwd: "C:\\Users\\Selim\\AppData\\Local\\Programs\\ClipVault",
  });

  const dev = resolveLaunchSpec({
    isPackaged: false,
    execPath: "C:\\proj\\node_modules\\electron\\dist\\electron.exe",
    appPath: "C:\\proj\\clipvault desktop",
    pathMod: path.win32,
  });
  assert.deepStrictEqual(dev, {
    target: "C:\\proj\\node_modules\\electron\\dist\\electron.exe",
    baseArgs: ["C:\\proj\\clipvault desktop"],
    cwd: "C:\\proj\\clipvault desktop",
  });
});

test("quoteWinArg: boşluk, tırnak ve ters eğik çizgi içeren yolları güvenli tırnaklar", () => {
  assert.strictEqual(quoteWinArg("--from-hotkey"), "--from-hotkey");
  assert.strictEqual(quoteWinArg("C:\\Users\\Selim'in PC\\ClipVault"), '"C:\\Users\\Selim\'in PC\\ClipVault"');
  assert.strictEqual(quoteWinArg('C:\\a "b"\\'), '"C:\\a \\"b\\"\\\\"');
});

test("getShortcutPath: Başlat Menüsü Programs altında ClipVault.lnk yolunu üretir", () => {
  const p = getShortcutPath({ appDataDir: "C:\\Users\\Selim\\AppData\\Roaming", pathMod: path.win32 });
  assert.strictEqual(p, "C:\\Users\\Selim\\AppData\\Roaming\\Microsoft\\Windows\\Start Menu\\Programs\\ClipVault.lnk");
  assert.strictEqual(getShortcutPath({ appDataDir: "" }), "");
});

test("Windows otomatik başlatma: açılıp kapanabilir, --autostart argümanıyla aynı path kullanılır", () => {
  let stored = { openAtLogin: false, path: "", args: [] };
  const calls = [];
  const launcher = createWindowsLauncher({
    platform: "win32",
    isPackaged: true,
    execPath: "D:\\Apps\\ClipVault\\ClipVault.exe",
    appPath: "D:\\Apps\\ClipVault\\resources\\app.asar",
    appDataDir: "C:\\Users\\Selim\\AppData\\Roaming",
    pathMod: path.win32,
    setLoginItemSettings(opts) {
      calls.push(opts);
      stored = { openAtLogin: !!opts.openAtLogin, path: opts.path, args: [...opts.args] };
    },
    getLoginItemSettings(opts) {
      const match = stored.path === opts.path && JSON.stringify(stored.args) === JSON.stringify(opts.args);
      return { openAtLogin: match && stored.openAtLogin };
    },
  });

  // Varsayılan kapalı
  assert.deepStrictEqual(launcher.getAutoStart(), { supported: true, enabled: false });

  // Aç
  const on = launcher.setAutoStart(true);
  assert.deepStrictEqual(on, { ok: true, supported: true, enabled: true });
  assert.deepStrictEqual(calls[0], {
    openAtLogin: true,
    path: "D:\\Apps\\ClipVault\\ClipVault.exe",
    args: [AUTOSTART_ARG],
  });

  // Kapat
  const off = launcher.setAutoStart(false);
  assert.deepStrictEqual(off, { ok: true, supported: true, enabled: false });
  assert.deepStrictEqual(calls[1], {
    openAtLogin: false,
    path: "D:\\Apps\\ClipVault\\ClipVault.exe",
    args: [AUTOSTART_ARG],
  });

  // Geçersiz girdi reddedilir
  assert.strictEqual(launcher.setAutoStart("yes").ok, false);
});

test("macOS ve Linux: Windows autostart ve .lnk kodu HİÇ çalışmaz (platform koruması)", async () => {
  let called = 0;
  for (const plat of ["darwin", "linux"]) {
    const launcher = createWindowsLauncher({
      platform: plat,
      isPackaged: true,
      execPath: "/Applications/ClipVault",
      appDataDir: "/tmp/fake",
      setLoginItemSettings() { called++; },
      getLoginItemSettings() { called++; return { openAtLogin: true }; },
      execFile() { called++; },
    });
    assert.strictEqual(launcher.isWindows, false);
    assert.deepStrictEqual(launcher.getAutoStart(), { supported: false, enabled: false });
    assert.strictEqual(launcher.setAutoStart(true).supported, false);
    assert.strictEqual((await launcher.syncLaunchShortcut(true)).supported, false);
    assert.strictEqual((await launcher.readLaunchShortcut()).supported, false);
  }
  assert.strictEqual(called, 0, "macOS/Linux'ta hiçbir Windows API veya PowerShell çağrısı yapılmamalı");
});

test("syncLaunchShortcut: yollar betik içine gömülmez, ortam değişkeni (CV_*) ve -EncodedCommand ile aktarılır", async () => {
  const seen = [];
  const launcher = createWindowsLauncher({
    platform: "win32",
    isPackaged: true,
    execPath: "C:\\Users\\Selim'in $PC\\ClipVault.exe",
    appDataDir: "C:\\Users\\Selim'in $PC\\AppData\\Roaming",
    pathMod: path.win32,
    execFile(cmd, args, opts, cb) {
      seen.push({ cmd, args, env: opts.env, windowsHide: opts.windowsHide });
      cb(null, "", "");
    },
  });

  const on = await launcher.syncLaunchShortcut(true);
  assert.strictEqual(on.ok, true);
  assert.strictEqual(seen.length, 1);
  assert.strictEqual(seen[0].cmd, "powershell.exe");
  assert.strictEqual(seen[0].windowsHide, true);
  assert.ok(seen[0].args.includes("-EncodedCommand"));
  // Betik kullanıcı yolunu içermemeli (komut enjeksiyonu koruması)
  const decoded = Buffer.from(seen[0].args[seen[0].args.indexOf("-EncodedCommand") + 1], "base64").toString("utf16le");
  assert.strictEqual(decoded.includes("Selim'in"), false);
  assert.strictEqual(seen[0].env.CV_MODE, "enable");
  assert.strictEqual(seen[0].env.CV_HOTKEY, HOTKEY_WIN);
  assert.strictEqual(seen[0].env.CV_ARGS, HOTKEY_ARG);
  assert.strictEqual(seen[0].env.CV_TARGET, "C:\\Users\\Selim'in $PC\\ClipVault.exe");

  const off = await launcher.syncLaunchShortcut(false);
  assert.strictEqual(off.ok, true);
  assert.strictEqual(seen[1].env.CV_MODE, "disable");
  assert.strictEqual(seen[1].env.CV_HOTKEY, "");
});

test("createToggleController: globalShortcut, çakışma fallback modu ve 250ms debounce davranışı", () => {
  let toggles = 0;
  let t = 1000;
  const reg = new Map();
  const gs = {
    register(a, cb) { reg.set(a, cb); return true; },
    isRegistered(a) { return reg.has(a); },
    unregister(a) { reg.delete(a); },
  };
  const ctrl = createToggleController({
    globalShortcut: gs,
    onToggle: () => { toggles++; },
    platform: "win32",
    debounceMs: 250,
    now: () => t,
  });

  assert.strictEqual(ctrl.register(), true);
  assert.strictEqual(ctrl.mode(true), "global");
  // Kısayol basıldığında toggle çalışır, 100ms içindeki ikinci tetikleme debounce ile yutulur
  reg.get(HOTKEY_ACCEL)();
  assert.strictEqual(toggles, 1);
  t += 100;
  assert.strictEqual(ctrl.trigger(), false);
  assert.strictEqual(toggles, 1);
  // 250ms sonra yeniden çalışır
  t += 200;
  assert.strictEqual(ctrl.trigger(), true);
  assert.strictEqual(toggles, 2);

  ctrl.unregister();
  assert.strictEqual(ctrl.isRegistered(), false);
  assert.strictEqual(reg.has(HOTKEY_ACCEL), false);

  // Explorer .lnk Hotkey nedeniyle register false dönerse fallback modu bildirilir
  const blockedGs = { register: () => false, isRegistered: () => false, unregister: () => {} };
  const ctrl2 = createToggleController({ globalShortcut: blockedGs, onToggle: () => {}, platform: "win32" });
  assert.strictEqual(ctrl2.register(), false);
  assert.strictEqual(ctrl2.mode(true), "windows-shortcut-fallback");
  assert.strictEqual(ctrl2.mode(false), "conflict");
});

test("Windows gerçek .lnk testi: geçici klasörde WScript.Shell ile Ctrl+Alt+V kısayolu oluşturulur, okunur ve temizlenir", { skip: process.platform !== "win32" }, async () => {
  const tmpAppData = fs.mkdtempSync(path.join(os.tmpdir(), "clipvault-lnk-test-"));
  try {
    const launcher = createWindowsLauncher({
      platform: "win32",
      isPackaged: true,
      execPath: process.execPath,
      appDataDir: tmpAppData,
      execFile,
    });

    const r1 = await launcher.syncLaunchShortcut(true);
    assert.strictEqual(r1.ok, true, "kısayol oluşturulmalı: " + (r1.stderr || r1.reason));
    assert.strictEqual(fs.existsSync(launcher.shortcutPath), true);

    const info1 = await launcher.readLaunchShortcut();
    assert.strictEqual(info1.exists, true);
    assert.strictEqual(info1.target.toLowerCase(), process.execPath.toLowerCase());
    assert.strictEqual(info1.args, HOTKEY_ARG);
    // WScript.Shell modifier sırasını "Alt+Ctrl+V" olarak normalize edebilir
    const normKeys = (s) => String(s || "").toLowerCase().split("+").sort().join("+");
    assert.strictEqual(normKeys(info1.hotkey), normKeys(HOTKEY_WIN));

    // Devre dışı bırakınca .lnk silinmeden Hotkey ve --from-hotkey temizlenir
    const r2 = await launcher.syncLaunchShortcut(false);
    assert.strictEqual(r2.ok, true);
    const info2 = await launcher.readLaunchShortcut();
    assert.strictEqual(info2.exists, true);
    assert.strictEqual(info2.hotkey, "");
    assert.strictEqual(info2.args, "");
  } finally {
    fs.rmSync(tmpAppData, { recursive: true, force: true });
  }
});

test("app.js arayüz entegrasyonu: Windows'ta autostart varsayılan kapalı, açılıp kapanır; macOS/Linux'ta Windows seçenekleri gizlenir", async () => {
  const appCode = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  function bootWithPlatform(sysInfo) {
    const makeEl = (tag) => ({
      tagName: tag.toUpperCase(), className: "", hidden: false, checked: false, value: "", children: [], textContent: "",
      setAttribute() {}, getAttribute() { return null; }, removeAttribute() {}, addEventListener() {},
      append(...n) { this.children.push(...n); }, replaceChildren(...n) { this.children = [...n]; },
      focus() {}, blur() {}, closest() { return null; },
    });
    const byId = {};
    for (const id of [
      "langSwitch", "nav", "hTags", "tags", "tagSort", "clearTags", "activeTags", "list",
      "hSettings", "lFilter", "dFilter", "lQuick", "qpStatus", "dQuickWarn", "lWatch", "dWatch",
      "lImages", "dImages", "sImages", "imgRow", "autoStartRow", "sAutoStart", "lAutoStart", "dAutoStart",
      "winHotkeyRow", "sWinHotkey", "lWinHotkey", "dWinHotkey", "winOnlyNote", "dWinOnlyNote", "quit",
      "keysHint", "q", "add", "sFilter", "sQuick", "sWatch", "qpRow", "export", "clear", "toast",
      "viewer", "viewerClose", "viewerImg", "viewerInfo", "viewerCopy",
    ]) byId[id] = makeEl("div");
    const storage = new Map();
    const calls = { autostart: [], winHotkey: [], quit: 0 };
    const state = { ...sysInfo };
    const api = {
      setSettings: () => Promise.resolve(true),
      setQuickList: () => Promise.resolve(true),
      onClip: () => () => {}, onBlocked: () => () => {}, onSkipped: () => () => {},
      onQuickStatus: () => () => {}, onImage: () => () => {}, onImageSkipped: () => () => {},
      onSystemStatus: () => () => {},
      getSystemInfo: () => Promise.resolve({ ...state }),
      setAutoStart: (v) => { calls.autostart.push(v); state.autostartEnabled = v; return Promise.resolve({ ok: true, supported: state.autostartSupported, info: { ...state } }); },
      setWinHotkey: (v) => { calls.winHotkey.push(v); state.winHotkeyEnabled = v; return Promise.resolve({ ok: true, supported: state.winHotkeySupported, info: { ...state } }); },
      quitApp: () => { calls.quit++; return Promise.resolve(true); },
    };
    const ctx = {
      Sensitive, ClipHistory, window: { clipvault: api },
      localStorage: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, v) },
      document: {
        title: "", documentElement: { lang: "tr" }, activeElement: { tagName: "BODY" }, body: makeEl("body"),
        hasFocus: () => false, querySelector: (s) => (s.startsWith("#") ? byId[s.slice(1)] || null : null),
        createElement: makeEl, addEventListener() {},
      },
      addEventListener() {}, setInterval: () => 0, setTimeout: () => 0, clearTimeout() {}, confirm: () => true,
      console, Date, Math, URL, Blob,
    };
    vm.runInNewContext(appCode, ctx);
    return { byId, calls, storage, flush: () => new Promise((r) => setTimeout(r, 20)) };
  }

  // 1) Windows: autostart varsayılan kapalı, kutu görünür, açılıp kapatılabilir; çıkış düğmesi görünür
  const winApp = bootWithPlatform({
    platform: "win32", isPackaged: true, autostartSupported: true, autostartEnabled: false,
    winHotkeySupported: true, winHotkeyEnabled: true, toggleMode: "windows-shortcut-fallback",
  });
  await winApp.flush();
  assert.strictEqual(winApp.byId.autoStartRow.hidden, false);
  assert.strictEqual(winApp.byId.winHotkeyRow.hidden, false);
  assert.strictEqual(winApp.byId.winOnlyNote.hidden, true);
  assert.strictEqual(winApp.byId.quit.hidden, false);
  assert.strictEqual(winApp.byId.sAutoStart.checked, false);
  assert.deepStrictEqual(winApp.calls.autostart, []); // varsayılan kapalıyken zorla açılmaz
  assert.ok(winApp.byId.dWinHotkey.textContent.includes("Explorer")); // fallback bilgisi görünür

  // Autostart aç -> kapat
  winApp.byId.sAutoStart.checked = true;
  await winApp.byId.sAutoStart.onchange({ target: winApp.byId.sAutoStart });
  winApp.byId.sAutoStart.checked = false;
  await winApp.byId.sAutoStart.onchange({ target: winApp.byId.sAutoStart });
  assert.deepStrictEqual(winApp.calls.autostart, [true, false]);

  // Tam çıkış düğmesi
  winApp.byId.quit.onclick();
  assert.strictEqual(winApp.calls.quit, 1);

  // 2) macOS / Linux: Windows seçenekleri gizli, bilgi notu görünür, Windows IPC'leri çağrılmaz
  const macApp = bootWithPlatform({
    platform: "darwin", isPackaged: true, autostartSupported: false, autostartEnabled: false,
    winHotkeySupported: false, winHotkeyEnabled: false, toggleMode: "global",
  });
  await macApp.flush();
  assert.strictEqual(macApp.byId.autoStartRow.hidden, true);
  assert.strictEqual(macApp.byId.winHotkeyRow.hidden, true);
  assert.strictEqual(macApp.byId.winOnlyNote.hidden, false);
  assert.deepStrictEqual(macApp.calls.autostart, []);
  assert.deepStrictEqual(macApp.calls.winHotkey, []);
});

test("package.json: windows-launch.js paket dosyalarına dahil ve dist:win / dist:mac / dist:linux korunuyor", () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.ok(pkg.build.files.includes("windows-launch.js"));
  assert.strictEqual(pkg.scripts["dist:win"], "electron-builder --win");
  assert.strictEqual(pkg.scripts["dist:mac"], "electron-builder --mac");
  assert.strictEqual(pkg.scripts["dist:linux"], "electron-builder --linux");
});
