/* Pano okuma, izleme ve filtreleme mantığı. Electron'a doğrudan bağlı değildir: `clipboard` nesnesi
   dışarıdan verilir, böylece Node içinde sahte (fake) pano ile test edilebilir.

   NEDEN ASYNC? Electron 44'ten itibaren clipboard.readText(), writeText(), read(), has() Promise döndürür;
   availableFormats() kaldırılmıştır. Eski senkron varsayımla `const t = clipboard.readText()` yazılırsa `t`
   bir Promise olur (doğru değerli ama string değil) ve `t.trim()` "is not a function" hatası verir.
   Bu modül dönen değeri her zaman `await` eder ve string olduğunu doğrular. */
"use strict";

function createClipboardService({ clipboard, Sensitive, send, images = null, maxLen = 100000, pollMs = 700,
                                   setIntervalFn = setInterval, clearIntervalFn = clearInterval }) {
  const cfg = { watch: false, filter: true, images: true };
  let last = "", timer = null, starting = false, polling = false;

  // Her koşulda string döndürür. Boş pano, hata veya string olmayan değer "" olur.
  async function readText() {
    try {
      const t = await clipboard.readText();
      return typeof t === "string" ? t : "";
    } catch { return ""; }
  }

  // Parola yöneticilerinin "gizli" işaretini en iyi çabayla kontrol eder (macOS/Windows). GERÇEK sistemde test edilmedi.
  async function isConcealed() {
    const formats = ["org.nspasteboard.ConcealedType", "ExcludeClipboardContentFromMonitorProcessing"];
    try {
      const r = await Promise.all(formats.map((f) =>
        Promise.resolve(clipboard.has(`electron application/osclipboard;format="${f}"`)).catch(() => false)));
      return r.some((v) => v === true);
    } catch { return false; }
  }

  async function inspect(t) {
    if (typeof t !== "string" || !t.trim()) return { status: "empty" };
    if (t.length > maxLen) return { status: "too_long" };
    if (cfg.filter) {
      if (await isConcealed()) return { status: "blocked", reason: "parola yöneticisi işaretli" };
      const reason = Sensitive.check(t);
      if (reason) return { status: "blocked", reason }; // Hassas metin arayüze HİÇ gönderilmez
    }
    return { status: "ok", text: t };
  }

  async function poll() {
    if (polling) return; // Önceki okuma bitmeden yenisi başlamasın
    polling = true;
    try {
      const t = await readText();
      if (!t) { await pollImage(); return; } // Panoda metin yok: görsel olabilir
      if (images) images.resetSeen(); // Metin varken görsel "görülmedi" sayılır (aynı görsel sonra tekrar kopyalanabilsin)
      if (t === last) return;
      last = t;
      const r = await inspect(t);
      if (!cfg.watch) return; // Okuma sürerken izleme kapatıldıysa hiçbir şey gönderme
      if (r.status === "ok") send("clip", r.text);
      else if (r.status === "blocked") send("clip-blocked", r.reason);
      else if (r.status === "too_long") send("clip-skipped", "too_long"); // Sessiz atlama yok: kullanıcıya bildirilir
    } catch (e) {
      console.error("ClipVault: pano izleme hatası:", e);
    } finally { polling = false; }
  }

  // Görsel izleme: yalnızca panoda metin yokken çalışır; metin davranışı değişmedi.
  async function pollImage() {
    if (!images || !cfg.images) return;
    const r = await images.check();
    if (r.status === "none" || r.status === "throttled" || r.status === "busy") return;
    last = ""; // Pano artık görsel tutuyor: aynı metin sonra tekrar kopyalanırsa yeniden algılansın
    if (!cfg.watch) return;
    if (r.status === "new" || r.status === "duplicate") send("clip-image", r.meta);
    else if (r.status === "skipped") send("clip-image-skipped", r.reason);
  }

  async function startWatch() {
    if (timer || starting) return;
    starting = true;
    try { last = await readText(); } // Mevcut pano içeriği geçmişe eklenmez
    finally { starting = false; }
    if (!cfg.watch || timer) return; // Beklerken kapatıldıysa döngüyü başlatma
    timer = setIntervalFn(poll, pollMs);
  }
  function stopWatch() {
    if (timer) { clearIntervalFn(timer); timer = null; }
  }
  function applySettings(s) {
    if (!s || typeof s.watch !== "boolean" || typeof s.filter !== "boolean") return false;
    if (s.images !== undefined && typeof s.images !== "boolean") return false;
    if (typeof s.images === "boolean") cfg.images = s.images;
    cfg.filter = s.filter;
    cfg.watch = s.watch;
    if (cfg.watch) startWatch().catch((e) => console.error("ClipVault:", e)); else stopWatch();
    return true;
  }
  async function capture() {
    const t = await readText();
    if (!t && images && cfg.images) { // Elle ekleme: metin yoksa görsele bak
      const r = await images.check({ force: true });
      if (r.status === "new" || r.status === "duplicate" || r.status === "same") { last = ""; return { status: "image", meta: r.meta }; }
      if (r.status === "skipped") { last = ""; return { status: "image_skipped", reason: r.reason }; }
      if (r.status === "error") return { status: "error" };
    }
    last = t;
    return inspect(t);
  }
  async function write(t) {
    if (typeof t !== "string" || t.length > maxLen) return false;
    last = t; // Kendi yazdığımız içerik izleme döngüsünde tekrar yakalanmasın
    try { await clipboard.writeText(t); return true; } catch { return false; }
  }

  return { applySettings, capture, write, stopWatch };
}

module.exports = { createClipboardService };
