const test = require("node:test");
const assert = require("node:assert");
const { kind } = require("../classify.js");

const expectKind = (ad, expected, s) =>
  test(`${expected}: ${ad}`, () => assert.strictEqual(kind(s), expected));

// Bağlantılar
expectKind("https URL", "link", "https://github.com/nodejs/node");
expectKind("http URL (boşluklu)", "link", "  http://localhost:3000/test?a=1&b=2  ");
expectKind("www adresi", "link", "www.ornek.com/sayfa");

// Düz metinler (eski mantığın yanlışlıkla "kod" saydığı durumlar dahil)
expectKind("Türkçe 'var' içeren çok satırlı metin", "text",
  "Bu uygulama çalışıyor ama bir sorun var.\nNeye göre metin ve kod diye ayırıyor?");
expectKind("noktalı virgül ve parantezli madde listesi", "text",
  "Bugün yapılacaklar:\n1. Markete uğra (ekmek, süt);\n2. Faturayı öde;\n3. Kargoyu teslim al.");
expectKind("noktalı virgüllü düz cümleler", "text",
  "Ekmek al;\nSüt al;\nEve dön.");
expectKind("İngilizce anahtar kelimeler içeren düz metin", "text",
  "Let me know when you return from the class.\nWe need to select a new import supplier for this function.");
expectKind("toplantı notu ve tarih", "text",
  "Merhaba Ahmet Bey,\nToplantı yarın (Salı) saat 14:30'da başlayacaktır.\nNot: Lütfen raporu önceden okuyun.");
expectKind("URL içeren paragraf", "text",
  "Detaylar için https://example.com adresine bakabilirsin.\nİyi çalışmalar.");
expectKind("Markdown başlık ve liste", "text",
  "# Alışveriş Listesi\n- Elma\n- Armut\n- Ekmek");
expectKind("tek süslü parantezli şablon cümlesi", "text",
  "Merhaba {isim},\nSiparişiniz yola çıktı.");
expectKind("küçüktür / büyüktür içeren metin", "text",
  "Değerler 1 < 2 ve 5 > 3 olmalıdır.\nYeni satırda devam eder.");
expectKind("tek öğeli köşeli parantez notu", "text", "[2026]");
expectKind("küçük harfli 'select ... from ... where' içeren İngilizce cümle", "text",
  "Please select an item from the list where you want to start.");
expectKind("'for (say)' ve 'return' içeren İngilizce metin", "text",
  "Wait for (say) two days\nreturn the keys to reception");
expectKind("boş ve geçersiz değerler", "text", "   \n  ");
test("text: string olmayan değer", () => assert.strictEqual(kind(null), "text"));

// Kod blokları
expectKind("JS tek satır const", "code", "const x = 42;");
expectKind("JS ok fonksiyonu", "code", "const sum = (a, b) => a + b;");
expectKind("JS çok satırlı fonksiyon", "code",
  "function greet(name) {\n  if (!name) return 'Merhaba';\n  return `Merhaba, ${name}!`;\n}");
expectKind("JS import/export", "code", "import { useState } from \"react\";");
expectKind("CommonJS require", "code", "const fs = require(\"fs\");");
expectKind("console.log çağrısı", "code", "console.log(\"test\")");
expectKind("üye metot çağrısı", "code", "app.listen(3000)");
expectKind("tek satır dize argümanlı çağrı", "code", "print(\"Merhaba\")");
expectKind("Python fonksiyon", "code",
  "def factorial(n):\n    if n <= 1:\n        return 1\n    return n * factorial(n - 1)");
expectKind("Python girintili if bloğu", "code",
  "if x > 0:\n    total += x");
expectKind("Python from import", "code", "from pathlib import Path");
expectKind("HTML etiketi", "code", "<div class=\"card\"><span>Merhaba</span></div>");
expectKind("kendi kendini kapatan JSX/HTML", "code", "<img src=\"logo.png\" />");
expectKind("CSS tek satır", "code", ".btn { color: #fff; background: #0f766e; }");
expectKind("CSS çok satırlı", "code", "body {\n  margin: 0;\n  font-size: 15px;\n}");
expectKind("SQL büyük harf SELECT", "code", "SELECT id, name FROM users WHERE active = 1;");
expectKind("SQL küçük harf WHERE koşuluyla", "code", "select id, name from users where id = 5");
expectKind("JSON nesnesi", "code", "{\"name\": \"ClipVault\", \"version\": \"1.1.2\"}");
expectKind("C/C++ include", "code", "#include <stdio.h>\nint main() {\n  return 0;\n}");
expectKind("Java public static void", "code", "public static void main(String[] args) {\n  System.out.println(\"Hi\");\n}");
expectKind("Rust fn", "code", "fn main() {\n    println!(\"Hello\");\n}");
expectKind("Go func", "code", "func main() {\n\tfmt.Println(\"Hello\")\n}");
expectKind("Markdown kod bloğu", "code", "```js\nconst a = 1;\n```");
expectKind("Shebang betiği", "code", "#!/bin/bash\necho \"Merhaba\"");
