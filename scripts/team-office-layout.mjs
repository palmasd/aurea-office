// Generates the AURÈA Team Office layout (webview-ui/public/assets/default-layout-1.json).
// Run: node scripts/team-office-layout.mjs
//
// Zones: a big work area (6 desks + a shared table = 10 workstations), a meeting room and a
// lounge, with decoration and two office pets. Placement follows the rules of the bundled
// layout: wall items sit with their bottom row on a wall tile, PCs stand on desks facing
// their chair, chairs are pathable only for their own agent.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const COLS = 32;
const ROWS = 23; // no bottom wall: like the bundled office, the floor's last row is the edge
const VOID = 255;
const WALL = 0;
const WOOD = 7; // warm plank pattern
const PLAIN = 1; // smooth floor
const CHECKER = 9;

// AURÈA palette (Colorize HSBC, like the bundled layout)
const COLOR = {
  wall: { h: 20, s: 25, b: -78, c: -40 }, // espresso
  wood: { h: 26, s: 52, b: -38, c: -85 }, // warm wood
  meeting: { h: 24, s: 38, b: 18, c: -70 }, // peach cream
  lounge: { h: 18, s: 30, b: -5, c: -75 }, // soft terracotta
  kitchen: { h: 30, s: 10, b: -10, c: -10 },
};
const CARPET = {
  copper: { color: { h: 22, s: 65, b: -30, c: 0, colorize: true }, accentColor: { h: 35, s: 70, b: 10, c: 0, colorize: true } },
  rose: { color: { h: 350, s: 45, b: -25, c: 0, colorize: true }, accentColor: { h: 30, s: 55, b: 15, c: 0, colorize: true } },
};

const tiles = new Array(COLS * ROWS).fill(VOID);
const tileColors = new Array(COLS * ROWS).fill(null);
const carpetTiles = new Array(COLS * ROWS).fill(null);
const furniture = [];
let uid = 0;

const idx = (c, r) => r * COLS + c;
function fill(c0, r0, c1, r1, type, color) {
  for (let r = r0; r <= r1; r++)
    for (let c = c0; c <= c1; c++) {
      tiles[idx(c, r)] = type;
      tileColors[idx(c, r)] = color ?? null;
    }
}
function wall(c0, r0, c1, r1) {
  fill(c0, r0, c1, r1, WALL, COLOR.wall);
}
function door(c0, r0, c1, r1, type, color) {
  fill(c0, r0, c1, r1, type, color);
}
function carpet(c0, r0, c1, r1, style, variant = 0) {
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) carpetTiles[idx(c, r)] = { variant, ...style };
}
function put(type, col, row, color) {
  furniture.push({ uid: `aurea-${(++uid).toString().padStart(3, '0')}`, type, col, row, ...(color ? { color } : {}) });
}

// ── Shell ───────────────────────────────────────────────────────────────────
// Row 0 stays VOID so wall decorations (2 tall) can hang on the top wall (row 1).
fill(1, 2, 20, 22, WOOD, COLOR.wood); // work area
fill(22, 2, 30, 10, PLAIN, COLOR.meeting); // meeting room
fill(22, 12, 30, 18, PLAIN, COLOR.lounge); // lounge
fill(22, 19, 30, 22, CHECKER, COLOR.kitchen); // coffee corner
wall(0, 1, 31, 1); // top
wall(0, 1, 0, 22); // left
wall(31, 1, 31, 22); // right
wall(21, 1, 21, 22); // work area | rooms
wall(21, 11, 31, 11); // meeting | lounge
door(21, 6, 21, 7, PLAIN, COLOR.meeting); // work → meeting
door(21, 15, 21, 16, PLAIN, COLOR.lounge); // work → lounge
door(25, 11, 26, 11, PLAIN, COLOR.lounge); // meeting → lounge

// ── Work area: 2 rows of 3 desks (PC facing the chair below) ────────────────
for (const row of [4, 10]) {
  for (const col of [3, 9, 15]) {
    put('DESK_FRONT', col, row);
    put('PC_FRONT_OFF', col + 1, row);
    put('CUSHIONED_BENCH', col + 1, row + 2);
    if (col !== 9) put('COFFEE', col + 2, row + 1);
  }
}
// Shared table with 4 side PCs (same pattern as the bundled office)
put('TABLE_FRONT', 9, 16);
put('PC_SIDE', 9, 16);
put('PC_SIDE', 9, 18);
put('PC_SIDE:left', 11, 16);
put('PC_SIDE:left', 11, 18);
put('WOODEN_CHAIR_SIDE', 8, 16);
put('WOODEN_CHAIR_SIDE', 8, 18);
put('WOODEN_CHAIR_SIDE:left', 12, 16);
put('WOODEN_CHAIR_SIDE:left', 12, 18);
carpet(7, 15, 13, 20, CARPET.copper);

// Work area walls & corners
put('DOUBLE_BOOKSHELF', 2, 0);
put('HANGING_PLANT', 5, 0);
put('CLOCK', 8, 0);
put('LARGE_PAINTING', 10, 0);
put('HANGING_PLANT', 13, 0);
put('SMALL_PAINTING', 15, 0);
put('DOUBLE_BOOKSHELF', 17, 0);
put('LARGE_PLANT', 1, 2);
put('PLANT', 20, 2);
put('PLANT_2', 1, 15);
put('CACTUS', 20, 9);
put('SMALL_TABLE_SIDE', 1, 19);
put('COFFEE', 1, 20);
put('PLANT', 4, 21);
put('BIN', 13, 21);
put('LARGE_PLANT', 18, 20);
put('PLANT_2', 15, 18);

// ── Meeting room ────────────────────────────────────────────────────────────
put('WHITEBOARD', 25, 0);
put('SMALL_PAINTING_2', 23, 0);
put('SMALL_PAINTING', 28, 0);
put('TABLE_FRONT', 25, 4);
put('WOODEN_CHAIR_SIDE', 24, 4);
put('WOODEN_CHAIR_SIDE', 24, 6);
put('WOODEN_CHAIR_SIDE:left', 28, 4);
put('WOODEN_CHAIR_SIDE:left', 28, 6);
put('COFFEE', 26, 5);
put('PLANT', 22, 2);
put('PLANT_2', 30, 2);
put('CACTUS', 30, 9);
carpet(23, 3, 29, 9, CARPET.rose);

// ── Lounge ──────────────────────────────────────────────────────────────────
put('LARGE_PAINTING', 27, 10);
put('HANGING_PLANT', 23, 10);
put('SOFA_FRONT', 25, 13);
put('SOFA_SIDE', 24, 14);
put('COFFEE_TABLE', 25, 14);
put('SOFA_SIDE:left', 27, 14);
put('SOFA_BACK', 25, 16);
put('COFFEE', 26, 14);
put('LARGE_PLANT', 29, 12);
put('PLANT', 22, 12);
carpet(23, 13, 28, 17, CARPET.copper, 1);

// Coffee corner
put('SMALL_TABLE_FRONT', 28, 20);
put('COFFEE', 28, 20);
put('COFFEE', 29, 21);
put('WOODEN_BENCH', 27, 21);
put('WOODEN_BENCH', 30, 21);
put('PLANT_2', 22, 21);
put('BIN', 24, 22);

const layout = {
  version: 1,
  cols: COLS,
  rows: ROWS,
  layoutRevision: 2,
  tiles,
  tileColors,
  carpetTiles,
  furniture,
  // Office pets (index into assets/pets, sorted by folder: 0 = claudio, 1 = gitcat)
  pets: [
    { id: 'pet-giorgio', petType: 0, name: 'Giorgio' }, // the dog
    { id: 'pet-kimchi', petType: 1, name: 'Kimchi' },
    { id: 'pet-gitcat', petType: 1 },
  ],
};

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'webview-ui', 'public', 'assets', 'default-layout-1.json');
writeFileSync(out, `${JSON.stringify(layout)}\n`);
console.log(`Wrote ${out}: ${COLS.toString()}x${ROWS.toString()}, ${furniture.length.toString()} items, ${layout.pets.length.toString()} pets`);
