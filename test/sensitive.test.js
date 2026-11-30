const test = require("node:test");
const assert = require("node:assert");
const { check } = require("../sensitive.js");
// Sahte örnekler çalışma anında birleştirilir: GitHub "secret scanning" depoyu engellemesin.
const hit = (ad, s) => test("engellenmeli: " + ad, () => assert.ok(check(s), "algılanmadı: " + s));
const miss = (ad, s) => test("kaydedilmeli: " + ad, () => assert.equal(check(s), null, "yanlış pozitif: " + s));

hit("özel anahtar", "-----BEGIN RSA PRIVATE" + " KEY-----\nMIIEabc");
hit("JWT", "eyJhbGciOiJIUzI1NiJ9." + "eyJzdWIiOiIxMjM0NTY3ODkwIn0." + "abcDEF123_-xyz");
hit("AWS", "AKIA" + "IOSFODNN7EXAMPLE");
hit("GitHub", "ghp_" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8");
hit("Slack", "xoxb-" + "123456789012-abcdefghijklmnop");
hit("Stripe", "sk_live_" + "abcdefghijklmnop1234");
hit("Google", "AIza" + "SyA1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q");
hit("Bearer", "Authorization: Bearer abcdefghijklmnopqrstuvwxyz123456");
hit("bağlantı dizesi", "postgres://admin:hunter2pass@db.example.com:5432/app");
hit(".env", "DB_PASSWORD=supersecret123");
hit("JSON", '{"api_key": "abcd1234efgh"}');
hit("Türkçe şifre", "şifre: deneme1234");
hit("kart", "4111 1111 1111 1111");
hit("TCKN", "10000000146");
hit("IBAN", "TR33 0006 1005 1978 6457 8413 26");
hit("rastgele dizge", "aB3dE9fG2hJ5kL8mN1pQ4rS7tU0vW");

miss("git komutu", 'git commit -m "fix: login bug"');
miss("URL", "https://github.com/anthropics/claude-code");
miss("kısa token ataması", "const token = 1;");
miss("SQL", "SELECT * FROM users WHERE id = 5;");
miss("git SHA", "3f786850e387550fdab836ed7e6dc881de23001b");
miss("UUID", "123e4567-e89b-12d3-a456-426614174000");
miss("ms zaman damgası", "1700000000000");
miss("düz metin", "Merhaba dünya, bu bir deneme metni");
miss("kod", "function add(a, b) { return a + b; }");
miss("author alanı", "author: John Doe");
miss("Windows yolu", "C:\\Users\\ali\\Documents\\proje");
miss("camelCase isim", "getUserAccountSettingsHandler2");
miss("telefon", "05321234567");
miss("tarih", "Toplantı 2026-12-01 saat 14:30'da");
