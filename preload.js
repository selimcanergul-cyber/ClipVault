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
  setSettings: (s) => ipcRenderer.invoke("settings:set", { watch: !!s.watch, filter: !!s.filter }),
  openLink: (url) => ipcRenderer.invoke("shell:open-link", String(url)),
  onClip: (cb) => listen("clip", cb),
  onBlocked: (cb) => listen("clip-blocked", cb),
  onSkipped: (cb) => listen("clip-skipped", cb),
}));
