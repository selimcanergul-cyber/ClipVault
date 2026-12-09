const { app, BrowserWindow, Tray, Menu, globalShortcut, clipboard, ipcMain, nativeImage, session, shell, Notification, systemPreferences, ClipboardItem } = require("electron");
const { execFile } = require("child_process");
const path = require("path");
const fs = require("fs");
const Sensitive = require("./sensitive.js");
const { createClipboardService } = require("./clipboard-service.js");
const { createImageStore } = require("./image-store.js");
const { createImageCapture } = require("./image-capture.js");
const { createQuickPaste, createKeystrokeSender } = require("./quick-paste.js");
const {
  parseLaunchFlags,
  secondInstanceAction,
  createWindowsLauncher,
  createToggleController,
} = require("./windows-launch.js");

const APP_ID = "com.kullaniciadin.clipvault";
const launchFlags = parseLaunchFlags(process.argv);
// Görseller localStorage'a sığmaz: kullanıcı veri klasöründe dosya olarak saklanır, yalnızca bu bilgisayarda kalır.
const imageStore = createImageStore({ fs: require("fs").promises, path, dir: path.join(app.getPath("userData"), "images") });
const imageCap = createImageCapture({ clipboard, ClipboardItem, nativeImage, store: imageStore });
const svc = createClipboardService({ clipboard, Sensitive, send, images: imageCap }); // Pano mantığı: clipboard-service.js

let win = null, tray = null, quitting = false, winHotkeyEnabled = false;

const launcher = createWindowsLauncher({
  platform: process.platform,
  isPackaged: app.isPackaged,
  execPath: process.execPath,
  appPath: app.getAppPath(),
  appDataDir: process.platform === "win32" ? app.getPath("appData") : "",
  setLoginItemSettings: (opts) => app.setLoginItemSettings(opts),
  getLoginItemSettings: (opts) => app.getLoginItemSettings(opts),
  execFile,
});

function toggleWindow() {
  if (!win || win.isDestroyed()) { createWindow({ showWindow: true }); return; }
  if (win.isVisible() && win.isFocused()) win.hide();
  else show();
}

const toggleCtrl = createToggleController({
  globalShortcut,
  onToggle: toggleWindow,
  platform: process.platform,
});

function systemInfo() {
  const auto = launcher.getAutoStart();
  return {
    platform: process.platform,
    isPackaged: app.isPackaged,
    autostartSupported: auto.supported,
    autostartEnabled: auto.enabled,
    winHotkeySupported: launcher.isWindows,
    winHotkeyEnabled: launcher.isWindows && winHotkeyEnabled,
    toggleMode: toggleCtrl.mode(winHotkeyEnabled),
  };
}

function quitApp() {
  quitting = true;
  app.quit();
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else app.on("second-instance", (_event, argv) => {
  if (secondInstanceAction(argv) === "toggle") toggleCtrl.trigger();
  else show();
});

/* ---------- Yardımcılar ---------- */
function iconPath() {
  // Kanonik konum assets/icon.png; dosyalar düzleştirilmişse kök dizindeki icon.png'ye düşer.
  for (const p of [path.join(__dirname, "assets", "icon.png"), path.join(__dirname, "icon.png")]) {
    if (fs.existsSync(p)) return p;
  }
  return undefined;
}
const trusted = (e) => !!win && !win.isDestroyed() && e.sender === win.webContents;

function show() {
  if (!win || win.isDestroyed()) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}
function notify(body) {
  try { if (Notification.isSupported()) new Notification({ title: "ClipVault", body, silent: true }).show(); } catch { /* yoksay */ }
}

// Quick Paste (Ctrl+Alt+1..9). Sıralı liste arayüzden gelir (kayıtlar arayüzde tutulur), yalnızca bellekte durur.
const qp = createQuickPaste({
  globalShortcut,
  write: (t) => svc.write(t), // svc.write izleme döngüsüne "kendi yazdığım" bilgisini de bırakır
  sendPaste: createKeystrokeSender({ execFile }),
  isAppFocused: () => !!win && !win.isDestroyed() && win.isFocused(),
  ensureAccessibility: () => process.platform !== "darwin" || systemPreferences.isTrustedAccessibilityClient(true),
  notify,
  onStatus: (s) => send("quick-status", s),
});

/* ---------- IPC (yalnızca kendi penceremizden gelen çağrılar kabul edilir) ---------- */
ipcMain.handle("clipboard:capture", async (e) => (trusted(e) ? svc.capture() : { status: "error" }));
ipcMain.handle("clipboard:write", async (e, t) => (trusted(e) ? svc.write(t) : false));
ipcMain.handle("settings:set", (e, s) => {
  if (!trusted(e)) return false;
  const ok = svc.applySettings(s);
  if (ok && typeof s.quick === "boolean") qp.setEnabled(s.quick);
  if (ok && tray) tray.setToolTip(s.watch ? "ClipVault (izleniyor)" : "ClipVault (izleme kapalı)");
  return ok;
});
ipcMain.handle("quick:set-list", (e, list) => (trusted(e) ? qp.setList(list) : false));
const isImgId = (h, f) => typeof h === "string" && /^[a-f0-9]{32}$/.test(h) && ["png", "jpg", "webp"].includes(f);
ipcMain.handle("images:read", async (e, hash, fmt, variant) => {
  if (!trusted(e) || !isImgId(hash, fmt) || !["thumb", "preview", "full"].includes(variant)) return null;
  try { return await imageStore.read(hash, fmt, variant); } catch (err) { console.error("ClipVault: görsel okunamadı:", err); return null; }
});
ipcMain.handle("images:copy", async (e, hash, fmt) => (trusted(e) && isImgId(hash, fmt) ? imageCap.copyToClipboard(hash, fmt) : { ok: false, reason: "denied" }));
ipcMain.handle("images:delete", async (e, hashes) => {
  if (!trusted(e) || !Array.isArray(hashes) || hashes.length > 500) return 0;
  try { return await imageStore.remove(hashes); } catch (err) { console.error("ClipVault: görsel silinemedi:", err); return 0; }
});
// Yetim dosya temizliği: yalnızca arayüz kayıtlarını başarıyla yükledikten sonra çağrılır; 10 dk'dan yeni dosyalara dokunulmaz.
ipcMain.handle("images:gc", async (e, hashes) => {
  if (!trusted(e) || !Array.isArray(hashes) || hashes.length > 5000) return 0;
  try { return await imageStore.gc(new Set(hashes.filter((h) => typeof h === "string")), 10 * 60 * 1000); } catch { return 0; }
});
ipcMain.handle("shell:open-link", (e, u) => {
  if (!trusted(e) || typeof u !== "string") return false;
  try {
    const url = new URL(u);
    if (url.protocol !== "https:" && url.protocol !== "http:") return false;
    shell.openExternal(url.href);
    return true;
  } catch { return false; }
});
ipcMain.handle("system:info", (e) => (trusted(e) ? systemInfo() : null));
ipcMain.handle("system:set-autostart", (e, enabled) => {
  if (!trusted(e) || typeof enabled !== "boolean") return { ok: false, info: null };
  const r = launcher.setAutoStart(enabled);
  const info = systemInfo();
  send("system-status", info);
  return { ok: r.ok, supported: r.supported, info };
});
ipcMain.handle("system:set-win-hotkey", async (e, enabled) => {
  if (!trusted(e) || typeof enabled !== "boolean") return { ok: false, info: null };
  if (!launcher.isWindows) return { ok: false, supported: false, info: systemInfo() };
  const r = await launcher.syncLaunchShortcut(enabled);
  if (r.ok) winHotkeyEnabled = enabled;
  if (!toggleCtrl.isRegistered()) toggleCtrl.register();
  const info = systemInfo();
  send("system-status", info);
  return { ok: r.ok, supported: r.supported, info };
});
ipcMain.handle("app:quit", (e) => {
  if (!trusted(e)) return false;
  quitApp();
  return true;
});

/* ---------- Pencere ve tepsi ---------- */
function createWindow({ showWindow = true } = {}) {
  win = new BrowserWindow({
    width: 1100, height: 760, minWidth: 420, minHeight: 500,
    show: showWindow,
    title: "ClipVault", autoHideMenuBar: true, icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      backgroundThrottling: false, spellcheck: false, devTools: !app.isPackaged,
    },
  });
  win.loadFile("index.html");
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  // Windows: .lnk Hotkey üzerinden açılan pencerede Explorer WM_SYSCOMMAND/SC_HOTKEY (0xF150) gönderebilir.
  // Açık ve odaktaysa gizleyip, değilse öne getirerek tek Ctrl+Alt+V toggle davranışını koruruz.
  if (process.platform === "win32" && typeof win.hookWindowMessage === "function") {
    win.hookWindowMessage(0x0112, (wParam) => {
      try {
        if ((wParam.readUInt32LE(0) & 0xFFF0) !== 0xF150) return;
        const wasOpenAndFocused = !!win && !win.isDestroyed() && win.isVisible() && win.isFocused();
        toggleCtrl.runDebounced(() => {
          setImmediate(() => {
            if (!win || win.isDestroyed()) return;
            if (wasOpenAndFocused) win.hide();
            else show();
          });
        });
      } catch { /* yoksay */ }
    });
  }
  // Kapat düğmesi pencereyi gizler; uygulama tepside çalışmaya devam eder. Tam çıkış: tepsi "Tamamen çık" / kenar çubuğu / Cmd+Q.
  win.on("close", (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
  win.on("closed", () => { win = null; });
}

function createTray() {
  const p = iconPath();
  const img = p ? nativeImage.createFromPath(p).resize({ width: 18, height: 18 }) : nativeImage.createEmpty();
  tray = new Tray(img);
  tray.setToolTip("ClipVault (izleme kapalı)");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "Pencereyi göster / gizle (Ctrl+Alt+V)", click: () => toggleCtrl.trigger() },
    { type: "separator" },
    { label: "Tamamen çık", click: quitApp },
  ]));
  tray.on("click", show);
}

app.whenReady().then(() => {
  if (!gotLock) return;
  if (process.platform === "win32") app.setAppUserModelId(APP_ID);

  // Uygulama hiçbir web izni (kamera, bildirim vb.) istemez.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);

  imageStore.init().catch((e) => console.error("ClipVault: görsel klasörü oluşturulamadı:", e));
  createWindow({ showWindow: !launchFlags.startHidden });
  createTray();

  const ok = toggleCtrl.register();
  if (!ok) console.warn("Global kısayol (Ctrl/Cmd+Alt+V) başka bir uygulama veya Windows kısayolu tarafından kullanılıyor.");
});

// macOS: Dock simgesine tıklanınca pencereyi geri getir (veya yoksa yeniden oluştur).
app.on("activate", () => {
  if (!win || win.isDestroyed()) createWindow({ showWindow: true }); else show();
});
app.on("before-quit", () => { quitting = true; });
app.on("will-quit", () => {
  svc.stopWatch();
  qp.setEnabled(false);
  toggleCtrl.unregister();
  globalShortcut.unregisterAll();
  if (tray && !tray.isDestroyed()) { tray.destroy(); tray = null; }
});
app.on("window-all-closed", () => { /* Tepside çalışmaya devam et */ });
