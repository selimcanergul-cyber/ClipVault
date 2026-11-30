/* Hassas bilgi tespiti. Hem ana süreçte (main.js) hem arayüzde (index.html) kullanılır.
   UYARI: Sezgiseldir, kusursuz DEĞİLDİR. Kaçırdığı (yanlış negatif) ve gereksiz engellediği
   (yanlış pozitif) durumlar olabilir. Hex biçimli gizli anahtarlar bilerek kapsanmaz,
   çünkü git/SHA özetlerinden ayırt edilemezler. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Sensitive = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";
  const MAX_SCAN = 100000;
  const SECRET_WORDS = "pass(?:word|wd)?|parola|şifre|sifre|secret|token|api[_-]?key|private[_-]?key|access[_-]?key|client[_-]?secret|authorization";
  const RULES = [
    [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----/, "özel anahtar"],
    [/\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{5,}/, "JWT"],
    [/\b(?:AKIA|ASIA|AGPA|AIDA|AROA)[0-9A-Z]{16}\b/, "AWS anahtarı"],
    [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}|\bgithub_pat_\w{20,}/, "GitHub token"],
    [/\bglpat-[\w-]{20,}/, "GitLab token"],
    [/\bxox[abprs]-[\w-]{10,}/, "Slack token"],
    [/\b(?:sk|rk|pk)_live_[A-Za-z0-9]{16,}/, "Stripe anahtarı"],
    [/\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{20,}/, "API anahtarı"],
    [/\bAIza[\w-]{35}/, "Google API anahtarı"],
    [/\bnpm_[A-Za-z0-9]{36}\b/, "npm token"],
    [/\bBearer\s+[A-Za-z0-9._~+\/-]{20,}/i, "Bearer token"],
    [/\b[a-z][a-z0-9+.-]*:\/\/[^\s:@\/]+:[^\s@\/]+@[^\s\/]+/i, "kimlik bilgisi içeren bağlantı"],
    [new RegExp("[\\w.-]{0,40}(?:" + SECRET_WORDS + ")[\\w.-]{0,40}[\"']?\\s*[:=]\\s*[\"']?[^\\s\"',;]{4,}", "i"), "parola veya gizli anahtar"],
  ];
  const IBAN_RE = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}(?:\s?[A-Z0-9]{1,4})?\b/gi;

  function luhn(d) { let s = 0, a = false; for (let i = d.length - 1; i >= 0; i--) { let n = +d[i]; if (a) { n *= 2; if (n > 9) n -= 9; } s += n; a = !a; } return s % 10 === 0; }
  function tckn(d) {
    if (d.length !== 11 || d[0] === "0") return false;
    const n = [...d].map(Number), o = n[0] + n[2] + n[4] + n[6] + n[8], e = n[1] + n[3] + n[5] + n[7];
    if ((((o * 7 - e) % 10) + 10) % 10 !== n[9]) return false;
    return n.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === n[10];
  }
  function iban(s) {
    const c = s.replace(/\s/g, "").toUpperCase();
    if (!/^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$/.test(c)) return false;
    let m = 0;
    for (const ch of c.slice(4) + c.slice(0, 4)) for (const x of /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55)) m = (m * 10 + +x) % 97;
    return m === 1;
  }
  function entropy(s) { const f = {}; for (const c of s) f[c] = (f[c] || 0) + 1; let e = 0; for (const k in f) { const p = f[k] / s.length; e -= p * Math.log2(p); } return e; }
  function randomToken(s) {
    if (s.length < 24 || s.length > 512 || !/^[A-Za-z0-9+\/_=-]+$/.test(s)) return false;
    if (!(/[a-z]/.test(s) && /[A-Z]/.test(s) && /\d/.test(s))) return false;
    return entropy(s) >= 4.0;
  }

  /** Hassas görünüyorsa kısa bir etiket (string), değilse null döner. Metnin kendisini asla döndürmez. */
  function check(text) {
    if (typeof text !== "string") return null;
    const t = text.replace(/[\u200B-\u200D\uFEFF]/g, "").slice(0, MAX_SCAN);
    for (const [re, label] of RULES) if (re.test(t)) return label;
    for (const m of t.match(/(?:\d[ -]?){13,19}/g) || []) { const d = m.replace(/\D/g, ""); if (d.length >= 13 && d.length <= 19 && /^[3-6]/.test(d) && luhn(d)) return "kart numarası"; }
    for (const m of t.match(/(?<!\d)\d{11}(?!\d)/g) || []) if (tckn(m)) return "T.C. kimlik no";
    for (const m of t.match(IBAN_RE) || []) if (iban(m)) return "IBAN";
    if (randomToken(t.trim())) return "anahtar benzeri rastgele dizge";
    return null;
  }
  return { check };
});
