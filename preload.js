// Arayüze yalnızca aşağıdaki dar API açılır. ipcRenderer, Node veya dosya sistemi erişimi verilmez.
const { contextBridge, ipcRenderer } = require("electron");

const listen = (channel, cb) => {
  if (typeof cb !== "function") return () => {};
  const handler = (_event, payload) => cb(payload); // event nesnesi arayüze sızdırılmaz
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
};

contextBridge.exposeInMainWorld("clipvault", Object.freeze({
  capture: () => ipcRenderer.invoke("clipboard:capture"),
  write: (text) => ipcRenderer.invoke("clipboard:write", String(text)),
  setSettings: (s) => ipcRenderer.invoke("settings:set", { watch: !!s.watch, filter: !!s.filter, quick: !!s.quick, images: !!s.images }),
  setQuickList: (list) => ipcRenderer.invoke("quick:set-list", Array.isArray(list) ? list.slice(0, 9).map(String) : []),
  openLink: (url) => ipcRenderer.invoke("shell:open-link", String(url)),
  onClip: (cb) => listen("clip", cb),
  onBlocked: (cb) => listen("clip-blocked", cb),
  onSkipped: (cb) => listen("clip-skipped", cb),
  onQuickStatus: (cb) => listen("quick-status", cb),
  // Görseller: baytlar yalnızca istenen tek görsel için (küçük resim/önizleme) gelir; yazma/silme ana süreçte doğrulanır.
  readImage: (hash, fmt, variant) => ipcRenderer.invoke("images:read", String(hash), String(fmt), String(variant)),
  copyImage: (hash, fmt) => ipcRenderer.invoke("images:copy", String(hash), String(fmt)),
  deleteImages: (hashes) => ipcRenderer.invoke("images:delete", Array.isArray(hashes) ? hashes.slice(0, 500).map(String) : []),
  gcImages: (hashes) => ipcRenderer.invoke("images:gc", Array.isArray(hashes) ? hashes.slice(0, 5000).map(String) : []),
  onImage: (cb) => listen("clip-image", cb),
  onImageSkipped: (cb) => listen("clip-image-skipped", cb),
  // Sistem / Windows başlatma ve güvenli tam çıkış (yalnızca boolean / salt okunur durum aktarılır)
  getSystemInfo: () => ipcRenderer.invoke("system:info"),
  setAutoStart: (enabled) => ipcRenderer.invoke("system:set-autostart", !!enabled),
  setWinHotkey: (enabled) => ipcRenderer.invoke("system:set-win-hotkey", !!enabled),
  quitApp: () => ipcRenderer.invoke("app:quit"),
  onSystemStatus: (cb) => listen("system-status", cb),
}));
