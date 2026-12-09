/* Quick Paste: global Ctrl+Alt+1..9 kısayolları. Electron'a doğrudan bağlı değildir (bağımlılıklar dışarıdan
   verilir), bu yüzden Node içinde sahte nesnelerle test edilebilir.

   KISIT: Electron, başka uygulamaya tuş basımı gönderemez. Otomatik yapıştırma için işletim sistemine özgü
   bir yardımcı kullanılır (aşağıda). Bu yardımcı çalışmazsa metin yine de panoya yazılır ve kullanıcı
   bilgilendirilir. Yani en kötü durumda "panoya kopyalandı, Ctrl+V ile yapıştır" davranışı garantidir. */
"use strict";

const COUNT = 9;

// Windows: Ctrl+Alt hâlâ basılıyken Ctrl+V gönderirsek hedef uygulama Ctrl+Alt+V görür. Bu yüzden önce Alt/Ctrl
// bırakılır (keybd_event, KEYEVENTF_KEYUP=2), sonra Ctrl+V gönderilir. Betik -EncodedCommand ile verilir (alıntı sorunu yok).
const WIN_SCRIPT = `
Add-Type -Namespace CV -Name Keys -MemberDefinition '[DllImport("user32.dll")] public static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);'
$z = [UIntPtr]::Zero
[CV.Keys]::keybd_event(0x12, 0, 2, $z)
[CV.Keys]::keybd_event(0x11, 0, 2, $z)
Start-Sleep -Milliseconds 30
[CV.Keys]::keybd_event(0x11, 0, 0, $z)
[CV.Keys]::keybd_event(0x56, 0, 0, $z)
[CV.Keys]::keybd_event(0x56, 0, 2, $z)
[CV.Keys]::keybd_event(0x11, 0, 2, $z)
`;

/** Aktif uygulamaya Ctrl+V (macOS'ta Cmd+V) gönderir. Komutlara kullanıcı verisi ASLA karışmaz (sabit argümanlar, shell yok). */
function createKeystrokeSender({ platform = process.platform, execFile, env = process.env, timeoutMs = 5000 }) {
  const run = (cmd, args) => new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, windowsHide: true }, (err, _out, stderr) =>
      resolve(err ? { ok: false, err, stderr: String(stderr || "") } : { ok: true }));
  });
  return async function sendPaste() {
    if (platform === "win32") {
      const enc = Buffer.from(WIN_SCRIPT, "utf16le").toString("base64");
      const r = await run("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", enc]);
      return r.ok ? r : { ok: false, code: "failed", reason: "Windows'ta Ctrl+V gönderilemedi (PowerShell). Yönetici olarak çalışan pencerelere de gönderilemez." };
    }
    if (platform === "darwin") {
      const r = await run("osascript", ["-e", 'tell application "System Events" to keystroke "v" using command down']);
      if (r.ok) return r;
      if (/1002|not allowed|assistive/i.test(r.stderr)) return { ok: false, code: "accessibility", reason: "macOS Erişilebilirlik izni gerekli (Sistem Ayarları > Gizlilik ve Güvenlik > Erişilebilirlik > ClipVault)." };
      return { ok: false, code: "failed", reason: "macOS'ta Cmd+V gönderilemedi." };
    }
    if (platform === "linux") {
      const r = await run("xdotool", ["key", "--clearmodifiers", "ctrl+v"]);
      if (r.ok) return r;
      if (r.err && r.err.code === "ENOENT") return { ok: false, code: "missing-tool", reason: "xdotool kurulu değil (ör. sudo apt install xdotool)." };
      const wl = String(env.XDG_SESSION_TYPE || "").toLowerCase() === "wayland";
      return { ok: false, code: "failed", reason: wl ? "Wayland oturumunda xdotool çalışmayabilir." : "xdotool Ctrl+V gönderemedi." };
    }
    return { ok: false, code: "unsupported", reason: "Bu platformda otomatik yapıştırma desteklenmiyor." };
  };
}

function createQuickPaste({
  globalShortcut, write, sendPaste, isAppFocused = () => false, notify = () => {}, ensureAccessibility = () => true,
  onStatus = () => {}, platform = process.platform, env = process.env, modifier = "Control+Alt", maxLen = 100000,
  settleMs = 150, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), now = Date.now, noticeGapMs = 3000,
}) {
  let list = [], enabled = false, busy = false, registered = [], failed = [];
  const lastNotice = new Map();
  const accel = (n) => `${modifier}+${n}`;
  const label = (n) => `${modifier.replace("Control", "Ctrl")}+${n}`;

  function notice(msg) { // Aynı mesaj kısa sürede tekrar gösterilmez
    const t = now();
    if (t - (lastNotice.get(msg) ?? -Infinity) < noticeGapMs) return;
    lastNotice.set(msg, t);
    try { notify(msg); } catch { /* bildirim başarısızlığı özelliği bozmasın */ }
  }

  // Konum korunur: geçersiz girdi "" olur (indeks kayması yok). En yeniden en eskiye sıralı gelmesi beklenir.
  function setList(arr) {
    if (!Array.isArray(arr)) return false;
    list = arr.slice(0, COUNT).map((x) => (typeof x === "string" && x.length <= maxLen ? x : ""));
    return true;
  }

  function emit(fresh) {
    const warnings = [];
    if (platform === "linux" && String(env.XDG_SESSION_TYPE || "").toLowerCase() === "wayland")
      warnings.push("Wayland oturumunda global kısayollar ve otomatik yapıştırma güvenilir çalışmayabilir (X11 oturumu önerilir).");
    onStatus({ enabled, registered: [...registered], failed: [...failed], warnings, fresh });
    if (fresh && enabled && (failed.length || warnings.length)) {
      const parts = [];
      if (failed.length) parts.push(`Hızlı yapıştırma: ${failed.map(label).join(", ")} başka bir uygulama tarafından kullanılıyor olabilir veya kaydedilemedi; bu kısayollar çalışmayacak.`);
      notice(parts.concat(warnings).join(" "));
    }
  }

  function registerAll() {
    registered = []; failed = [];
    for (let n = 1; n <= COUNT; n++) {
      let ok = false;
      try { ok = globalShortcut.register(accel(n), () => { trigger(n).catch(() => {}); }) && globalShortcut.isRegistered(accel(n)); }
      catch { ok = false; }
      (ok ? registered : failed).push(n);
    }
  }
  function unregisterAll() {
    for (const n of registered) { try { globalShortcut.unregister(accel(n)); } catch { /* yoksay */ } }
    registered = []; failed = [];
  }

  function setEnabled(v) {
    if (typeof v !== "boolean") return false;
    const changed = v !== enabled;
    if (changed) { if (v) registerAll(); else unregisterAll(); enabled = v; }
    emit(changed);
    return true;
  }

  async function trigger(n) {
    const text = Number.isInteger(n) && n >= 1 && n <= COUNT ? list[n - 1] : undefined;
    if (!enabled || typeof text !== "string" || !text) return { done: false, reason: "no-item" }; // Kayıt yoksa hiçbir işlem yapılmaz
    if (busy) return { done: false, reason: "busy" };
    busy = true;
    try {
      if (!(await write(text))) { notice("Hızlı yapıştırma: içerik panoya yazılamadı."); return { done: false, reason: "write-failed" }; }
      if (isAppFocused()) return { done: true, pasted: false, reason: "app-focused" }; // ClipVault kendi içine yapıştırmasın
      if (platform === "darwin" && !ensureAccessibility()) {
        notice("macOS Erişilebilirlik izni gerekli (Sistem Ayarları > Gizlilik ve Güvenlik > Erişilebilirlik). Metin panoya kopyalandı; Cmd+V ile yapıştır.");
        return { done: true, pasted: false, reason: "accessibility" };
      }
      await sleep(settleMs); // Kullanıcının Ctrl/Alt tuşlarını bırakmasına kısa süre tanı
      const r = await sendPaste();
      if (!r.ok) {
        notice(`${r.reason} Metin panoya kopyalandı; Ctrl+V ile elle yapıştırabilirsin.`);
        return { done: true, pasted: false, reason: r.code || "failed" };
      }
      return { done: true, pasted: true };
    } catch (e) {
      console.error("ClipVault: hızlı yapıştırma hatası:", e);
      notice("Hızlı yapıştırma sırasında beklenmeyen bir hata oluştu.");
      return { done: false, reason: "error" };
    } finally { busy = false; }
  }

  return { setList, setEnabled, trigger };
}

module.exports = { createQuickPaste, createKeystrokeSender, COUNT };
