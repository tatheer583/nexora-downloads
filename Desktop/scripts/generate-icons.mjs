// Generates original Nexora AI Desktop icon.png (256x256) and multi-size Windows icon.ico (16/32/48/256)
// Pure Node.js with zero external binary dependencies.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ASSETS_DIR = path.resolve(import.meta.dirname, '..', 'assets');
fs.mkdirSync(ASSETS_DIR, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function renderIconRGBA(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const r = size * 0.22;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const nx = x / (size - 1);
      const ny = y / (size - 1);

      // Rounded square mask
      const cx = Math.max(r, Math.min(size - 1 - r, x));
      const cy = Math.max(r, Math.min(size - 1 - r, y));
      const dist = Math.hypot(x - cx, y - cy);
      if (dist > r + 0.6) {
        rgba[idx + 3] = 0;
        continue;
      }
      const edgeAlpha = dist > r - 0.6 ? Math.max(0, Math.min(1, (r + 0.6 - dist) / 1.2)) : 1;

      // Deep emerald-slate diagonal gradient background (#0c2430 -> #114552)
      let R = Math.round(12 + nx * 10 + ny * 8);
      let G = Math.round(36 + nx * 36 + ny * 18);
      let B = Math.round(48 + nx * 42 + ny * 26);

      // Subtle inner border ring
      const borderInset = size * 0.06;
      const onBorder =
        x < borderInset || x > size - 1 - borderInset || y < borderInset || y > size - 1 - borderInset;
      if (onBorder && dist < r - 1) {
        R = Math.min(255, R + 18);
        G = Math.min(255, G + 42);
        B = Math.min(255, B + 38);
      }

      // Crisp geometric "N" monogram + accent circuit node
      const inLeftBar = nx >= 0.25 && nx <= 0.36 && ny >= 0.22 && ny <= 0.78;
      const inRightBar = nx >= 0.64 && nx <= 0.75 && ny >= 0.22 && ny <= 0.78;
      const diagCenter = 0.25 + ((ny - 0.22) / 0.56) * 0.50;
      const inDiag = ny >= 0.22 && ny <= 0.78 && Math.abs(nx - diagCenter) <= 0.068;

      if (inLeftBar || inRightBar || inDiag) {
        // Mint-white high contrast gradient
        R = Math.round(230 - ny * 40);
        G = Math.round(252 - ny * 12);
        B = Math.round(244 - ny * 24);
      }

      // Bright teal node dot at top-right accent
      const nodeDist = Math.hypot(nx - 0.78, ny - 0.22);
      if (nodeDist <= 0.065) {
        R = 66;
        G = 228;
        B = 188;
      }

      rgba[idx] = R;
      rgba[idx + 1] = G;
      rgba[idx + 2] = B;
      rgba[idx + 3] = Math.round(edgeAlpha * 255);
    }
  }
  return rgba;
}

function encodePNG(size, rgba) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function buildICO(pngEntries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // ICO
  header.writeUInt16LE(pngEntries.length, 4);

  const dirEntries = [];
  let offset = 6 + pngEntries.length * 16;
  for (const { size, data } of pngEntries) {
    const e = Buffer.alloc(16);
    e[0] = size >= 256 ? 0 : size;
    e[1] = size >= 256 ? 0 : size;
    e[2] = 0;
    e[3] = 0;
    e.writeUInt16LE(1, 4); // planes
    e.writeUInt16LE(32, 6); // bpp
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    dirEntries.push(e);
    offset += data.length;
  }
  return Buffer.concat([header, ...dirEntries, ...pngEntries.map((x) => x.data)]);
}

const sizes = [16, 32, 48, 256];
const entries = sizes.map((size) => ({ size, data: encodePNG(size, renderIconRGBA(size)) }));
const png256 = entries.find((e) => e.size === 256).data;
fs.writeFileSync(path.join(ASSETS_DIR, 'icon.png'), png256);
fs.writeFileSync(path.join(ASSETS_DIR, 'icon.ico'), buildICO(entries));
console.log(`Generated original icons in ${ASSETS_DIR} (icon.png: ${png256.length}B, icon.ico: ${fs.statSync(path.join(ASSETS_DIR, 'icon.ico')).size}B)`);
