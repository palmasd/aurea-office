// Draws the seasonal (Christmas) furniture for the Team Office as pixel art and writes each item
// as a furniture folder (PNG + manifest) under webview-ui/public/assets/furniture/.
// Run: node scripts/team-xmas-art.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'webview-ui', 'public', 'assets', 'furniture');

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const C = {
  needleDark: '#1f4d2b',
  needle: '#2f7a3c',
  needleLight: '#4fa553',
  outline: '#143520',
  trunk: '#6b3f22',
  trunkDark: '#4a2914',
  pot: '#b5562e',
  potDark: '#7d3519',
  potLight: '#d97a45',
  star: '#ffd23f',
  starDark: '#c99a12',
  red: '#d6303b',
  redDark: '#8f1c25',
  gold: '#f2c14e',
  blue: '#3f7fd9',
  teal: '#2fa59a',
  tealDark: '#1d6d66',
  white: '#f4efe6',
  wire: '#2a3a2a',
  bulbY: '#ffe066',
  bulbG: '#6fdc6f',
  boxOutline: '#3a1f1a',
};

function sprite(w, h) {
  const px = Array.from({ length: h }, () => new Array(w).fill(null));
  return {
    w,
    h,
    px,
    set(x, y, c) {
      if (x >= 0 && y >= 0 && x < w && y < h) px[y][x] = c;
    },
    get(x, y) {
      return x >= 0 && y >= 0 && x < w && y < h ? px[y][x] : null;
    },
    rect(x0, y0, x1, y1, c) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.set(x, y, c);
    },
    outline(c, only) {
      const add = [];
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (px[y][x]) continue;
          const n = [this.get(x - 1, y), this.get(x + 1, y), this.get(x, y - 1), this.get(x, y + 1)];
          if (n.some((v) => v && (!only || only.includes(v)))) add.push([x, y]);
        }
      for (const [x, y] of add) px[y][x] = c;
    },
    png() {
      const png = new PNG({ width: w, height: h });
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const c = px[y][x];
          if (c) png.data.set([...hex(c), 255], i);
          else png.data.set([0, 0, 0, 0], i);
        }
      return PNG.sync.write(png);
    },
  };
}

function save(id, name, manifest, s) {
  const dir = join(OUT, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${id}.png`), s.png());
  writeFileSync(
    join(dir, 'manifest.json'),
    `${JSON.stringify({ id, name, type: 'asset', width: s.w, height: s.h, ...manifest }, null, 2)}\n`,
  );
}

// ── Christmas tree: 2x3 tiles (32x48), the top two rows are background ──────
function tree() {
  const s = sprite(32, 48);
  const cx = 15.5;
  // Three tiers of needles
  const tiers = [
    [6, 15, 2, 7],
    [12, 24, 4, 10],
    [19, 36, 5, 13],
  ];
  for (const [y0, y1, wTop, wBot] of tiers)
    for (let y = y0; y <= y1; y++) {
      const half = wTop + ((wBot - wTop) * (y - y0)) / (y1 - y0);
      for (let x = Math.ceil(cx - half); x <= Math.floor(cx + half); x++) {
        const edge = x - (cx - half) < 1.5 || cx + half - x < 1.5;
        const shade = (x + y) % 5 === 0 ? C.needleLight : (x * 3 + y) % 7 === 0 ? C.needleDark : C.needle;
        s.set(x, y, y === y1 || edge ? C.needleDark : shade);
      }
    }
  // Trunk + pot
  s.rect(14, 37, 17, 39, C.trunk);
  s.rect(14, 37, 14, 39, C.trunkDark);
  s.rect(10, 40, 21, 46, C.pot);
  s.rect(10, 40, 21, 41, C.potLight);
  s.rect(11, 46, 20, 46, C.potDark);
  s.outline(C.outline);
  // Ornaments and lights (after the outline so they sit on the needles)
  const balls = [
    [14, 10, C.red],
    [17, 13, C.gold],
    [12, 17, C.blue],
    [19, 20, C.red],
    [15, 22, C.gold],
    [10, 26, C.red],
    [21, 28, C.blue],
    [16, 30, C.red],
    [12, 33, C.gold],
    [19, 34, C.teal],
  ];
  for (const [x, y, c] of balls) {
    s.set(x, y, c);
    s.set(x + 1, y, c);
    s.set(x, y + 1, c === C.gold ? C.starDark : C.redDark);
    s.set(x + 1, y + 1, c);
  }
  for (const [x, y] of [
    [16, 8],
    [13, 14],
    [18, 17],
    [11, 23],
    [20, 25],
    [14, 27],
    [9, 31],
    [22, 32],
    [17, 35],
  ])
    s.set(x, y, (x + y) % 2 ? C.bulbY : C.white);
  // Star
  for (const [x, y] of [
    [15, 1],
    [16, 1],
    [14, 2],
    [15, 2],
    [16, 2],
    [17, 2],
    [13, 3],
    [14, 3],
    [15, 3],
    [16, 3],
    [17, 3],
    [18, 3],
    [14, 4],
    [15, 4],
    [16, 4],
    [17, 4],
    [14, 5],
    [17, 5],
  ])
    s.set(x, y, C.star);
  s.set(15, 3, C.white);
  s.set(15, 5, C.starDark);
  s.set(16, 5, C.starDark);
  return s;
}

// ── Gifts: 1x1 (16x16) ──────────────────────────────────────────────────────
function gifts() {
  const s = sprite(16, 16);
  s.rect(1, 6, 8, 14, C.red);
  s.rect(1, 6, 8, 7, '#e85660');
  s.rect(4, 6, 5, 14, C.gold);
  s.rect(1, 10, 8, 10, C.gold);
  s.rect(9, 9, 14, 14, C.teal);
  s.rect(9, 9, 14, 9, '#45c1b4');
  s.rect(11, 9, 12, 14, C.white);
  s.outline(C.boxOutline);
  // Bows
  for (const [x, y] of [
    [3, 4],
    [4, 5],
    [5, 5],
    [6, 4],
  ])
    s.set(x, y, C.gold);
  for (const [x, y] of [
    [10, 7],
    [11, 8],
    [12, 8],
    [13, 7],
  ])
    s.set(x, y, C.white);
  return s;
}

// ── String lights for walls: 2x2 (32x32), hung on the lower half ────────────
function lights() {
  const s = sprite(32, 32);
  const colors = [C.red, C.bulbY, C.blue, C.bulbG];
  let k = 0;
  for (let x = 0; x < 32; x++) {
    const y = 18 + Math.round(3 * Math.sin((Math.PI * (x % 16)) / 16));
    s.set(x, y, C.wire);
    if (x % 4 === 2) {
      const c = colors[k++ % colors.length];
      s.set(x, y + 1, C.wire);
      s.set(x, y + 2, c);
      s.set(x, y + 3, c);
      s.set(x - 1, y + 3, c);
      s.set(x + 1, y + 3, c);
      s.set(x, y + 4, c);
    }
  }
  return s;
}

// ── Wreath for walls: 1x2 (16x32) ───────────────────────────────────────────
function wreath() {
  const s = sprite(16, 32);
  const cx = 7.5;
  const cy = 21.5;
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= 6.2 && d >= 3) s.set(x, y, (x + y) % 3 === 0 ? C.needleLight : (x * y) % 5 === 0 ? C.needleDark : C.needle);
    }
  s.outline(C.outline);
  for (const [x, y] of [
    [3, 19],
    [11, 18],
    [5, 25],
    [12, 24],
    [8, 16],
  ])
    s.set(x, y, C.red);
  // Bow
  for (const [x, y] of [
    [5, 27],
    [6, 26],
    [6, 27],
    [9, 26],
    [9, 27],
    [10, 27],
    [7, 27],
    [8, 27],
    [7, 28],
    [8, 28],
    [6, 29],
    [9, 29],
  ])
    s.set(x, y, C.red);
  return s;
}

const floorItem = { canPlaceOnWalls: false, canPlaceOnSurfaces: false };
save('XMAS_TREE', 'Christmas Tree', { category: 'decor', ...floorItem, backgroundTiles: 2, footprintW: 2, footprintH: 3 }, tree());
save('XMAS_GIFTS', 'Gifts', { category: 'decor', ...floorItem, backgroundTiles: 0, footprintW: 1, footprintH: 1 }, gifts());
save('XMAS_LIGHTS', 'String Lights', { category: 'wall', canPlaceOnWalls: true, canPlaceOnSurfaces: false, backgroundTiles: 0, footprintW: 2, footprintH: 2 }, lights());
save('XMAS_WREATH', 'Wreath', { category: 'wall', canPlaceOnWalls: true, canPlaceOnSurfaces: false, backgroundTiles: 0, footprintW: 1, footprintH: 2 }, wreath());
console.log('Wrote XMAS_TREE, XMAS_GIFTS, XMAS_LIGHTS, XMAS_WREATH');
