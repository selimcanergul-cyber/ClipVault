/* Windows otomatik başlatma ve kapalıyken Ctrl+Alt+V (.lnk Hotkey) yönetimi.
   Electron'a doğrudan bağlı değildir (bağımlılıklar dışarıdan verilir), bu yüzden Node içinde
   sahte nesnelerle test edilebilir.

   PLATFORM KURALI: Windows'a özgü kodlar (autostart, .lnk kısayolu) YALNIZCA platform === "win32"
   olduğunda çalışır; macOS ve Linux'ta güvenli biçimde no-op döner.

   GÜVENLİK: PowerShell çağrılarında hiçbir dosya yolu/değer betik içine metin olarak gömülmez;
   tüm girdiler yalnızca ortam değişkenleri (CV_*) üzerinden aktarılır ve -EncodedCommand kullanılır. */
"use strict";

const AUTOSTART_ARG = "--autostart";
const HOTKEY_ARG = "--from-hotkey";
const HOTKEY_WIN = "Ctrl+Alt+V";
const HOTKEY_ACCEL = "CommandOrControl+Alt+V";
const SHORTCUT_NAME = "ClipVault.lnk";

// PowerShell betiği: sabit metindir, kullanıcı/yol verisi asla içine gömülmez (ortam değişkeninden okunur).
const PS_SYNC_LNK = `
$ErrorActionPreference = 'Stop'
$lnk = $env:CV_LNK
$mode = $env:CV_MODE
$wsh = New-Object -ComObject WScript.Shell
if ($mode -eq 'disable') {
  if (Test-Path -LiteralPath $lnk) {
    $sc = $wsh.CreateShortcut($lnk)
    $sc.Hotkey = ''
    if ($sc.Arguments) {
      $sc.Arguments = ($sc.Arguments -replace '(?:^|\\s)--from-hotkey(?=\\s|$)', '').Trim()
    }
    $sc.Save()
  }
} else {
  $dir = Split-Path -Parent $lnk
  if ($dir -and -not (Test-Path -LiteralPath $dir)) {
    New-Item -ItemType Directory -Path $dir -Force | Out-Null
  }
  $sc = $wsh.CreateShortcut($lnk)
  $sc.TargetPath = $env:CV_TARGET
  $sc.Arguments = $env:CV_ARGS
  $sc.WorkingDirectory = $env:CV_CWD
  $sc.Description = $env:CV_DESC
  if ($env:CV_ICON) { $sc.IconLocation = $env:CV_ICON }
  $sc.Hotkey = $env:CV_HOTKEY
  $sc.Save()
}
try {
  Add-Type -Namespace CV -Name ShellNotify -MemberDefinition '[DllImport("shell32.dll")] public static extern void SHChangeNotify(int wEventId, uint uFlags, IntPtr dwItem1, IntPtr dwItem2);' -ErrorAction SilentlyContinue
  [CV.ShellNotify]::SHChangeNotify(0x08000000, 0, [IntPtr]::Zero, [IntPtr]::Zero)
} catch {}
`;

const PS_READ_LNK = `
$ErrorActionPreference = 'Stop'
$lnk = $env:CV_LNK
if (-not (Test-Path -LiteralPath $lnk)) { Write-Output 'NONE'; exit 0 }
$wsh = New-Object -ComObject WScript.Shell
$sc = $wsh.CreateShortcut($lnk)
@{ target = $sc.TargetPath; args = $sc.Arguments; cwd = $sc.WorkingDirectory; hotkey = $sc.Hotkey } | ConvertTo-Json -Compress
`;

/** Komut satırı bayraklarını ayrıştırır. */
function parseLaunchFlags(argv) {
  const list = Array.isArray(argv) ? argv : [];
  const autostart = list.includes(AUTOSTART_ARG);
  const fromHotkey = list.includes(HOTKEY_ARG);
  return {
    autostart,
    fromHotkey,
    startHidden: autostart && !fromHotkey, // Windows açılışında tepside gizli başlar; kısayolda pencere açılır
  };
}

/** İkinci örnek (second-instance) tetiklendiğinde yapılacak eylemi belirler. */
function secondInstanceAction(argv) {
  return parseLaunchFlags(argv).fromHotkey ? "toggle" : "show";
}

/** Windows komut satırı argümanını güvenli biçimde tırnaklar. */
function quoteWinArg(a) {
  const s = String(a == null ? "" : a);
  if (!s) return '""';
  if (!/[\s"]/.test(s)) return s;
  return '"' + s.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, "$1$1") + '"';
}

/** Uygulamanın gerçek çalışma hedefini (paketlenmiş .exe veya geliştirme electron.exe + appPath) çözer. */
function resolveLaunchSpec({ isPackaged, execPath, appPath, pathMod = require("path") }) {
  const target = String(execPath || "");
  if (isPackaged) {
    return { target, baseArgs: [], cwd: target ? pathMod.dirname(target) : "" };
  }
  const dir = String(appPath || "");
  return { target, baseArgs: dir ? [dir] : [], cwd: dir || (target ? pathMod.dirname(target) : "") };
}

/** Windows Başlat Menüsü kısayol yolunu döner (%APPDATA%\Microsoft\Windows\Start Menu\Programs\ClipVault.lnk). */
function getShortcutPath({ appDataDir, pathMod = require("path") }) {
  if (!appDataDir) return "";
  return pathMod.join(appDataDir, "Microsoft", "Windows", "Start Menu", "Programs", SHORTCUT_NAME);
}

function createWindowsLauncher({
  platform = process.platform,
  isPackaged = false,
  execPath = process.execPath,
  appPath = "",
  appDataDir = "",
  iconPath = "",
  setLoginItemSettings = null,
  getLoginItemSettings = null,
  execFile = null,
  env = process.env,
  pathMod = require("path"),
  timeoutMs = 8000,
}) {
  const isWin = platform === "win32";
  const spec = resolveLaunchSpec({ isPackaged, execPath, appPath, pathMod });
  const shortcutPath = isWin ? getShortcutPath({ appDataDir, pathMod }) : "";
  const autostartArgs = [...spec.baseArgs, AUTOSTART_ARG];

  function getAutoStart() {
    if (!isWin || typeof getLoginItemSettings !== "function") {
      return { supported: false, enabled: false };
    }
    try {
      const info = getLoginItemSettings({ path: spec.target, args: autostartArgs }) || {};
      return { supported: true, enabled: !!info.openAtLogin };
    } catch {
      return { supported: true, enabled: false };
    }
  }

  function setAutoStart(enabled) {
    if (typeof enabled !== "boolean") return { ok: false, supported: isWin, enabled: false, reason: "invalid" };
    if (!isWin || typeof setLoginItemSettings !== "function") {
      return { ok: false, supported: false, enabled: false, reason: "unsupported" };
    }
    try {
      setLoginItemSettings({ openAtLogin: enabled, path: spec.target, args: autostartArgs });
      const actual = getAutoStart();
      return { ok: actual.enabled === enabled, supported: true, enabled: actual.enabled };
    } catch (err) {
      return { ok: false, supported: true, enabled: getAutoStart().enabled, reason: "error", err };
    }
  }

  function runPs(script, extraEnv) {
    if (!isWin || typeof execFile !== "function") return Promise.resolve({ ok: false, reason: "unsupported" });
    const enc = Buffer.from(script, "utf16le").toString("base64");
    return new Promise((resolve) => {
      execFile(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-EncodedCommand", enc],
        { timeout: timeoutMs, windowsHide: true, env: { ...env, ...extraEnv } },
        (err, stdout, stderr) => {
          if (err) resolve({ ok: false, reason: "exec-failed", err, stderr: String(stderr || "") });
          else resolve({ ok: true, stdout: String(stdout || "").trim() });
        }
      );
    });
  }

  async function syncLaunchShortcut(enabled) {
    if (typeof enabled !== "boolean") return { ok: false, supported: isWin, enabled: false, reason: "invalid" };
    if (!isWin) return { ok: false, supported: false, enabled: false, reason: "unsupported" };
    if (!shortcutPath || !spec.target) return { ok: false, supported: true, enabled: false, reason: "missing-path" };

    const argsStr = [...spec.baseArgs, HOTKEY_ARG].map(quoteWinArg).join(" ");
    const winIcon = typeof iconPath === "string" && /\.(?:ico|exe|dll)$/i.test(iconPath) ? iconPath : `${spec.target},0`;
    const r = await runPs(PS_SYNC_LNK, {
      CV_LNK: shortcutPath,
      CV_MODE: enabled ? "enable" : "disable",
      CV_TARGET: spec.target,
      CV_ARGS: argsStr,
      CV_CWD: spec.cwd,
      CV_DESC: "ClipVault – Akıllı Pano Yöneticisi",
      CV_ICON: winIcon,
      CV_HOTKEY: enabled ? HOTKEY_WIN : "",
    });
    return r.ok
      ? { ok: true, supported: true, enabled, shortcutPath }
      : { ok: false, supported: true, enabled: !enabled, shortcutPath, reason: r.reason, stderr: r.stderr };
  }

  async function readLaunchShortcut() {
    if (!isWin) return { supported: false, exists: false, hotkey: "" };
    if (!shortcutPath) return { supported: true, exists: false, hotkey: "" };
    const r = await runPs(PS_READ_LNK, { CV_LNK: shortcutPath });
    if (!r.ok || !r.stdout || r.stdout === "NONE") return { supported: true, exists: false, hotkey: "" };
    try {
      const parsed = JSON.parse(r.stdout);
      return { supported: true, exists: true, ...parsed };
    } catch {
      return { supported: true, exists: false, hotkey: "" };
    }
  }

  return {
    isWindows: isWin,
    shortcutPath,
    spec,
    getAutoStart,
    setAutoStart,
    syncLaunchShortcut,
    readLaunchShortcut,
  };
}

/** Tek Ctrl+Alt+V kısayolunun durum ve debounce koordinatörü.
    - globalShortcut.register başarılıysa: uygulama çalışırken 0ms anlık toggle (global mod).
    - Windows'ta .lnk Hotkey yüzünden register başarısız olursa (ERROR_HOTKEY_ALREADY_REGISTERED):
      SC_HOTKEY (WM_SYSCOMMAND) ve second-instance (--from-hotkey) üzerinden fallback toggle çalışır. */
function createToggleController({
  globalShortcut,
  onToggle,
  platform = process.platform,
  debounceMs = 250,
  now = Date.now,
}) {
  let registered = false;
  let lastTriggerAt = -Infinity;

  function runDebounced(fn) {
    const t = now();
    if (t - lastTriggerAt < debounceMs) return false;
    lastTriggerAt = t;
    fn();
    return true;
  }

  function trigger() {
    return runDebounced(onToggle);
  }

  function register() {
    if (registered) return true;
    try {
      registered = !!(globalShortcut.register(HOTKEY_ACCEL, () => { trigger(); }) && globalShortcut.isRegistered(HOTKEY_ACCEL));
    } catch {
      registered = false;
    }
    return registered;
  }

  function unregister() {
    if (!registered) return;
    try { globalShortcut.unregister(HOTKEY_ACCEL); } catch { /* yoksay */ }
    registered = false;
  }

  function mode(winHotkeyEnabled) {
    if (registered) return "global";
    if (platform === "win32" && winHotkeyEnabled) return "windows-shortcut-fallback";
    return "conflict";
  }

  return { register, unregister, trigger, runDebounced, isRegistered: () => registered, mode };
}

module.exports = {
  AUTOSTART_ARG,
  HOTKEY_ARG,
  HOTKEY_WIN,
  HOTKEY_ACCEL,
  SHORTCUT_NAME,
  parseLaunchFlags,
  secondInstanceAction,
  quoteWinArg,
  resolveLaunchSpec,
  getShortcutPath,
  createWindowsLauncher,
  createToggleController,
};
