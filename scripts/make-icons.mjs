// Draws Nook's icons and store promo tile as PNGs, with no dependencies.
// Run with: npm run icons
//
// The mark is an indigo rounded square holding a white window: a top bar over two
// panes side by side, the narrow one slightly translucent.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TOP = [0x6d, 0x6e, 0xf0];
const BOTTOM = [0x4f, 0x50, 0xc8];
const SAMPLES = 4; // 4×4 supersampling for smooth edges

// ---------- PNG encoding ----------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function png(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------- Shapes ----------

function inRoundRect(px, py, x, y, w, h, r) {
  if (px < x || py < y || px > x + w || py > y + h) return false;
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  return (px - cx) ** 2 + (py - cy) ** 2 <= r * r;
}

const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Render by sampling `shade(x, y)` → [r, g, b, a] (0–255, a 0–1) on a supersampled grid. */
function render(width, height, shade) {
  const out = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0; let g = 0; let b = 0; let a = 0;
      for (let sy = 0; sy < SAMPLES; sy++) {
        for (let sx = 0; sx < SAMPLES; sx++) {
          const [cr, cg, cb, ca] = shade(x + (sx + 0.5) / SAMPLES, y + (sy + 0.5) / SAMPLES);
          r += cr * ca; g += cg * ca; b += cb * ca; a += ca;
        }
      }
      const i = (y * width + x) * 4;
      if (a > 0) {
        out[i] = Math.round(r / a);
        out[i + 1] = Math.round(g / a);
        out[i + 2] = Math.round(b / a);
      }
      out[i + 3] = Math.round((a / (SAMPLES * SAMPLES)) * 255);
    }
  }
  return out;
}

/**
 * The glyph inside a box at (x, y) of size w × h: a window's top bar over two panes,
 * a narrow one and a wide one. Returns opacity 0–1 (0 = background).
 */
function glyph(px, py, x, y, w, h) {
  const gap = w * 0.1;
  const r = w * 0.09;
  const barH = h * 0.2;
  const paneY = y + barH + gap;
  const paneH = h - barH - gap;
  const leftW = (w - gap) * 0.38;
  if (inRoundRect(px, py, x, y, w, barH, Math.min(r, barH / 2))) return 1;
  if (inRoundRect(px, py, x, paneY, leftW, paneH, r)) return 0.72;
  if (inRoundRect(px, py, x + leftW + gap, paneY, w - leftW - gap, paneH, r)) return 1;
  return 0;
}

function icon(size) {
  // Chrome's guidance: the 128px icon has 16px of transparent padding around a 96px mark.
  const pad = size >= 128 ? size / 8 : size >= 48 ? size / 24 : 0;
  const box = size - pad * 2;
  const inset = box * (size <= 16 ? 0.19 : 0.22);
  return render(size, size, (px, py) => {
    if (!inRoundRect(px, py, pad, pad, box, box, box * 0.24)) return [0, 0, 0, 0];
    const bg = mix(TOP, BOTTOM, (py - pad) / box);
    const g = glyph(px, py, pad + inset, pad + inset, box - inset * 2, box - inset * 2);
    return [...mix(bg, [255, 255, 255], g), 1];
  });
}

function promoTile(width, height) {
  const markH = height * 0.42;
  const markW = markH * 1.25;
  const mx = (width - markW) / 2;
  const my = (height - markH) / 2;
  return render(width, height, (px, py) => {
    const bg = mix(TOP, BOTTOM, (px / width) * 0.4 + (py / height) * 0.6);
    const g = glyph(px, py, mx, my, markW, markH);
    return [...mix(bg, [255, 255, 255], g), 1];
  });
}

function save(rel, width, height, data) {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, png(width, height, data));
  console.log(`wrote ${rel}`);
}

for (const size of [16, 32, 48, 128]) save(`icons/icon-${size}.png`, size, size, icon(size));
save('store/promo-small-440x280.png', 440, 280, promoTile(440, 280));
