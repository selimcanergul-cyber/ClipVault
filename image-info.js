/* Görsel baytlarından biçim ve boyut okur: yalnızca BAŞLIĞA bakar, görseli çözmez (decode etmez).
   Böylece devasa/bozuk görseller bellek harcanmadan elenebilir. Desteklenen biçimler: PNG, JPEG, WEBP. */
"use strict";

const ok = (n) => Number.isInteger(n) && n > 0 && n <= 1e6;

function imageInfo(buf) {
  if (!buf || buf.length < 24) return null;
  // PNG: 8 baytlık imza + IHDR parçası (genişlik/yükseklik 16..23)
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 && buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a) {
    if (buf.toString("latin1", 12, 16) !== "IHDR") return null;
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    return ok(w) && ok(h) ? { fmt: "png", w, h } : null;
  }
  // JPEG: SOFn işaretçisini bul (C4, C8, CC hariç)
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m === 0xff) { i++; continue; }
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      if (m === 0xd9 || m === 0xda) return null; // SOF görmeden görüntü verisi/son geldi
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        const h = buf.readUInt16BE(i + 5), w = buf.readUInt16BE(i + 7);
        return ok(w) && ok(h) ? { fmt: "jpg", w, h } : null;
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
    return null;
  }
  // WEBP: RIFF....WEBP + VP8 (kayıplı) / VP8L (kayıpsız) / VP8X (genişletilmiş)
  if (buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
    const t = buf.toString("latin1", 12, 16);
    let w, h;
    if (t === "VP8X") { w = 1 + buf.readUIntLE(24, 3); h = 1 + buf.readUIntLE(27, 3); }
    else if (t === "VP8L" && buf[20] === 0x2f) {
      w = 1 + (buf[21] | ((buf[22] & 0x3f) << 8));
      h = 1 + ((buf[22] >> 6) | (buf[23] << 2) | ((buf[24] & 0x0f) << 10));
    } else if (t === "VP8 " && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
      w = buf.readUInt16LE(26) & 0x3fff; h = buf.readUInt16LE(28) & 0x3fff;
    } else return null;
    return ok(w) && ok(h) ? { fmt: "webp", w, h } : null;
  }
  return null;
}

module.exports = { imageInfo };
