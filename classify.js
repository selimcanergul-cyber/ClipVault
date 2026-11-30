/* İçerik türü sınıflandırma (bağlantı / kod / metin). Hem arayüzde (index.html) hem testlerde kullanılır.
   UYARI: Sezgiseldir, kusursuz DEĞİLDİR. Düz metinlerdeki günlük kelimeler ("var", "let", "class",
   "return", "select ... from") ve noktalama işaretleri (";", "()") tek başına "kod" sayılmaz. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Classify = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LABELS = { link: "Bağlantı", code: "Kod", text: "Metin" };

  function isJson(s) {
    if (!((s.startsWith("{") && s.endsWith("}")) || (s.startsWith("[") && s.endsWith("]")))) return false;
    try {
      const v = JSON.parse(s);
      if (Array.isArray(v)) {
        // Tek öğeli basit köşeli parantez notları (ör. [2026]) kod sayılmasın
        return v.length > 1 || v.some((x) => x !== null && typeof x === "object") || s.includes("\n");
      }
      return v !== null && typeof v === "object";
    } catch {
      return false;
    }
  }

  function hasHtmlTag(s) {
    if (/<!DOCTYPE\s+html\b/i.test(s)) return true;
    if (/<([a-zA-Z][a-zA-Z0-9:-]*)(?:\s+[^>]*)?>[\s\S]*<\/\1\s*>/.test(s)) return true;
    if (/<[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[a-zA-Z_:][\w:.-]*\s*=\s*(?:"[^"]*"|'[^']*'|\{[^}]*\}))+\s*\/?>/.test(s)) return true;
    if (/<[a-zA-Z][a-zA-Z0-9:-]*(?:\s+[^>\n]*)?\/>/.test(s)) return true;
    return false;
  }

  function hasSql(s) {
    // Düz metindeki "select ... from ..." cümlelerini ayırmak için büyük harf veya açık SQL yan tümceleri gerekir
    if (/\bSELECT\s+(?:\*|[a-zA-Z_`"\[\]().,\s]+?)\s+FROM\s+[a-zA-Z_`"\[]/.test(s)) return true;
    if (/\bselect\s+\*\s+from\s+[a-zA-Z_`"\[]/i.test(s)) return true;
    if (/\bselect\s+[a-zA-Z_`"\[\]().*,\s]+?\s+from\s+[a-zA-Z_`"\[]+(?:[\s\S]*?(?:\bwhere\s+[a-zA-Z_`".]+\s*(?:=|!=|<>|>=?|<=?|\blike\b|\bin\s*\(|\bis\s+(?:not\s+)?null\b)|\b(?:inner|left|right|full|cross)\s+join\b|\bgroup\s+by\b|\border\s+by\b|\blimit\s+\d+))/i.test(s)) return true;
    if (/\bINSERT\s+INTO\s+[a-zA-Z_`"\[]+\s*(?:\([^)]+\)\s*)?VALUES\b/i.test(s)) return true;
    if (/\bUPDATE\s+[a-zA-Z_`"\[]+\s+SET\s+[a-zA-Z_`"\[]+\s*=/i.test(s)) return true;
    if (/\bDELETE\s+FROM\s+[a-zA-Z_`"\[]+\s+WHERE\b/i.test(s)) return true;
    if (/\b(?:CREATE|ALTER|DROP)\s+(?:OR\s+REPLACE\s+)?(?:TABLE|VIEW|INDEX|DATABASE|FUNCTION|PROCEDURE)\b/i.test(s)) return true;
    return false;
  }

  function codeScore(t) {
    const s = t.trim();
    if (!s) return 0;

    // Güçlü, tek başına yeterli kod kalıpları (>= 3 puan)
    if (/^#![ \t]*\//.test(s)) return 3;
    if (/^```[a-z0-9_-]*\r?\n[\s\S]*\r?\n```$/i.test(s)) return 3;
    if (isJson(s)) return 3;
    if (/\/\*[\s\S]*?\*\//.test(s)) return 3;
    if (hasHtmlTag(s)) return 3;
    if (hasSql(s)) return 3;

    if (/\b(?:const|let|var)\s+[a-zA-Z_$][\w$]*\s*(?::\s*[\w$<>\[\]| &]+)?\s*=/.test(s)) return 3;
    if (/\bfunction\s*\*?\s*(?:[a-zA-Z_$][\w$]*\s*)?\([^)\n]*\)\s*\{/.test(s)) return 3;
    if (/(?:\([^)\n]*\)|[a-zA-Z_$][\w$]*)\s*=>\s*(?:\{|[a-zA-Z_$0-9"'`(\[!])/.test(s)) return 3;
    if (/^\s*(?:async\s+)?def\s+[a-zA-Z_]\w*\s*\([^)\n]*\)\s*(?:->\s*[^:\n]+)?:/m.test(s)) return 3;
    if (/^\s*(?:export\s+(?:default\s+)?)?(?:abstract\s+)?class\s+[A-Z_a-z$][\w$]*(?:\s*(?:\([^)\n]*\)|(?:extends|implements)\s+[\w.$<>]+))?\s*[:{]/m.test(s)) return 3;
    if (/^\s*(?:pub\s+)?(?:async\s+)?fn\s+[a-zA-Z_]\w*\s*(?:<[^>\n]+>)?\s*\(/m.test(s)) return 3;
    if (/^\s*func\s+(?:\([^)\n]+\)\s*)?[a-zA-Z_]\w*\s*\(/m.test(s)) return 3;
    if (/^\s*#(?:include|define|ifdef|ifndef|pragma)\b/m.test(s)) return 3;
    if (/\b(?:public|private|protected)\s+(?:static\s+)?(?:final\s+|async\s+|readonly\s+)?(?:void|int|long|float|double|boolean|bool|string|String|class|interface|struct|enum|fn|func|function)\b/.test(s)) return 3;
    if (/^\s*(?:import|export)\s+(?:type\s+)?(?:\{[^}\n]*\}|[*a-zA-Z_$][\w$,\s*]*\s+from\s+["'`]|["'`][^"'`\n]+["'`])/m.test(s)) return 3;
    if (/^\s*export\s+(?:default\s+)?(?:const|let|var|function|async\s+function|class|interface|type|enum)\b/m.test(s)) return 3;
    if (/^\s*from\s+[a-zA-Z_.][\w.]*\s+import\s+(?:\*|\(?[a-zA-Z_][\w,\s]*\)?)/m.test(s)) return 3;
    if (/^\s*import\s+[a-zA-Z_][\w.]*(?:\s+as\s+[a-zA-Z_]\w*|\s*,\s*[a-zA-Z_][\w.]*)+\s*;?\s*$/m.test(s)) return 3;
    if (/^\s*import\s+(?:os|sys|re|json|math|time|datetime|pathlib|typing|collections|itertools|functools|subprocess|asyncio|unittest|pytest|numpy|pandas|requests|flask|django|fastapi|torch|cv2|random|logging|threading|multiprocessing)\s*$/m.test(s)) return 3;
    if (/^\s*(?:package|using)\s+[a-zA-Z_][\w.]*\s*;/m.test(s)) return 3;
    if (/\bmodule\.exports\b|\brequire\s*\(\s*["'`][^"'`\n]+["'`]\s*\)/.test(s)) return 3;
    if (/\b(?:console\.(?:log|error|warn|info|debug)|System\.out\.print(?:ln)?|fmt\.Print(?:ln|f)?|println!|printf|document\.(?:querySelector|getElementById|createElement)|window\.[a-zA-Z_$]\w*)\s*\(/.test(s)) return 3;
    if (/===|!==/.test(s)) return 3;
    if (/[.#@a-zA-Z_][\w\s,>*~:-]*\{\s*[a-z-]+\s*:\s*[^;{}\n]+;/.test(s)) return 3;
    if (/^[a-zA-Z_$][\w$]*\.[a-zA-Z_$][\w$]+\([^)\n]*\)\s*;?$/.test(s)) return 3;
    if (/^[a-zA-Z_$][\w$]*\((?:["'`][^"'`\n]*["'`]|[^()\n]*,[^()\n]*)\)\s*;?$/.test(s)) return 3;

    // İkincil yapısal sinyaller: tek başına düz metni "kod" yapmaz, birleşince eşiğe ulaşır
    const lines = s.split(/\r?\n/);
    for (let i = 0; i < lines.length - 1; i++) {
      if (/^\s*(?:if|elif|else|while|for|try|except|finally|with)\b[^.\n]*:\s*$/.test(lines[i]) &&
          /^(?:[ \t]{2,}|\t)\S/.test(lines[i + 1])) {
        return 3;
      }
    }
    if (/\S\s*\{\s*$/m.test(s) && /^\s*\}[;),]?\s*$/m.test(s)) return 3;

    let score = 0;
    let semiLines = 0;
    let assignLines = 0;
    let callLines = 0;
    let indentedCodeLines = 0;

    for (const line of lines) {
      const tr = line.trim();
      if (!tr) continue;
      const isList = /^(?:\d+[.)]|[-*•])\s+/.test(tr);
      if (!isList && /[^\s;]\s*;\s*$/.test(tr) &&
          (/[=(){}\[\].<>+*/"'`]|->|=>|::|^(?:return|break|continue|pass|debugger)\s*;$/.test(tr) ||
           /^[a-zA-Z_][\w-]*\s*:\s*[^:\n]+;$/.test(tr))) {
        semiLines++;
      }
      if (/^[a-zA-Z_$][\w$]*\s*=\s*(?!=)\S/.test(tr)) assignLines++;
      if (/^[a-zA-Z_$][\w$]*\([^()\n]*\)\s*;?$/.test(tr)) callLines++;
      if (/^(?:[ \t]{2,}|\t)\S/.test(line) && /[=();{}\[\]]|->|=>/.test(tr)) indentedCodeLines++;
    }

    if (semiLines >= 2) score += 3;
    else if (semiLines === 1) score += (lines.length <= 2 ? 2 : 1);

    if (assignLines >= 2 && /=\s*(?:["'`{\[]|[a-zA-Z_$][\w$]*\()/.test(s)) score += 3;
    else if (assignLines >= 2) score += 2;
    else if (assignLines === 1 && /=\s*(?:["'`{\[]|[a-zA-Z_$][\w$]*\()/.test(s)) score += 2;
    else if (assignLines === 1) score += 1;

    if (callLines >= 2) score += 2;
    else if (callLines === 1) score += 1;

    if (indentedCodeLines >= 2) score += 2;
    if (/(?:^|\n)\s*\/\/\s*\S/.test(s)) score += 2;
    if (/(?:^|[;{}])\s*(?:if|else\s+if|while|switch|catch)\s*\((?:\s*!?\s*[a-zA-Z_$][\w$]*\s*|[^)\n]*[=<>!&|;+\-*\/.[\]][^)\n]*)\)\s*\{?/m.test(s)) score += 2;
    if (/(?:^|[;{}])\s*for\s*\([^)\n]*(?:;|\b(?:in|of)\b|:)[^)\n]*\)\s*\{?/m.test(s)) score += 2;
    if (/\b[a-zA-Z_$][\w$]+\.[a-zA-Z_$][\w$]+\s*\(/.test(s)) score += 2;
    if (/&&|\|\|/.test(s)) score += 2;
    if (/(?:!=|<=|>=|\+\+|--|\+=|-=|\*=|\/=|::|->)/.test(s)) score += 1;
    if (/^\s*(?:return|throw|await|yield)(?:\s*;|\s+[a-zA-Z_$0-9"'`(\[{!-][^\s.]*\s*;?\s*$|\s+[^\n]*[=(){}\[\];"'`+\-*/<>])/m.test(s)) score += 1;
    if (/[{}]/.test(s)) score += 1;

    return score;
  }

  function kind(text) {
    if (typeof text !== "string") return "text";
    const s = text.trim();
    if (!s) return "text";
    if (/^(https?:\/\/|www\.)\S+$/i.test(s)) return "link";
    return codeScore(s) >= 3 ? "code" : "text";
  }

  return { kind, LABELS };
});
