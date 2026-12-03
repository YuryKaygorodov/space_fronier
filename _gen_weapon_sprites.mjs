// Генератор плейсхолдер-спрайтлистов оружия для отладки рендера/анимации.
// Горизонтальный лист: N кадров в ряд, каждый кадр — носом(дулом) ВВЕРХ (y→0).
// Запуск: node _gen_weapon_sprites.mjs  (перезаписывает public/weapons/*.png)
import { createRequire } from 'module';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const req = createRequire(import.meta.url);
const WDIR = 'src/data/weapons';
const OUT = 'public/weapons';
mkdirSync(OUT, { recursive: true });

// --- минимальный PNG-энкодер (RGBA, color type 6) ---
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
function crc32(buf) { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}
function encodePNG(w, h, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const idat = deflateSync(raw);
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))]);
}

const FRAME_H = 64;
for (const f of readdirSync(WDIR)) {
  if (!f.endsWith('.json') || f.startsWith('_')) continue;
  const w = JSON.parse(readFileSync(WDIR + '/' + f, 'utf8'));
  const N = Math.max(1, w.frameCount || 1);
  const aspect = (w.bbox.w || 4) / (w.bbox.h || 6);
  const frameW = Math.max(8, Math.round(FRAME_H * aspect));
  const sheetW = frameW * N, sheetH = FRAME_H;
  const buf = Buffer.alloc(sheetW * sheetH * 4);
  const muz = (w.muzzlePoints && w.muzzlePoints[0]) || [0.5, 0.1];
  for (let fr = 0; fr < N; fr++) {
    for (let y = 0; y < sheetH; y++) {
      for (let x = 0; x < frameW; x++) {
        const fx = x / frameW, fy = y / sheetH;
        let r = 0, g = 0, b = 0, a = 0;
        const inBarrel = Math.abs(fx - 0.5) < 0.13;
        const inBody = fy > 0.16 && fy < 0.9 && Math.abs(fx - 0.5) < 0.3;
        if (inBarrel && fy > 0.08 && fy < 0.96) { const sh = 170 + 50 * (1 - Math.abs(fx - 0.5) / 0.13); r = sh; g = sh; b = sh + 8; a = 255; }
        else if (inBody) { r = 120; g = 126; b = 138; a = 255; }
        if (fy > 0.82 && Math.abs(fx - 0.5) < 0.42) { r = 64; g = 68; b = 78; a = 255; } // mount
        if (fr === 0 && fy < 0.12 && inBarrel) { r = 60; g = 60; b = 72; } // тёмное дуло (idle)
        if (fr > 0) {
          const d = Math.hypot(fx - muz[0], (fy - muz[1]) * (sheetH / frameW));
          const inten = fr / N;
          const fr2 = 0.2 + 0.06 * inten;
          if (d < fr2) { const t = 1 - d / fr2; r = Math.min(255, r + 255 * t); g = Math.min(255, g + (180 + 60 * inten) * t); b = Math.min(255, b + 40 * t); a = 255; }
        }
        const px = (y * sheetW + (fr * frameW + x)) * 4;
        buf[px] = r; buf[px + 1] = g; buf[px + 2] = b; buf[px + 3] = a;
      }
    }
  }
  const out = w.sprite ? w.sprite.replace(/^weapons\//, '') : (w.id + '.png');
  writeFileSync(OUT + '/' + out, encodePNG(sheetW, sheetH, buf));
  console.log('✓', out, sheetW + 'x' + sheetH, '(frames=' + N + ', frame=' + frameW + 'x' + sheetH + ')');
}
console.log('Готово. PNG в public/weapons/.');
