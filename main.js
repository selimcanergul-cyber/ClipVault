const { app, BrowserWindow, Tray, Menu, globalShortcut, clipboard, ipcMain, nativeImage, session, shell } = require("electron");
const path = require("path");
const fs = require("fs");
const Sensitive = require("./sensitive.js");
const { createClipboardService } = require("./clipboard-service.js");

const APP_ID = "com.kullaniciadin.clipvault";
const svc = createClipboardService({ clipboard, Sensitive, send }); // Pano mantığı: clipboard-service.js

let win = null, tray = null, quitting = false;

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else app.on("second-instance", () => show());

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

/* ---------- IPC (yalnızca kendi penceremizden gelen çağrılar kabul edilir) ---------- */
ipcMain.handle("clipboard:capture", async (e) => (trusted(e) ? svc.capture() : { status: "error" }));
ipcMain.handle("clipboard:write", async (e, t) => (trusted(e) ? svc.write(t) : false));
ipcMain.handle("settings:set", (e, s) => {
  if (!trusted(e)) return false;
  const ok = svc.applySettings(s);
  if (ok && tray) tray.setToolTip(s.watch ? "ClipVault (izleniyor)" : "ClipVault (izleme kapalı)");
  return ok;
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

/* ---------- Pencere ve tepsi ---------- */
function createWindow() {
  win = new BrowserWindow({
    width: 1100, height: 760, minWidth: 420, minHeight: 500,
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
  // Kapat düğmesi pencereyi gizler; uygulama tepside çalışmaya devam eder. Gerçek çıkış: tepsi menüsü / Cmd+Q.
  win.on("close", (e) => { if (!quitting) { e.preventDefault(); win.hide(); } });
  win.on("closed", () => { win = null; });
}

function createTray() {
  const p = iconPath();
  const img = p ? nativeImage.createFromPath(p).resize({ width: 18, height: 18 }) : nativeImage.createEmpty();
  tray = new Tray(img);
  tray.setToolTip("ClipVault (izleme kapalı)");
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: "ClipVault'u aç", click: show },
    { type: "separator" },
    { label: "Çıkış", click: () => { quitting = true; app.quit(); } },
  ]));
  tray.on("click", show);
}

app.whenReady().then(() => {
  if (!gotLock) return;
  if (process.platform === "win32") app.setAppUserModelId(APP_ID);

  // Uygulama hiçbir web izni (kamera, bildirim vb.) istemez.
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);

  createWindow();
  createTray();

  const ok = globalShortcut.register("CommandOrControl+Alt+V", () => {
    if (win && win.isVisible() && win.isFocused()) win.hide(); else show();
  });
  if (!ok) console.warn("Global kısayol (Ctrl/Cmd+Alt+V) başka bir uygulama tarafından kullanılıyor.");
});

// macOS: Dock simgesine tıklanınca pencereyi geri getir (veya yoksa yeniden oluştur).
app.on("activate", () => {
  if (!win || win.isDestroyed()) createWindow(); else show();
});
app.on("before-quit", () => { quitting = true; });
app.on("will-quit", () => { svc.stopWatch(); globalShortcut.unregisterAll(); });
app.on("window-all-closed", () => { /* Tepside çalışmaya devam et */ });
