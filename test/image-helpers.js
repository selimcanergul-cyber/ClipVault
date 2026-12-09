// Testler için yardımcılar: sahte pano (Electron 44+ biçimi), sahte nativeImage, sentetik görsel başlıkları.
const { imageInfo } = require("../image-info.js");

const pngHeader = (w, h) => {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8); b.write("IHDR", 12, "latin1"); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20);
  return b;
};
const jpegHeader = (w, h) => Buffer.concat([
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.alloc(14),
  Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, h >> 8, h & 255, w >> 8, w & 255, 0x03]), Buffer.alloc(9), Buffer.from([0xff, 0xd9]),
]);

class FakeItem { constructor(d) { this.d = d; } }

function fakeClipboard(types = null) {
  const st = { types, blobSize: null, readError: false, writeError: false, arrayBufferCalls: 0, reads: 0 };
  return {
    st,
    has: async (m) => !!(st.types && st.types[m]),
    read: async () => {
      st.reads++;
      if (st.readError) throw new Error("boom");
      if (!st.types) return [];
      return [{ types: Object.keys(st.types), getType: async (m) => { const b = st.types[m]; return { size: st.blobSize ?? b.length, arrayBuffer: async () => { st.arrayBufferCalls++; return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } }; } }];
    },
    write: async (items) => { if (st.writeError) throw new Error("w"); st.types = { "image/png": Buffer.from(await items[0].d["image/png"].arrayBuffer()) }; },
  };
}

function fakeNativeImage({ undecodable = false } = {}) {
  const calls = { resize: [], toJPEG: 0 };
  const mk = (w, h) => ({
    isEmpty: () => false, getSize: () => ({ width: w, height: h }),
    resize: (o) => { calls.resize.push([o.width, o.height]); return mk(o.width, o.height); },
    toPNG: () => Buffer.from(`PNG:${w}x${h}`), toJPEG: () => { calls.toJPEG++; return Buffer.from(`JPG:${w}x${h}`); },
  });
  return { calls, createFromBuffer: (buf) => { if (undecodable) return { isEmpty: () => true }; const i = imageInfo(buf); return i ? mk(i.w, i.h) : { isEmpty: () => true }; } };
}

module.exports = { pngHeader, jpegHeader, FakeItem, fakeClipboard, fakeNativeImage };
