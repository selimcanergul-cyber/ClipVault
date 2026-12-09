const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const Sensitive = require("../sensitive.js");
const ClipHistory = require("../history.js");
const { detectKind } = ClipHistory;

const USER_PROMPT = `ClipVault uygulamama **Image Clipboard Support (Fotoğraf Panosu Desteği)** özelliği eklemek istiyorum.

Bu özelliği mevcut uygulamanın mimarisine uygun şekilde geliştirmeni istiyorum. Ancak en önemli şartım: **Uygulamanın mevcut özellikleri ve çalışma mantığı kesinlikle bozulmamalı.**

### 1. Fotoğraf kopyalama
- Kullanıcı bilgisayarında bir fotoğrafı kopyaladığında ClipVault bunu algılamalı ve geçmişe kaydetmeli.
- Ekran görüntüsü (screenshot) kopyalandığında da algılanmalı.
- Görsellerin orijinal kalitesi ve çözünürlüğü korunmalı.
- PNG, JPG, JPEG, WEBP gibi yaygın görsel formatları desteklenmeli.
- Desteklenmeyen veya geçersiz görseller uygulamayı çökertmemeli.

### 6. Teknik gereksinimler
- Öncelikle mevcut proje dosyalarını ve mimariyi analiz et.
- Özellikle main.js, preload.js, clipboard-service.js, app.js ve mevcut veri saklama sistemini incele.
- Electron clipboard API üzerinden görsel verilerini güvenli şekilde al.
- Görselleri yalnızca local olarak sakla; herhangi bir sunucuya gönderme.
- Büyük görsellerin uygulamanın performansını ve belleğini gereksiz tüketmesini önle.
- Görsellerin saklanması için mevcut localStorage yapısının yeterli olup olmadığını değerlendir. Gerekirse IndexedDB veya uygun bir yerel dosya depolama sistemi kullan.
- Eski metin kayıtları kaybolmamalı. Veri yapısında değişiklik gerekiyorsa geriye dönük uyumlu migration uygula.
- contextIsolation, nodeIntegration ve mevcut güvenlik ayarlarını zayıflatma.
- Windows, macOS ve Linux uyumluluğunu koru.

Hedefim mevcut ClipVault uygulamasının tüm özelliklerini koruyarak fotoğraf kopyalama ve yönetme yeteneği kazanmasıdır.`;

test("detectKind: kullanıcının bildirdiği uzun Türkçe/Markdown metin (noktalı virgül içeren) 'text' olarak sınıflandırılır", () => {
  assert.strictEqual(detectKind(USER_PROMPT), "text");
});

test("detectKind: bağlantılar 'link' olarak algılanır", () => {
  for (const u of [
    "https://example.com",
    "http://localhost:3000/test?a=1&b=2",
    "www.example.com/sayfa",
    "  https://github.com/org/repo  ",
  ]) {
    assert.strictEqual(detectKind(u), "link", u);
  }
});

test("detectKind: Türkçe, İngilizce, Almanca düz metinler (noktalı virgül, 'var', parantez, Markdown) yanlışlıkla 'code' sayılmaz", () => {
  const texts = [
    "Geldim; gördüm; yendim.",
    "Görselleri yalnızca local olarak sakla; herhangi bir sunucuya gönderme.",
    "Bir hata var (ekran görüntüsü ekte).",
    "Burada bir sorun var.\nLütfen kontrol et.",
    "Yeni sürümde 3 özellik var:\n- Hızlı arama\n- Etiketleme\n- Favoriler",
    "Please let me know if you return from the trip.",
    "I have a class at 3pm (room 204).\nDon't forget to import the data.",
    "Select an item from the list and click Save.",
    "Select a file from desktop.",
    "Update the app and set it to dark mode.",
    "Create a table in Word for the report.",
    "Şablon: Merhaba {ad}, hoş geldin!",
    "Fiyat: {100} TL",
    "Notlar:\neski sürüm -> yeni sürüm\nToplam = 50 TL",
    "Fonksiyon adı getUser() olarak değiştirildi.",
    "İletişim: <destek@ornek.com>",
    "Bu metinde <div> kelimesi geçiyor ama bu düz yazı.",
    "Fotoğraf(lar)",
    "Merhaba (dünya)",
    "Merhaba,\nUygulamada şu satırda hata alıyorum:\nconst x = 42;\nBunu düzeltmek için ne yapmalıyım?\nTeşekkürler.",
    "# Başlık\n## Alt Başlık\n- Birinci madde; detaylar burada\n- İkinci madde (ek bilgi)",
    "Das ist ein normaler Text; er enthält ein Semikolon.\nUnd noch eine Zeile mit (Klammern).",
  ];
  for (const t of texts) {
    assert.strictEqual(detectKind(t), "text", "text olmalıydı: " + JSON.stringify(t));
  }
});

test("detectKind: tek satırlık gerçek kodlar 'code' olarak algılanır", () => {
  const codes = [
    "const x = 42;",
    "let total = items.reduce((a, b) => a + b, 0);",
    "var count = 0;",
    "function add(a, b) { return a + b; }",
    "const fn = (x) => x * 2;",
    "(a, b) => a + b",
    'import fs from "node:fs";',
    'import { readFile } from "fs/promises";',
    "from pathlib import Path",
    "import numpy as np",
    "def add(a, b): return a + b",
    'console.log("hello", x);',
    'console.log("hello")',
    'document.querySelector("#app").addEventListener("click", onClick);',
    'print("hello world")',
    "SELECT id, name FROM users WHERE active = 1;",
    "select * from clips",
    "select id, name from users",
    "DELETE FROM clips WHERE id = 5;",
    "INSERT INTO users (name) VALUES ('Ali');",
    "CREATE TABLE clips (id TEXT PRIMARY KEY, text TEXT);",
    '<div class="card"><span>Merhaba</span></div>',
    '<img src="a.png" alt="test">',
    '<input type="text" />',
    "body { margin: 0; padding: 0; }",
    '{"name": "clipvault", "version": "1.4.0"}',
    '[{"id": 1}, {"id": 2}]',
    "if (x > 0) { save(); }",
    "try { JSON.parse(x) } catch (e) { return null }",
    "a === b && c !== d",
    "#!/usr/bin/env node",
  ];
  for (const c of codes) {
    assert.strictEqual(detectKind(c), "code", "code olmalıydı: " + JSON.stringify(c));
  }
});

test("detectKind: çok satırlı gerçek kodlar (JS, TS, Python, CSS, HTML, SQL, C, Go, Rust, JSON, blok kod) 'code' olarak algılanır", () => {
  const snippets = [
    `// Kullanıcıyı selamla
function greet(name) {
  const msg = \`Merhaba, \${name}\`;
  console.log(msg);
  return msg;
}`,
    `interface User {
  id: number;
  name: string;
}`,
    `def fib(n):
    if n <= 1:
        return n
    return fib(n - 1) + fib(n - 2)`,
    `class ClipVault:
    def __init__(self, path):
        self.path = path`,
    `.card {
  display: flex;
  gap: 8px;
  color: #fff;
}`,
    `<ul class="list">
  <li>Item 1</li>
</ul>`,
    `SELECT id, name
FROM users
WHERE active = 1
ORDER BY created_at DESC;`,
    `#include <stdio.h>
int main() {
  printf("hi\\n");
  return 0;
}`,
    `func main() {
  fmt.Println("hello")
}`,
    `fn main() {
  println!("hello");
}`,
    `{
  watch: true,
  filter: false
}`,
    "```js\nconst a = 1;\n```",
  ];
  for (const s of snippets) {
    assert.strictEqual(detectKind(s), "code", "code olmalıydı: " + s.slice(0, 40));
  }
});

test("detectKind: projenin kendi kaynak dosyaları 'code', README.md ise 'text' olarak algılanır", () => {
  for (const f of ["app.js", "history.js", "index.html", "package.json", "style.css"]) {
    const src = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
    assert.strictEqual(detectKind(src), "code", f + " code olmalıydı");
  }
  const readme = fs.readFileSync(path.join(__dirname, "..", "README.md"), "utf8");
  assert.strictEqual(detectKind(readme), "text", "README.md text olmalıydı");
});

test("detectKind: boş, null, undefined ve geçersiz girdiler çökmez ve 'text' döner", () => {
  for (const v of ["", "   \n\t ", null, undefined, 123, "{merhaba}"]) {
    assert.strictEqual(detectKind(v), "text");
  }
});

test("app.js entegrasyonu: yapıştırılan metin / kod / bağlantı doğru kategoriye kaydedilir", async () => {
  const appCode = fs.readFileSync(path.join(__dirname, "..", "app.js"), "utf8");
  const makeEl = (tag) => {
    const el = {
      tagName: tag.toUpperCase(), className: "", hidden: false, checked: false, value: "", children: [], textContent: "",
      setAttribute() {}, getAttribute() { return null; }, removeAttribute() {}, addEventListener() {},
      append(...n) { el.children.push(...n); }, replaceChildren(...n) { el.children = [...n]; },
      focus() {}, blur() {}, closest() { return null; },
    };
    return el;
  };
  const byId = {};
  for (const id of [
    "langSwitch", "nav", "hTags", "tags", "tagSort", "clearTags", "activeTags", "list",
    "hSettings", "lFilter", "dFilter", "lQuick", "qpStatus", "dQuickWarn", "lWatch", "dWatch",
    "lImages", "dImages", "sImages", "imgRow", "keysHint", "q", "add", "sFilter", "sQuick",
    "sWatch", "qpRow", "export", "clear", "toast", "viewer", "viewerClose", "viewerImg", "viewerInfo", "viewerCopy",
  ]) byId[id] = makeEl("div");
  const storage = new Map();
  const ctx = {
    Sensitive, ClipHistory, window: {},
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
  await new Promise((r) => setImmediate(r));

  ctx.add(USER_PROMPT);
  ctx.add("const x = 42;");
  ctx.add("https://example.com");
  const saved = JSON.parse(storage.get("clipvault:v1"));
  assert.deepStrictEqual(saved.clips.map((c) => c.kind), ["link", "code", "text"]);
});
