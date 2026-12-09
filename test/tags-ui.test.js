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
    children: [],
    attrs,
    textContent: "",
    setAttribute(k, v) { attrs[k] = String(v); },
    getAttribute(k) { return Object.prototype.hasOwnProperty.call(attrs, k) ? attrs[k] : null; },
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
    querySelector() { return null; },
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

function bootApp(initialClips, extraState = {}) {
  const byId = {};
  for (const id of [
    "langSwitch", "nav", "hTags", "tags", "tagSort", "clearTags", "activeTags", "list",
    "hSettings", "lFilter", "dFilter", "lQuick", "qpStatus", "dQuickWarn", "lWatch", "dWatch", "keysHint",
    "q", "add", "sFilter", "sQuick", "sWatch", "qpRow", "export", "clear", "toast",
  ]) {
    byId[id] = makeElement("div", id);
  }
  const storage = new Map();
  if (initialClips) {
    storage.set("clipvault:v1", JSON.stringify({
      v: 1,
      clips: initialClips,
      tagTs: extraState.tagTs || {},
      set: { filter: true, watch: false, quick: false, ...(extraState.set || {}) },
    }));
  }
  const keyHandlers = [];
  const docClickHandlers = [];
  const doc = {
    title: "",
    documentElement: { lang: "tr" },
    activeElement: { tagName: "BODY" },
    body: makeElement("body"),
    hasFocus: () => false,
    querySelector: (sel) => (sel.startsWith("#") ? byId[sel.slice(1)] || null : null),
    createElement: (tag) => makeElement(tag),
    addEventListener(type, fn) { if (type === "click") docClickHandlers.push(fn); },
  };
  const ctx = {
    Sensitive,
    ClipHistory,
    window: {},
    localStorage: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, v),
    },
    document: doc,
    addEventListener(type, fn) { if (type === "keydown") keyHandlers.push(fn); },
    setInterval: () => 0,
    setTimeout: () => 0,
    clearTimeout: () => {},
    confirm: () => true,
    console,
    Date,
    Math,
    URL,
    Blob,
  };
  vm.runInNewContext(appCode, ctx);
  return {
    el: byId,
    doc,
    ctx,
    getSaved: () => JSON.parse(storage.get("clipvault:v1") || "null"),
    clickOutside: () => docClickHandlers.forEach((fn) => fn({ target: { closest: () => null } })),
    fireKey: (key) => keyHandlers.forEach((fn) => fn({ key, code: "", altKey: false, ctrlKey: false, metaKey: false, preventDefault() {} })),
    flush: () => new Promise((r) => setImmediate(r)),
  };
}

const sampleClips = [
  { id: "1", text: "birinci kayıt", kind: "text", fav: true, tags: ["iş", "kod"], ts: 3000 },
  { id: "2", text: "ikinci kayıt", kind: "text", fav: false, tags: ["iş"], ts: 2000 },
  { id: "3", text: "üçüncü kayıt", kind: "text", fav: false, tags: ["kişisel"], ts: 1000 },
];

test("h() ARIA boolean özniteliklerini 'true' olarak yazar (nav, favori ve etiket seçimi)", async () => {
  const app = bootApp(sampleClips);
  await app.flush();

  const navBtns = app.el.nav.children;
  assert.strictEqual(navBtns[0].getAttribute("aria-current"), "true");
  assert.strictEqual(navBtns[1].getAttribute("aria-current"), null);

  const favBtns = findAll(app.el.list, (n) => n.tagName === "BUTTON" && getText(n).includes("Favori"));
  assert.strictEqual(favBtns[0].getAttribute("aria-pressed"), "true");
  assert.strictEqual(favBtns[1].getAttribute("aria-pressed"), "false");
});

test("tek ve çoklu etiket seçimi kenar çubuğunda, kartlarda ve aktif filtre çubuğunda belli olur", async () => {
  const app = bootApp(sampleClips);
  await app.flush();

  // Başlangıçta hiçbir etiket seçili değil
  assert.strictEqual(app.el.activeTags.hidden, true);
  assert.strictEqual(app.el.clearTags.hidden, true);
  assert.strictEqual(app.el.list.children.length, 3);

  const findSidebarTag = (name) => app.el.tags.children.find((b) => getText(b).includes("#" + name));

  // 1) Tek etiket seç: #iş
  findSidebarTag("iş").click();
  assert.strictEqual(findSidebarTag("iş").getAttribute("aria-pressed"), "true");
  assert.ok(findSidebarTag("iş").className.includes("active"));
  assert.ok(getText(findSidebarTag("iş")).includes("✓"));
  assert.strictEqual(findSidebarTag("kişisel").getAttribute("aria-pressed"), "false");
  assert.strictEqual(app.el.activeTags.hidden, false);
  assert.strictEqual(app.el.clearTags.hidden, false);
  assert.strictEqual(app.el.list.children.length, 2);

  // Kart içindeki #iş chip'i de seçili görünmeli
  const chips = findAll(app.el.list, (n) => n.className.split(" ").includes("chip"));
  const isChips = chips.filter((c) => getText(c).includes("#iş"));
  const kodChips = chips.filter((c) => getText(c).includes("#kod"));
  assert.strictEqual(isChips.length, 2);
  assert.ok(isChips.every((c) => c.className.includes("active") && getText(c).includes("✓")));
  assert.ok(kodChips.every((c) => !c.className.includes("active")));

  // 2) İkinci etiketi seç: #kişisel (çoklu seçim)
  findSidebarTag("kişisel").click();
  assert.strictEqual(findSidebarTag("iş").getAttribute("aria-pressed"), "true");
  assert.strictEqual(findSidebarTag("kişisel").getAttribute("aria-pressed"), "true");
  assert.strictEqual(app.el.clearTags.textContent, "Temizle (2)");
  // Varsayılan eşleşme modu 'any' (Herhangi biri): 3 kayıt da görünür
  assert.strictEqual(app.el.list.children.length, 3);
  const activeChips = findAll(app.el.activeTags, (n) => n.className.includes("active-chip"));
  assert.strictEqual(activeChips.length, 2);

  // 3) Eşleşme modunu 'Tümü' (AND) yap -> #iş + #kişisel olan kayıt yok
  const modeBtn = findAll(app.el.activeTags, (n) => n.tagName === "BUTTON" && getText(n).startsWith("Eşleşme:"))[0];
  assert.ok(modeBtn);
  modeBtn.click();
  assert.strictEqual(app.el.list.children.length, 1);
  assert.ok(app.el.list.children[0].className.includes("empty"));

  // #kişisel'i aktif çubuktan kaldır, #kod'u seç -> #iş + #kod = 1 kayıt
  findAll(app.el.activeTags, (n) => n.className.includes("active-chip") && getText(n).includes("#kişisel"))[0].click();
  findSidebarTag("kod").click();
  assert.strictEqual(app.el.list.children.length, 1);
  assert.ok(getText(app.el.list.children[0]).includes("birinci kayıt"));

  // 4) Temizle düğmesi tüm etiket seçimlerini kaldırır
  app.el.clearTags.click();
  assert.strictEqual(app.el.activeTags.hidden, true);
  assert.strictEqual(app.el.clearTags.hidden, true);
  assert.strictEqual(app.el.list.children.length, 3);
});

test("kart içindeki etikete tıklamak seçimi açıp kapatır ve silinen son etiket seçimden düşer", async () => {
  const app = bootApp(sampleClips);
  await app.flush();

  // Karttaki #kişisel etiketine tıkla -> seçilsin
  const chipBtn = findAll(app.el.list, (n) => n.tagName === "BUTTON" && getText(n).includes("#kişisel"))[0];
  chipBtn.click();
  assert.strictEqual(app.el.list.children.length, 1);
  assert.strictEqual(app.el.activeTags.hidden, false);

  // Aynı karttaki seçili #kişisel etiketine tekrar tıkla -> seçim kalksın
  const activeChipBtn = findAll(app.el.list, (n) => n.tagName === "BUTTON" && getText(n).includes("#kişisel"))[0];
  activeChipBtn.click();
  assert.strictEqual(app.el.list.children.length, 3);
  assert.strictEqual(app.el.activeTags.hidden, true);

  // #kişisel seçiliyken o kayıttan etiketi kaldır (×) -> hayalet filtre kalmamalı
  findAll(app.el.list, (n) => n.tagName === "BUTTON" && getText(n).includes("#kişisel"))[0].click();
  assert.strictEqual(app.el.list.children.length, 1);
  const removeBtn = findAll(app.el.list, (n) => n.tagName === "BUTTON" && n.getAttribute("aria-label") === "kişisel etiketini kaldır")[0];
  removeBtn.click();
  assert.strictEqual(app.el.activeTags.hidden, true);
  assert.strictEqual(app.el.list.children.length, 3);
});

test("Escape tuşu seçili etiketleri temizler", async () => {
  const app = bootApp(sampleClips);
  await app.flush();

  app.el.tags.children[0].click();
  assert.strictEqual(app.el.activeTags.hidden, false);
  app.fireKey("Escape");
  assert.strictEqual(app.el.activeTags.hidden, true);
});

test("h() false/boolean çocukları DOM'a metin olarak eklemez ('false' yazısı görünmez)", async () => {
  const clips = Array.from({ length: 11 }, (_, i) => ({
    id: String(i + 1),
    text: "kısa metin " + (i + 1),
    kind: "text",
    fav: false,
    tags: i === 0 ? ["not"] : [],
    ts: 10000 - i * 100,
  }));
  const app = bootApp(clips);
  await app.flush();

  const fullText = getText(app.el.list);
  assert.strictEqual(fullText.includes("false"), false, "Kartlarda 'false' metni bulunmamalı: " + fullText);
  assert.strictEqual(fullText.includes("true"), false, "Kartlarda 'true' metni bulunmamalı: " + fullText);
});

test("etiketler açılır menüyle 3 modda sıralanabilir: Alfabetik, Son eklenen, En çok (ve seçim kalıcıdır)", async () => {
  const clips = [
    { id: "1", text: "a", kind: "text", fav: false, tags: ["zebra", "kod"], ts: 3000 },
    { id: "2", text: "b", kind: "text", fav: false, tags: ["kod", "çalışma"], ts: 2000 },
    { id: "3", text: "c", kind: "text", fav: false, tags: ["kod", "şifre"], ts: 1000 },
  ];
  const app = bootApp(clips);
  await app.flush();

  const tagOrder = () => app.el.tags.children.map((b) => getText(b).replace(/^✓/, "").replace(/\d+$/, ""));
  const ddBtn = (host) => findAll(host, (n) => n.className === "dd-btn")[0];
  const ddItems = (host) => findAll(host, (n) => n.className === "dd-item");

  // 1) Varsayılan: Alfabetik (kapalı, yalnızca tetikleyici görünür)
  assert.strictEqual(getText(ddBtn(app.el.tagSort)), "Alfabetik▾");
  assert.strictEqual(ddBtn(app.el.tagSort).getAttribute("aria-expanded"), "false");
  assert.strictEqual(ddItems(app.el.tagSort).length, 0);
  assert.deepStrictEqual(tagOrder(), ["#çalışma", "#kod", "#şifre", "#zebra"]);

  // Açılınca altında diğer 2 seçenek çıkar
  ddBtn(app.el.tagSort).click();
  assert.strictEqual(ddBtn(app.el.tagSort).getAttribute("aria-expanded"), "true");
  assert.deepStrictEqual(ddItems(app.el.tagSort).map(getText), ["Son eklenen", "En çok"]);

  // 2) En çok seç -> menü kapanır, buton 'En çok▾' olur, tekrar açınca diğer 2 seçenek çıkar
  ddItems(app.el.tagSort).find((b) => getText(b) === "En çok").click();
  assert.strictEqual(getText(ddBtn(app.el.tagSort)), "En çok▾");
  assert.strictEqual(ddItems(app.el.tagSort).length, 0);
  assert.deepStrictEqual(tagOrder(), ["#kod", "#çalışma", "#şifre", "#zebra"]);
  assert.strictEqual(app.getSaved().set.tagSort, "count");

  ddBtn(app.el.tagSort).click();
  assert.deepStrictEqual(ddItems(app.el.tagSort).map(getText), ["Alfabetik", "Son eklenen"]);

  // 3) Son eklenen seç
  ddItems(app.el.tagSort).find((b) => getText(b) === "Son eklenen").click();
  assert.strictEqual(getText(ddBtn(app.el.tagSort)), "Son eklenen▾");
  assert.deepStrictEqual(tagOrder(), ["#kod", "#zebra", "#çalışma", "#şifre"]);

  // Eski bir kayda (+ Etiket düğmesiyle) yeni etiket eklenince 'Son eklenen'de en üste çıkar
  const addTagBtn = findAll(app.el.list.children[2], (n) => n.tagName === "BUTTON" && getText(n) === "+ Etiket")[0];
  addTagBtn.click();
  const inp = findAll(app.el.list.children[2], (n) => n.tagName === "INPUT")[0];
  inp.value = "yeni";
  inp.fire("keydown", { key: "Enter" });
  assert.strictEqual(tagOrder()[0], "#yeni");

  // Yeni bir oturumda kaydedilen tagSort ve tagTs korunur
  const saved = app.getSaved();
  const app2 = bootApp(saved.clips, { tagTs: saved.tagTs, set: saved.set });
  await app2.flush();
  assert.strictEqual(getText(ddBtn(app2.el.tagSort)), "Son eklenen▾");
  const order2 = app2.el.tags.children.map((b) => getText(b).replace(/^✓/, "").replace(/\d+$/, ""));
  assert.strictEqual(order2[0], "#yeni");
});

test("dil seçimi açılır menüsü (Türkçe / English / Deutsch) diğer dilleri gösterir, çevirir ve kapanır", async () => {
  const app = bootApp(sampleClips);
  await app.flush();

  const ddBtn = (host) => findAll(host, (n) => n.className === "dd-btn")[0];
  const ddItems = (host) => findAll(host, (n) => n.className === "dd-item");

  // Varsayılan Türkçe (kapalıyken 'null' metni kesinlikle olmamalı)
  assert.strictEqual(getText(app.el.langSwitch), "Türkçe▾");
  assert.strictEqual(getText(app.el.tagSort), "Alfabetik▾");
  assert.strictEqual(getText(ddBtn(app.el.langSwitch)), "Türkçe▾");
  assert.strictEqual(ddItems(app.el.langSwitch).length, 0);
  assert.strictEqual(app.doc.documentElement.lang, "tr");
  assert.strictEqual(app.el.hTags.textContent, "Etiketler");

  // Türkçe'ye tıkla -> altında English ve Deutsch açılsın
  ddBtn(app.el.langSwitch).click();
  assert.deepStrictEqual(ddItems(app.el.langSwitch).map(getText), ["English", "Deutsch"]);

  // English seç -> buton 'English▾' olsun, arayüz İngilizce olsun
  ddItems(app.el.langSwitch).find((b) => getText(b) === "English").click();
  assert.strictEqual(getText(ddBtn(app.el.langSwitch)), "English▾");
  assert.strictEqual(ddItems(app.el.langSwitch).length, 0);
  assert.strictEqual(app.doc.documentElement.lang, "en");
  assert.strictEqual(app.el.hTags.textContent, "Tags");
  assert.strictEqual(app.el.hSettings.textContent, "Settings");
  assert.strictEqual(app.el.add.textContent, "Add from clipboard");
  assert.strictEqual(getText(ddBtn(app.el.tagSort)), "Alphabetical▾");
  assert.strictEqual(app.getSaved().set.lang, "en");

  // English'e tekrar tıkla -> altında Türkçe ve Deutsch açılsın
  ddBtn(app.el.langSwitch).click();
  assert.deepStrictEqual(ddItems(app.el.langSwitch).map(getText), ["Türkçe", "Deutsch"]);

  // Deutsch seç -> buton 'Deutsch▾' olsun, arayüz Almanca olsun
  ddItems(app.el.langSwitch).find((b) => getText(b) === "Deutsch").click();
  assert.strictEqual(getText(ddBtn(app.el.langSwitch)), "Deutsch▾");
  assert.strictEqual(app.doc.documentElement.lang, "de");
  assert.strictEqual(app.el.hSettings.textContent, "Einstellungen");
  assert.strictEqual(app.el.add.textContent, "Aus Zwischenablage");
  assert.strictEqual(getText(ddBtn(app.el.tagSort)), "Alphabetisch▾");
  assert.strictEqual(app.getSaved().set.lang, "de");

  // Deutsch'a tıkla -> altında Türkçe ve English açılsın; dışarı tıklayınca kapansın
  ddBtn(app.el.langSwitch).click();
  assert.deepStrictEqual(ddItems(app.el.langSwitch).map(getText), ["Türkçe", "English"]);
  app.clickOutside();
  assert.strictEqual(ddItems(app.el.langSwitch).length, 0);

  // Bir menü açılınca diğeri kapanır ve Escape yalnızca açık menüyü kapatır
  ddBtn(app.el.langSwitch).click();
  assert.strictEqual(ddItems(app.el.langSwitch).length, 2);
  ddBtn(app.el.tagSort).click();
  assert.strictEqual(ddItems(app.el.langSwitch).length, 0);
  assert.strictEqual(ddItems(app.el.tagSort).length, 2);
  app.fireKey("Escape");
  assert.strictEqual(ddItems(app.el.tagSort).length, 0);

  // Yeniden başlatmada dil korunur
  const saved = app.getSaved();
  const app2 = bootApp(saved.clips, { tagTs: saved.tagTs, set: saved.set });
  await app2.flush();
  assert.strictEqual(app2.doc.documentElement.lang, "de");
  assert.strictEqual(getText(ddBtn(app2.el.langSwitch)), "Deutsch▾");
});
