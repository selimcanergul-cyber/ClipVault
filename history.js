/* Geçmiş (kayıt listesi) mantığı: akıllı tekrar algılama, sınırlama, birleştirme.
   Saf fonksiyonlardır (DOM/Electron yok); arayüz (app.js) ve Node testleri aynı kodu kullanır.
   Kayıt şeması DEĞİŞMEDİ: { id, text, kind, fav, tags, ts, ... }. Ek alanlar olduğu gibi korunur.
   Not: Tarayıcı ortamında `History` adı yerleşik bir nesneye ait olduğu için modül ClipHistory adıyla yayınlanır. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ClipHistory = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /** Karşılaştırma anahtarı. Yalnızca GÖRÜNMEZ/kodlama farklarını eşitler:
      Unicode NFC, görünmez sıfır genişlikli karakterler, \r\n ve \r -> \n, sondaki boşluklar.
      Baştaki boşluk/girinti, iç boşluklar ve büyük-küçük harf ANLAMLIDIR ve korunur. */
  function keyOf(text) {
    return String(text == null ? "" : text).normalize("NFC")
      .replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\r\n?/g, "\n").replace(/\s+$/, "");
  }

  // Kayıt başına anahtar önbelleği: anahtar metinle aynıysa tekrar saklanmaz (bellek tasarrufu).
  const cache = new WeakMap();
  function keyFor(clip) {
    const t = clip.text;
    let e = cache.get(clip);
    if (!e || e.text !== t) { const k = keyOf(t); e = { text: t, key: k === t ? null : k }; cache.set(clip, e); }
    return e.key === null ? t : e.key;
  }

  /** Metni listeye ekler; geçmişte aynı içerik varsa YENİ KAYIT OLUŞTURMAZ, mevcut kaydı en üste taşır.
      Mevcut kayıt aynı nesne olarak kalır (id, tags, fav, kind ve tüm ek alanlar korunur), yalnızca ts güncellenir.
      Dizi yerinde değiştirilir (liste en yeniden en eskiye sıralıdır).
      Döner: { clip, duplicate } veya geçersiz/boş metinde null. opts.create(text) yeni kayıt nesnesini üretir. */
  function upsert(clips, raw, opts) {
    const o = opts || {}, now = o.now || Date.now;
    if (typeof o.create !== "function") throw new TypeError("opts.create gerekli");
    const text = String(raw == null ? "" : raw).replace(/\s+$/, "");
    const key = keyOf(text);
    if (!text.trim() || !key.trim()) return null;
    const i = clips.findIndex((c) => c && c.kind !== "image" && typeof c.text === "string" && (c.text === text || keyFor(c) === key));
    if (i > -1) {
      const [c] = clips.splice(i, 1);
      c.ts = now();
      clips.unshift(c);
      return { clip: c, duplicate: true };
    }
    const clip = o.create(text);
    if (!clip.ts) clip.ts = now();
    clips.unshift(clip);
    return { clip, duplicate: false };
  }

  /** Sınırı aşınca en eski ve favori OLMAYAN kayıtları siler (favoriler korunur). Silinen sayısını döner. */
  function prune(clips, max, into) {
    let removed = 0;
    while (clips.length > max) {
      let j = -1;
      for (let i = clips.length - 1; i >= 0; i--) if (!clips[i].fav) { j = i; break; }
      if (j < 0) break;
      if (Array.isArray(into)) into.push(clips[j]);
      clips.splice(j, 1); removed++;
    }
    return removed;
  }

  /** Eski sürümlerden kalan, normalize edilince aynı olan kayıtları birleştirir (yerinde).
      En yeni kayıt (listede önde olan) korunur: id ve metin onundur. Etiketler birleşir, biri favoriyse favori kalır,
      ts en yeni olandır. Hiçbir etiket/favori bilgisi kaybolmaz. Birleştirilen kayıt sayısını döner. */
  function mergeDuplicates(clips) {
    const seen = new Map();
    let merged = 0;
    for (let i = 0; i < clips.length;) {
      const c = clips[i];
      if (c && c.kind === "image" && !(c.img && c.img.hash)) { i++; continue; }
      const k = c && c.kind === "image" ? "img:" + c.img.hash : "txt:" + keyFor(c), keep = seen.get(k);
      if (!keep) { seen.set(k, c); i++; continue; }
      if (!Array.isArray(keep.tags)) keep.tags = [];
      for (const t of Array.isArray(c.tags) ? c.tags : []) if (!keep.tags.includes(t)) keep.tags.push(t);
      if (c.fav) keep.fav = true;
      keep.ts = Math.max(keep.ts || 0, c.ts || 0);
      clips.splice(i, 1); merged++;
    }
    return merged;
  }

  /* ---------- Görsel kayıtları ----------
     Kayıt şeması (v2, geriye dönük uyumlu ek): { id, text: "1920×1080 PNG", kind: "image", fav, tags, ts, img: { hash, fmt, w, h, bytes, thumb } }
     Görselin baytları kayıtta DEĞİL, ana sürecin dosya deposunda durur. */
  const TEXT_KINDS = { link: 1, code: 1, text: 1 };
  const FMTS = ["png", "jpg", "webp"];
  const isInt = (n, max) => Number.isInteger(n) && n > 0 && n <= max;
  const imageLabel = (m) => `${m.w}×${m.h} ${m.fmt.toUpperCase()}`;

  function isValidImageMeta(m) {
    return !!m && typeof m === "object" && typeof m.hash === "string" && /^[a-f0-9]{32}$/.test(m.hash) && FMTS.includes(m.fmt)
      && isInt(m.w, 1e6) && isInt(m.h, 1e6) && isInt(m.bytes, 5e8);
  }
  const cleanImageMeta = (m) => ({ hash: m.hash, fmt: m.fmt, w: m.w, h: m.h, bytes: m.bytes, thumb: !!m.thumb });

  /** Görseli listeye ekler; aynı hash geçmişte varsa YENİ KAYIT OLUŞTURMAZ, mevcut kaydı (id, etiket, favori, ek alanlar korunarak) en üste taşır. */
  function upsertImage(clips, meta, opts) {
    const o = opts || {}, now = o.now || Date.now;
    if (typeof o.create !== "function") throw new TypeError("opts.create gerekli");
    if (!isValidImageMeta(meta)) return null;
    const i = clips.findIndex((c) => c && c.kind === "image" && c.img && c.img.hash === meta.hash);
    if (i > -1) {
      const [c] = clips.splice(i, 1);
      c.ts = now();
      if (meta.thumb) c.img.thumb = true;
      clips.unshift(c);
      return { clip: c, duplicate: true };
    }
    const clip = o.create(cleanImageMeta(meta));
    if (!clip.ts) clip.ts = now();
    clips.unshift(clip);
    return { clip, duplicate: false };
  }

  /** Görsellerin toplam boyutu maxBytes'ı aşarsa en eski, favori olmayan görselleri siler. En yeni kayıt (listenin başı) korunur. */
  function pruneImages(clips, maxBytes, into) {
    const total = () => clips.reduce((s, c) => s + (c && c.kind === "image" && c.img ? c.img.bytes : 0), 0);
    let removed = 0;
    while (total() > maxBytes) {
      let j = -1;
      for (let i = clips.length - 1; i > 0; i--) if (clips[i] && clips[i].kind === "image" && !clips[i].fav) { j = i; break; }
      if (j < 0) break;
      if (Array.isArray(into)) into.push(clips[j]);
      clips.splice(j, 1); removed++;
    }
    return removed;
  }

  const imageHashes = (clips) => clips.filter((c) => c && c.kind === "image" && c.img && c.img.hash).map((c) => c.img.hash);

  /** Depodan gelen tek kaydı doğrular ve temiz biçime getirir (geçersizse null). Bilinmeyen alanlar atılır. */
  function sanitizeClip(c) {
    if (!c || typeof c !== "object") return null;
    const base = {
      id: String(c.id || Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
      fav: !!c.fav, tags: Array.isArray(c.tags) ? c.tags.filter((t) => typeof t === "string").slice(0, 20) : [], ts: +c.ts || Date.now(),
    };
    if (c.kind === "image") {
      if (!isValidImageMeta(c.img)) return null;
      const img = cleanImageMeta(c.img);
      return { ...base, text: imageLabel(img), kind: "image", img };
    }
    if (typeof c.text !== "string") return null;
    return { ...base, text: c.text, kind: TEXT_KINDS[c.kind] ? c.kind : "text" };
  }

  /** Depolama şeması: v1 (yalnızca metin) -> v2 (+görsel kayıtları). Eklemeli değişiklik: mevcut metin kayıtlarına dokunulmaz. */
  function migrate(d) {
    if (!d || typeof d !== "object" || Array.isArray(d)) return null;
    if (!Array.isArray(d.clips)) d.clips = [];
    if (!(Number.isInteger(d.v) && d.v >= 2)) d.v = 2;
    return d;
  }

  /* ---------- Metin türü algılama (link / code / text) ----------
     Tek bir `;` veya Türkçe "var" kelimesinin düz metni kod saymasını önlemek için
     bütün-biçim (JSON/HTML/SQL/shebang) + satır tabanlı puanlama kullanılır. */
  const CODE_LINE_RES = [
    /^(?:export\s+)?(?:const|let|var)\s+(?:[a-zA-Z_$][\w$]*|\{[^}\n]+\}|\[[^\]\n]+\])\s*(?::[^=\n]+)?=/,
    /^(?:export\s+(?:default\s+)?)?(?:async\s+)?function(?:\s*\*|\s+[a-zA-Z_$][\w$]*)?\s*\(/,
    /^(?:export\s+(?:default\s+)?)?(?:(?:public|private|protected|abstract|final|sealed|pub)\s+)*(?:class|interface|enum|struct|trait|record)\s+[a-zA-Z_$][\w$]*(?:\s+(?:extends|implements)\s+[a-zA-Z_$][\w$.<>,\s]*)?\s*[{:(]/,
    /^(?:export\s+)?type\s+[A-Z][\w$]*(?:<[^>\n]+>)?\s*=/,
    /^(?:async\s+)?def\s+[a-zA-Z_]\w*\s*\([^)\n]*\)\s*(?:->[^:\n]+)?:/,
    /^(?:pub(?:\([^)\n]*\))?\s+)?(?:async\s+)?fn\s+[a-zA-Z_]\w*(?:<[^>\n]+>)?\s*\(/,
    /^func\s+(?:\([^)\n]+\)\s*)?[a-zA-Z_]\w*\s*\(/,
    /^(?:public|private|protected|static|final|virtual|override|extern|inline|const|int|void|char|float|double|bool|boolean|long|short|unsigned|auto|String)\s+(?:[\w<>\[\]*&?]+\s+)*[a-zA-Z_]\w*\s*(?:\([^)\n]*\)\s*(?:\{|;|const\b|throws\b|$)|=\s*\S.*;$)/,
    /^import\s+(?:\{[^}\n]+\}|\*\s+as\s+\w+|[\w$]+(?:\s*,\s*\{[^}\n]+\})?)\s+from\s+["']/,
    /^import\s+["'][^"'\n]+["']\s*;?$/,
    /^import\s+[a-zA-Z_][\w.]*(?:\s+as\s+[a-zA-Z_]\w*)?\s*;?$/,
    /^from\s+[a-zA-Z_.][\w.]*\s+import\s+[a-zA-Z_*]/,
    /^export\s+(?:default\s+|\{[^}\n]+\}|(?:const|let|var|function|async|class|interface|type|enum)\b)/,
    /^#(?:include|define|ifdef|ifndef|elif|endif|pragma)\b/,
    /^(?:using\s+[A-Z][\w.]*\s*;|package\s+[a-zA-Z_][\w.]*\s*;?$|namespace\s+[a-zA-Z_][\w.:]*\s*[{;]?$)/,
    /^module\.exports\s*=/,
    /^\}?\s*(?:if|else\s+if|while|for|switch|catch)\s*\([^)\n]*(?:[=<>!&|+\-*/;.]|\b(?:const|let|var|true|false|null|in|of)\b)[^)\n]*\)/,
    /^\}?\s*(?:if|else\s+if|while|for|switch|catch)\s*\([^)\n]*\)\s*(?:\{|;)/,
    /^\}?\s*(?:else|try|finally|do)\s*[{:]\s*$/,
    /^try\s*\{.*\}\s*catch\b/,
    /^(?:elif|while)\s+[^.!?;]+:\s*$/,
    /^for\s+[a-zA-Z_]\w*(?:\s*,\s*[a-zA-Z_]\w*)*\s+in\s+.+:\s*$/,
    /^if\s+.*[=<>!()\[\]].*:\s*$/,
    /^(?:return|throw|yield|await)\b.*;\s*$/,
    /^return\s+(?:true|false|null|undefined|None|True|False|-?\d+(?:\.\d+)?|[a-zA-Z_$][\w$]*)$/,
    /^return\s+.*(?:[+\-*/%=<>!&|^~?:()\[\]{}]|=>|\.\w+)/,
    /^throw\s+new\s+[A-Z][\w$]*\s*\(/,
    /^(?:break|continue)\s*;$/,
    /(?:\([^)\n]*\)|[a-zA-Z_$][\w$]*)\s*=>\s*(?:\{|[\w$(["'!`-])/,
    /\bconsole\.(?:log|warn|error|info|debug|table|dir|trace)\s*\(/,
    /^(?:await\s+)?[a-zA-Z_$][\w$]*\.[a-zA-Z_$][\w$.]*\s*\(/,
    /^(?:await\s+)?[a-zA-Z_$][\w$]*\s*\((?:[^)\n]*["'`=,;{}[\].]|[^)\n]*\b(?:true|false|null|undefined|None)\b|\s*)\)\s*;?$/,
    /^(?:await\s+)?[a-zA-Z_$][\w$]*(?:\.[a-zA-Z_$][\w$]*)*\s*\([^)\n]*\)\s*;$/,
    /^[a-zA-Z_$][\w$.\[\]]*\s*(?:[+\-*/%&|^]?=)\s*(?:["'`\[{(]|(?:true|false|null|undefined|None)\b|new\s+[A-Z]|-?\d+(?:\.\d+)?(?:\s*[;+\-*/]|$)|[a-zA-Z_$][\w$.\[\]()]*\s*(?:$|[;+\-*/%&|^?:]))/,
    /^[.#a-zA-Z_*][\w\s.,#:>+~[\]="'()-]*\{\s*(?:--)?[a-z-]+\s*:\s*[^;{}]+;\s*[^}]*\}$/,
    /^<\?(?:php)?\b/,
    /^@[a-zA-Z_][\w.]*(?:\([^)\n]*\))?$/,
  ];
  const PROSE_BULLET_RE = /^(?:[-*•]|\d+[.)])\s+\S/;
  const CODE_OP_RE = /(?:===|!==|&&|\|\||[a-zA-Z_]\w*::[a-zA-Z_]\w*)/;
  const SQL_SELECT_RE = /^(?:WITH\s+[a-zA-Z_]\w*\s+AS\s*\([\s\S]+\)\s*)?SELECT\s+(?:DISTINCT\s+)?(\*|[\w.*,\s()`"'[\]]+?)\s+FROM\s+[a-zA-Z_"`[\]][\w`"[\]]*(?:\.[a-zA-Z_"`[\]][\w`"[\]]*)?(?:\s+(?:AS\s+)?[a-zA-Z_]\w*)?(\s+(?:WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|CROSS|GROUP|ORDER|LIMIT|HAVING|UNION|ON|FETCH)\b|;|\s*$)/i;
  const SQL_OTHER_RE = /^(?:INSERT\s+INTO\s+[a-zA-Z_"`[\]][\w.`"[\]]*|UPDATE\s+[a-zA-Z_"`[\]][\w.`"[\]]*\s+SET\s+[a-zA-Z_]\w*\s*=|DELETE\s+FROM\s+[a-zA-Z_"`[\]][\w.`"[\]]*(?:\s+WHERE\b|;|\s*$)|(?:CREATE|ALTER|DROP)\s+(?:OR\s+REPLACE\s+)?(?:TABLE|VIEW|INDEX|DATABASE|SCHEMA|FUNCTION|TRIGGER|PROCEDURE)\s+[a-zA-Z_"`[\]])/i;

  function isJsonCode(s) {
    const first = s[0], last = s[s.length - 1];
    if (!((first === "{" && last === "}") || (first === "[" && last === "]"))) return false;
    try {
      const v = JSON.parse(s);
      if (first === "{") return !!v && typeof v === "object" && !Array.isArray(v);
      return Array.isArray(v) && v.length > 0 && (v.length > 1 || (!!v[0] && typeof v[0] === "object"));
    } catch { return false; }
  }

  function isHtmlCode(s) {
    if (s[0] !== "<" || s[s.length - 1] !== ">") return false;
    if (!/^<(?:!DOCTYPE\b|\?xml\b|[a-zA-Z][\w:-]*(?:\s[^<>]*)?\/?>)/i.test(s)) return false;
    return /^<(?:!DOCTYPE\b|\?xml\b)/i.test(s)
      || /<\/[a-zA-Z][\w:-]*\s*>/.test(s)
      || /<[a-zA-Z][\w:-]*(?:\s[^<>]*)?\/>/.test(s)
      || /<[a-zA-Z][\w:-]*\s+[^<>]*\b[a-zA-Z_:][\w:.-]*\s*=\s*["']/.test(s);
  }

  function isSqlCode(s) {
    const body = s.replace(/^(?:--[^\n]*\r?\n\s*)+/, "");
    if (SQL_OTHER_RE.test(body)) return true;
    const m = body.match(SQL_SELECT_RE);
    if (!m) return false;
    const upper = /\bSELECT\b/.test(body) && /\bFROM\b/.test(body);
    const hasSqlCue = m[1].includes("*") || m[1].includes(",") || m[1].includes("(") || /\S/.test(m[2]);
    return upper || hasSqlCue;
  }

  function isCodeLine(line, multi, hasBraces) {
    if (PROSE_BULLET_RE.test(line)) return false;
    for (let i = 0; i < CODE_LINE_RES.length; i++) if (CODE_LINE_RES[i].test(line)) return true;
    if (CODE_OP_RE.test(line)) return true;
    if (multi) {
      if (/^<\/?[a-zA-Z][\w:-]*(?:\s+[^<>]*)?\/?>(?:\s*$|.*<\/[a-zA-Z][\w:-]*>)/.test(line)) return true;
      if (/^(?:case\s+[^:\n]+:|default\s*:)\s*(?:$|break;|return\b)/.test(line)) return true;
      if (hasBraces) {
        if (/^(?:[.#@*]|[a-zA-Z][\w-]*(?:[.#:\[\s>+~,-][^\n{]*)?)\s*\{\s*$/.test(line)) return true;
        if (/^(?:--)?[a-z]+(?:-[a-z]+)*\s*:\s*[^;{}]+;\s*$/.test(line)) return true;
        if (/^["']?[a-zA-Z_$][\w$-]*["']?\s*:\s*(?:true|false|null|undefined|-?\d+(?:\.\d+)?|["'`\[{(]).*,?\s*$/.test(line)) return true;
      }
    }
    return false;
  }

  function isProseLine(line) {
    if (/^#{2,6}\s+\S/.test(line) || PROSE_BULLET_RE.test(line) || /\*\*[^\s*][^*]*[^\s*]\*\*/.test(line)) return true;
    const words = line.match(/\p{L}{2,}/gu);
    return !!words && words.length >= 3;
  }

  /** Metni 'link', 'code' veya 'text' olarak sınıflandırır. */
  function detectKind(raw) {
    const s = String(raw == null ? "" : raw).trim();
    if (!s) return "text";
    if (/^(https?:\/\/|www\.)\S+$/i.test(s)) return "link";
    if (/^#!\s*\/\S+/.test(s)) return "code";
    if (/^```[\w-]*\r?\n[\s\S]*\r?\n```$/.test(s)) return "code";
    if (isJsonCode(s) || isHtmlCode(s) || isSqlCode(s)) return "code";

    const lines = s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const multi = lines.length > 1;
    const hasBraces = multi && s.includes("{") && s.includes("}");
    let codeCount = 0, structCount = 0, proseCount = 0, inBlockComment = false;

    for (const line of lines) {
      if (inBlockComment) {
        structCount++;
        if (line.includes("*/")) inBlockComment = false;
        continue;
      }
      if (line.startsWith("/*")) {
        structCount++;
        if (!line.includes("*/")) inBlockComment = true;
        continue;
      }
      if (line.startsWith("//") || /^[{}[\]();,]+$/.test(line)) {
        structCount++;
        continue;
      }
      if (isCodeLine(line, multi, hasBraces)) { codeCount++; continue; }
      if (multi && /^#\s+\S/.test(line)) continue; // tek '#' yorum ya da Markdown başlığı olabilir: tarafsız
      if (isProseLine(line)) proseCount++;
    }

    if (!multi) return codeCount === 1 ? "code" : "text";
    const total = lines.length;
    return codeCount >= 1 && (codeCount + structCount) / total >= 0.45 && (codeCount + structCount) > proseCount ? "code" : "text";
  }

  return { keyOf, upsert, prune, mergeDuplicates, upsertImage, pruneImages, imageHashes, sanitizeClip, migrate, isValidImageMeta, imageLabel, detectKind };
});
