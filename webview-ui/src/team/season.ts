/**
 * Seasonal decoration for the Team Office: furniture added to the layout only on certain dates
 * (Madrid time). Art: scripts/team-xmas-art.mjs. Positions are free tiles of the AURÈA layout
 * (scripts/team-office-layout.mjs); wall items sit with their bottom row on a wall tile.
 */
interface SeasonItem {
  uid: string;
  type: string;
  col: number;
  row: number;
}

const XMAS: SeasonItem[] = [
  // Work area: a tree in the free top-right corner, gifts beside it, lights and a wreath on the top wall
  { uid: 'xmas-tree-work', type: 'XMAS_TREE', col: 18, row: 2 },
  { uid: 'xmas-gifts-work', type: 'XMAS_GIFTS', col: 18, row: 5 },
  { uid: 'xmas-lights-work-1', type: 'XMAS_LIGHTS', col: 6, row: 0 },
  { uid: 'xmas-lights-work-2', type: 'XMAS_LIGHTS', col: 19, row: 0 },
  { uid: 'xmas-wreath-work', type: 'XMAS_WREATH', col: 12, row: 0 },
  // Meeting room
  { uid: 'xmas-lights-meeting', type: 'XMAS_LIGHTS', col: 29, row: 0 },
  { uid: 'xmas-wreath-meeting', type: 'XMAS_WREATH', col: 24, row: 0 },
  // Lounge: the big tree with presents under it
  { uid: 'xmas-tree-lounge', type: 'XMAS_TREE', col: 29, row: 15 },
  { uid: 'xmas-gifts-lounge-1', type: 'XMAS_GIFTS', col: 28, row: 17 },
  { uid: 'xmas-gifts-lounge-2', type: 'XMAS_GIFTS', col: 30, row: 18 },
  { uid: 'xmas-lights-lounge', type: 'XMAS_LIGHTS', col: 29, row: 10 },
];

function madridMonthDay(now: Date): { month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', month: 'numeric', day: 'numeric' })
    .formatToParts(now)
    .reduce<Record<string, number>>((acc, p) => ({ ...acc, [p.type]: Number(p.value) }), {});
  return { month: parts.month, day: parts.day };
}

/** Christmas season: 28 Nov – 6 Jan. `?season=xmas` forces it, `?season=none` turns it off. */
export function seasonalFurniture(now = new Date()): SeasonItem[] {
  const forced = new URLSearchParams(window.location.search).get('season');
  if (forced === 'none') return [];
  const { month, day } = madridMonthDay(now);
  const xmas = (month === 11 && day >= 28) || month === 12 || (month === 1 && day <= 6);
  return xmas || forced === 'xmas' ? XMAS : [];
}
