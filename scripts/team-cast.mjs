// Generates the AURÈA team's characters (webview-ui/public/assets/team-cast.json):
// profiles for David, Lucas and Bardya (palette indexes 0, 1, 2 — the order of office_members.palette)
// plus two custom hair pieces drawn from the bundled art:
//   - curly: the "mop" hair, puffed out with a bumpy outline and a curl texture (David)
//   - quiff: the "slicked back" hair with a raised pompadour at the front (Bardya)
// and pixel edits on the "flat" body for broader shoulders and arms (Lucas).
// Run: node scripts/team-cast.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ART = join(ROOT, 'webview-ui', 'src', 'characters', 'art');
const W = 16; // frame width
const H = 32; // frame height
const FRAMES = 8;
const ROWS = 3; // 0 = down, 1 = up, 2 = right

const read = (p) => PNG.sync.read(readFileSync(join(ART, p)));

// ── Pixel helpers on a 128x96 sheet ─────────────────────────────────────────
const at = (png, cell, x, y) => {
  const cx = (cell % FRAMES) * W + x;
  const cy = Math.floor(cell / FRAMES) * H + y;
  return (cy * png.width + cx) * 4;
};
const alpha = (png, cell, x, y) =>
  x < 0 || y < 0 || x >= W || y >= H ? 0 : png.data[at(png, cell, x, y) + 3];
const setGray = (png, cell, x, y, v) => {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  png.data.set([v, v, v, 255], at(png, cell, x, y));
};
const clearPx = (png, cell, x, y) => png.data.fill(0, at(png, cell, x, y), at(png, cell, x, y) + 4);
const maskOf = (png, cell) => {
  const m = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) m.push(alpha(png, cell, x, y) > 1);
  return m;
};
const inM = (m, x, y) => x >= 0 && y >= 0 && x < W && y < H && m[y * W + x];

// Hair greys used by the bundled art (tinted later by the profile's hair colour)
const OUTLINE = 61;
const DARK = 98;
const MID = 125;
const LIGHT = 151;

function shade(png, cell, mask, texture) {
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (!inM(mask, x, y)) {
        clearPx(png, cell, x, y);
        continue;
      }
      const edge = !inM(mask, x - 1, y) || !inM(mask, x + 1, y) || !inM(mask, x, y - 1) || !inM(mask, x, y + 1);
      setGray(png, cell, x, y, edge ? OUTLINE : texture(x, y));
    }
}

// ── Curly hair (David) ──────────────────────────────────────────────────────
function curly() {
  const png = read('hair/mop.png');
  for (let cell = 0; cell < FRAMES * ROWS; cell++) {
    const m = maskOf(png, cell);
    if (!m.some(Boolean)) continue;
    let top = H;
    let bottom = 0;
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++)
        if (m[y * W + x]) {
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
    const out = [...m];
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (m[y * W + x]) continue;
        const above = inM(m, x, y + 1) && y < top + 1; // a row of bumps on top
        const side = (inM(m, x + 1, y) || inM(m, x - 1, y)) && y <= top + 6; // puff out at the temples
        if ((above && x % 2 === 0) || (side && y % 2 === top % 2)) out[y * W + x] = true;
        if (y === top - 1 && inM(m, x, top) && x % 2 === 1) out[y * W + x] = true;
      }
    // Tight curls: rings of dark/light pixels
    shade(png, cell, out, (x, y) => {
      const k = (x + (y % 2) * 2) % 4;
      return y % 2 === 0 ? (k === 0 ? DARK : k === 2 ? LIGHT : MID) : k === 1 ? DARK : MID;
    });
  }
  return png;
}

// ── Quiff (Bardya) ──────────────────────────────────────────────────────────
function quiff() {
  const png = read('hair/slicked_back.png');
  for (let cell = 0; cell < FRAMES * ROWS; cell++) {
    const m = maskOf(png, cell);
    if (!m.some(Boolean)) continue;
    const row = Math.floor(cell / FRAMES);
    let top = H;
    for (let i = 0; i < m.length; i++) if (m[i]) top = Math.min(top, Math.floor(i / W));
    const xs = [];
    for (let x = 0; x < W; x++) if (inM(m, x, top) || inM(m, x, top + 1)) xs.push(x);
    const left = Math.min(...xs);
    const right = Math.max(...xs);
    const out = [...m];
    const add = (x0, x1, y) => {
      for (let x = x0; x <= x1; x++) if (x >= 0 && x < W && y >= 0) out[y * W + x] = true;
    };
    if (row === 0) {
      // Facing us: a tall front wave, higher on one side
      add(left, right, top - 1);
      add(left + 1, right - 1, top - 2);
      add(left + 3, right - 1, top - 3);
    } else if (row === 1) {
      // From behind: just extra volume
      add(left + 1, right - 1, top - 1);
    } else {
      // Facing right: the pompadour rises at the front and overhangs the forehead
      add(left + 2, right + 1, top - 1);
      add(left + 4, right + 1, top - 2);
      add(right - 2, right + 1, top - 3);
      add(right + 1, right + 1, top);
    }
    shade(png, cell, out, (x, y) => (y < top + 1 && (x + y) % 3 === 0 ? LIGHT : (x + y) % 5 === 0 ? DARK : MID));
  }
  return png;
}

// ── Broad shoulders and arms (Lucas) ────────────────────────────────────────
// Body art is in skin colours (swapped by the skin palette), so edits reuse its exact colours.
function muscleEdits() {
  const body = read('body/flat.png');
  const OUT = '#403632'; // body outline
  const SKIN = '#e9a384'; // mid skin
  const HI = '#ffc694'; // highlight
  const cells = {};
  for (let cell = 0; cell < FRAMES * ROWS; cell++) {
    const m = maskOf(body, cell);
    // The torso starts below the head: the first row after the head's bottom outline where the
    // silhouette widens again. Find the narrowest row between head and torso (the neck).
    const widths = [];
    for (let y = 0; y < H; y++) {
      let n = 0;
      for (let x = 0; x < W; x++) if (m[y * W + x]) n++;
      widths.push(n);
    }
    let top = widths.findIndex((n) => n > 0);
    if (top < 0) continue;
    let neck = -1;
    for (let y = top + 8; y < H - 4; y++)
      if (widths[y] > 0 && widths[y] < widths[y + 1] && widths[y] <= widths[y - 1]) {
        neck = y;
        break;
      }
    if (neck < 0) continue;
    const px = {};
    const set = (x, y, c) => {
      if (x >= 0 && x < W) px[y * W + x] = c;
    };
    for (let y = neck + 1; y <= neck + 4; y++) {
      let x0 = -1;
      let x1 = -1;
      for (let x = 0; x < W; x++)
        if (m[y * W + x]) {
          if (x0 < 0) x0 = x;
          x1 = x;
        }
      if (x0 < 0) continue;
      const grow = y <= neck + 3 ? 1 : 0; // shoulders + biceps one pixel wider each side
      if (!grow) continue;
      set(x0 - 1, y, OUT);
      set(x0, y, y === neck + 2 ? HI : SKIN);
      set(x1 + 1, y, OUT);
      set(x1, y, y === neck + 2 ? HI : SKIN);
    }
    if (Object.keys(px).length) cells[cell] = px;
  }
  return { cells };
}

const b64 = (png) => PNG.sync.write(png).toString('base64');
const black = { h: 0, s: 0, b: 0, c: 0, palette: 'Black' };

const items = [
  { id: 'custom_curly', piece: 'hair', label: 'Curly', base: 'mop', png: b64(curly()) },
  { id: 'custom_quiff', piece: 'hair', label: 'Quiff', base: 'slicked_back', png: b64(quiff()) },
];

const profiles = [
  {
    id: 'aurea-david',
    name: 'David',
    v: 35,
    body: 'flat',
    eyeShape: 'plain',
    under: 'basic',
    hair: 'custom_curly',
    top: 'tshirt',
    pants: 'jeans',
    shoes: 'sneakers',
    colors: {
      skin: { h: 0, s: 0, b: 0, c: 0, palette: 'Tan' },
      hair: { h: 20, s: 35, b: -72, c: -40, colorize: true },
      top: { h: 22, s: 60, b: -10, c: 0, colorize: true }, // copper, AURÈA
      pants: { h: 215, s: 45, b: -35, c: -5, colorize: true },
      shoes: { h: 0, s: 0, b: 0, c: 0, palette: 'White' },
    },
  },
  {
    id: 'aurea-lucas',
    name: 'Lucas',
    v: 35,
    body: 'flat',
    eyeShape: 'stern',
    under: 'basic',
    beard: 'stubble',
    top: 'tank_top',
    pants: 'jeans',
    shoes: 'sneakers',
    watch: 'watch',
    colors: {
      skin: { h: 0, s: 0, b: 0, c: 0, palette: 'Light' },
      beard: { h: 25, s: 30, b: -55, c: -30, colorize: true },
      top: black,
      pants: { h: 210, s: 30, b: -50, c: -10, colorize: true },
      shoes: { h: 0, s: 0, b: 0, c: 0, palette: 'Black' },
      watch: { h: 0, s: 0, b: 0, c: 0, palette: 'Silver' },
    },
    edits: { 'body:flat': muscleEdits() },
  },
  {
    id: 'aurea-bardya',
    name: 'Bardya',
    v: 35,
    body: 'flat',
    eyeShape: 'plain',
    under: 'basic',
    hair: 'custom_quiff',
    beard: 'moustache',
    top: 'long_sleeved_shirt',
    pants: 'jeans',
    shoes: 'boots',
    colors: {
      hair: { h: 22, s: 40, b: -60, c: -30, colorize: true },
      beard: { h: 22, s: 40, b: -60, c: -30, colorize: true },
      top: { h: 150, s: 30, b: -30, c: 0, colorize: true },
      pants: { h: 0, s: 0, b: 0, c: 0, palette: 'Black' },
      shoes: { h: 25, s: 45, b: -45, c: 0, colorize: true },
    },
  },
];

const out = join(ROOT, 'webview-ui', 'public', 'assets', 'team-cast.json');
writeFileSync(out, `${JSON.stringify({ profiles, items })}\n`);
console.log(`Wrote ${out}: ${profiles.length.toString()} profiles, ${items.length.toString()} items`);
