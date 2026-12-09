const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const Sensitive = require("../sensitive.js");
const ClipHistory = require("../history.js");
const appCode = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");

function makeElement(tag, id = "") {
  const listeners = {};
  const attrs = {};
  const el = {
    tagName: tag.toUpperCase(),
    id,
    className: "",
    hidden: false,
    checked: false,
    value: "",
    complete: false,
    children: [],
    attrs,
    textContent: "",
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
    removeAttribute(k) { delete attrs[k]; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type, ev = {}) { for (const fn of listeners[type] || []) fn({ target: el, ...ev }); },
    replaceWith(next) {
      if (el.parent) {
        const i = el.parent.children.indexOf(el);
        if (i > -1) { el.parent.children[i] = next; next.parent = el.parent; }
      }
    },
    click() {
      if (typeof el.onclick === "function") el.onclick({ target: el });
      for (const fn of listeners.click || []) fn({ target: el });
    },
    append(...nodes) {
      for (const n of nodes) {
        const v = (n && typeof n === "object") ? n : String(n);
        el.children.push(v);
        if (typeof v === "object") v.parent = el;
      }
    },
    replaceChildren(...nodes) {
      el.children = [];
      for (const n of nodes) {
        const v = (n && typeof n === "object") ? n : String(n);
        el.children.push(v);
        if (typeof v === "object") v.parent = el;
      }
    },
    focus() {},
    blur() {},
    closest() { return null; },
  };
  return el;
}

function getText(node) {
  if (typeof node === "string") return node;
  if (typeof node === "boolean" || typeof node === "number") return String(node);
  if (!node) return "";
  if (node.children && node.children.length) return node.children.map(getText).join("");
  return node.textContent || "";
}

function findAll(node, pred, out = []) {
  if (!node || typeof node === "string") return out;
  if (pred(node)) out.push(node);
  for (const ch of node.children || []) findAll(ch, pred, out);
  return out;
}

function bootApp(initialClips, opts = {}) {
  const byId = {};
  for (const id of [
    "langSwitch", "nav", "hTags", "tags", "tagSort", "clearTags", "activeTags", "list",
    "hSettings", "lFilter", "dFilter", "lQuick", "qpStatus", "dQuickWarn", "lWatch", "dWatch",
    "lImages", "dImages", "sImages", "imgRow", "autoStartRow", "sAutoStart", "lAutoStart", "dAutoStart",
    "winHotkeyRow", "sWinHotkey", "lWinHotkey", "dWinHotkey", "winOnlyNote", "dWinOnlyNote", "quit",
    "keysHint", "q", "add", "sFilter", "sQuick", "sWatch", "qpRow", "export", "clear", "toast",
    "viewer", "viewerClose", "viewerImg", "viewerInfo", "viewerCopy",
  ]) byId[id] = makeElement("div", id);

  const storage = new Map();
  storage.set("clipvault:v1", JSON.stringify({
    v: 2,
    clips: initialClips,
    tagTs: {},
    set: { filter: true, watch: false, quick: false, images: true },
  }));

  const keyHandlers = [];
  const ioStats = { observed: [], disconnected: 0, cb: null };
  function FakeIO(cb) {
    ioStats.cb = cb;
    return {
      observe(el) { ioStats.observed.push(el); },
      unobserve() {},
      disconnect() { ioStats.disconnected++; ioStats.observed = []; },
    };
  }

  let readImgCalls = 0, captureCalls = 0, blobSeq = 0;
  const clipvaultApi = opts.app ? {
    capture: () => { captureCalls++; return Promise.resolve({ status: "empty" }); },
    write: () => Promise.resolve(true),
    setSettings: () => Promise.resolve(true),
    setQuickList: () => Promise.resolve(true),
    readImage: () => { readImgCalls++; return Promise.resolve({ mime: "image/png", data: new Uint8Array([1, 2, 3]) }); },
    onClip: () => () => {}, onBlocked: () => () => {}, onSkipped: () => () => {},
    onQuickStatus: () => () => {}, onImage: () => () => {}, onImageSkipped: () => () => {},
    onSystemStatus: () => () => {},
    getSystemInfo: () => Promise.resolve({
      platform: "win32", isPackaged: true, autostartSupported: true, autostartEnabled: false,
      winHotkeySupported: true, winHotkeyEnabled: false, toggleMode: "global",
    }),
    setWinHotkey: () => Promise.resolve({ ok: true }),
  } : undefined;

  const doc = {
    title: "",
    documentElement: { lang: "tr" },
    activeElement: { tagName: "BODY" },
    body: makeElement("body"),
    hasFocus: () => false,
    querySelector: (s) => (s.startsWith("#") ? byId[s.slice(1)] || null : null),
    createElement: (tag) => makeElement(tag),
    addEventListener() {},
  };
  const ctx = {
    Sensitive, ClipHistory,
    window: clipvaultApi ? { clipvault: clipvaultApi } : {},
    localStorage: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, v) },
    document: doc,
    IntersectionObserver: FakeIO,
    addEventListener(type, fn) { if (type === "keydown") keyHandlers.push(fn); },
    setInterval: () => 0, setTimeout: () => 0, clearTimeout: () => {}, confirm: () => true,
    console, Date, Math, Blob,
    URL: { createObjectURL: () => "blob:thumb-" + (++blobSeq), revokeObjectURL() {} },
  };
  vm.runInNewContext(appCode, ctx);
  return {
    byId, ioStats,
    getReadImgCalls: () => readImgCalls,
    getCaptureCalls: () => captureCalls,
    getSaved: () => JSON.parse(storage.get("clipvault:v1")),
    fireKey: (ev) => keyHandlers.forEach((fn) => fn({ preventDefault() {}, ...ev })),
    flush: () => new Promise((r) => setTimeout(r, 25)),
  };
}

test("Favori düğmesine tıklamak 'Tümü' görünümünde listeyi yeniden çizmez (sıfır titreşim / sıfır kayma), sayacı ve düğmeyi yerinde günceller", async () => {
  const clips = [
    { id: "img1", text: "1920×1080 PNG", kind: "image", fav: false, tags: [], ts: 3000, img: { hash: "a".repeat(32), fmt: "png", w: 1920, h: 1080, bytes: 50000, thumb: true } },
    { id: "txt1", text: "örnek metin", kind: "text", fav: false, tags: [], ts: 2000 },
  ];
  const app = bootApp(clips, { app: true });
  await app.flush();

  const listNodesBefore = [...app.byId.list.children];
  const favBtns = findAll(app.byId.list, (n) => n.tagName === "BUTTON" && getText(n).includes("Favori"));
  assert.strictEqual(favBtns[1].getAttribute("aria-pressed"), "false");

  // Favoriye al -> kart DOM düğümleri AYNI kalmalı (yeniden yaratılmamalı)
  favBtns[1].click();
  assert.strictEqual(app.byId.list.children[0], listNodesBefore[0]);
  assert.strictEqual(app.byId.list.children[1], listNodesBefore[1]);
  assert.strictEqual(favBtns[1].getAttribute("aria-pressed"), "true");
  assert.strictEqual(getText(favBtns[1]), "★ Favori");
  assert.strictEqual(app.getSaved().clips[1].fav, true);

  // Kenar çubuğu Favoriler sayacı 1 olarak güncellenmiş olmalı
  const favNav = app.byId.nav.children[1];
  assert.strictEqual(getText(favNav), "Favoriler1");

  // Favoriler görünümüne geçip favoriden çıkarınca kart listeden kalkmalı
  favNav.click();
  assert.strictEqual(app.byId.list.children.length, 1);
  const favBtnInFavView = findAll(app.byId.list, (n) => n.tagName === "BUTTON" && getText(n).includes("Favori"))[0];
  favBtnInFavView.click();
  assert.ok(app.byId.list.children[0].className.includes("empty"));
});

test("Görsel kartları tam boyut (width/height) ayırır; önbellekteki küçük resim render() sonrası eşzamanlı src ile yüklenir ve IO temizlenir", async () => {
  const clips = [
    { id: "img1", text: "1920×1080 PNG", kind: "image", fav: false, tags: [], ts: 3000, img: { hash: "b".repeat(32), fmt: "png", w: 1920, h: 1080, bytes: 50000, thumb: true } },
  ];
  const app = bootApp(clips, { app: true });
  await app.flush();

  const img1 = findAll(app.byId.list, (n) => n.tagName === "IMG")[0];
  assert.strictEqual(img1.getAttribute("width"), "256");
  assert.strictEqual(img1.getAttribute("height"), "144");
  assert.ok(img1.className.includes("loading"));

  // IntersectionObserver tetiklenir -> IPC 1 kez çağrılır, önbelleğe girer
  const observedBtn = app.ioStats.observed[0];
  app.ioStats.cb([{ isIntersecting: true, target: observedBtn }]);
  await app.flush();
  assert.strictEqual(app.getReadImgCalls(), 1);
  assert.strictEqual(img1.getAttribute("src"), "blob:thumb-1");

  // Başka bir sekmeye geçip geri dönünce (tam render):
  // 1) Eski observer disconnect edilir
  // 2) Yeni <img> eşzamanlı src alır, loading sınıfı olmaz, ikinci IPC yapılmaz
  app.byId.nav.children[5].click(); // Görseller sekmesi
  assert.ok(app.ioStats.disconnected >= 1);
  const img2 = findAll(app.byId.list, (n) => n.tagName === "IMG")[0];
  assert.strictEqual(img2.getAttribute("src"), "blob:thumb-1");
  assert.strictEqual(img2.className, "thumb");
  assert.strictEqual(app.getReadImgCalls(), 1);
});

test("Genişletilmiş uzun kart render() sonrası açık kalır ve Ctrl+Alt+V yanlışlıkla Alt+V (Panodan ekle) tetiklemez", async () => {
  const longText = "satır\n".repeat(10);
  const clips = [{ id: "long1", text: longText, kind: "text", fav: false, tags: ["a"], ts: 1000 }];
  const app = bootApp(clips, { app: true });
  await app.flush();

  const expBtn = findAll(app.byId.list, (n) => n.tagName === "BUTTON" && getText(n) === "Genişlet")[0];
  expBtn.click();
  assert.ok(app.byId.list.children[0].className.includes("open"));

  // Sekme filtresi tetiklenip tam render yapılsa bile açık kalmalı
  app.byId.nav.children[0].click();
  assert.ok(app.byId.list.children[0].className.includes("open"));

  // Ctrl+Alt+V -> capture çağrılmamalı; yalnız Alt+V -> çağrılmalı
  app.fireKey({ key: "v", code: "KeyV", altKey: true, ctrlKey: true, metaKey: false });
  assert.strictEqual(app.getCaptureCalls(), 0);
  app.fireKey({ key: "v", code: "KeyV", altKey: true, ctrlKey: false, metaKey: false });
  assert.strictEqual(app.getCaptureCalls(), 1);
});
