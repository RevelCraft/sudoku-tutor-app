import { PEERS, row, col, box, cellName } from '../core/board';
import type { Board, CellDigit } from './types';
export { PEERS, row, col, box, cellName };

export const bit = (d: number) => 1 << (d - 1);
export const has = (m: number, d: number) => (m & bit(d)) !== 0;
export const digitsOf = (m: number) => { const o: number[] = []; for (let d = 1; d <= 9; d++) if (has(m, d)) o.push(d); return o; };
export const count = (m: number) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
export const maskOf = (ds: number[]) => ds.reduce((m, d) => m | bit(d), 0);

export type UnitType = 'row' | 'column' | 'box';
export interface Unit { type: UnitType; index: number; cells: number[] }
export const ROWS: Unit[] = Array.from({ length: 9 }, (_, r) => ({ type: 'row', index: r, cells: Array.from({ length: 9 }, (_, c) => r * 9 + c) }));
export const COLS: Unit[] = Array.from({ length: 9 }, (_, c) => ({ type: 'column', index: c, cells: Array.from({ length: 9 }, (_, r) => r * 9 + c) }));
export const BOXES: Unit[] = Array.from({ length: 9 }, (_, b) => ({
  type: 'box', index: b,
  cells: Array.from({ length: 9 }, (_, k) => (Math.floor(b / 3) * 3 + Math.floor(k / 3)) * 9 + (b % 3) * 3 + (k % 3)),
}));
export const UNITS = [...ROWS, ...COLS, ...BOXES];
export const unitName = (u: Unit) => `${u.type} ${u.index + 1}`;
export const unitsOf = (i: number) => [ROWS[row(i)], COLS[col(i)], BOXES[box(i)]];

export const sees = (a: number, b: number) => a !== b && (row(a) === row(b) || col(a) === col(b) || box(a) === box(b));
/** Units that contain every given cell. */
export const sharedUnits = (cells: number[]) => UNITS.filter((u) => cells.every((c) => u.cells.includes(c)));

export const where = (b: Board, cells: number[], d: number) => cells.filter((c) => has(b.cands[c], d));

/** "r1c2", "r1c2 and r3c4", "r1c2, r3c4 and r5c6" */
export function list(items: (number | string)[]): string {
  const s = items.map((x) => (typeof x === 'number' ? cellName(x) : x));
  return s.length <= 1 ? s.join('') : `${s.slice(0, -1).join(', ')} and ${s[s.length - 1]}`;
}
export const digitList = (ds: number[]) => list(ds.map(String));
export const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

export function combos<T>(arr: T[], k: number): T[][] {
  const out: T[][] = [];
  const rec = (start: number, acc: T[]) => {
    if (acc.length === k) { out.push(acc.slice()); return; }
    for (let i = start; i < arr.length; i++) { acc.push(arr[i]); rec(i + 1, acc); acc.pop(); }
  };
  rec(0, []);
  return out;
}

export function elimText(elims: CellDigit[]): string {
  const byDigit = new Map<number, number[]>();
  for (const e of elims) byDigit.set(e.digit, [...(byDigit.get(e.digit) ?? []), e.cell]);
  return [...byDigit].map(([d, cs]) => `${d} from ${list(cs)}`).join('; ');
}

export function dedupe<T extends { cells: number[]; digits: number[]; technique: string }>(xs: T[]): T[] {
  const seen = new Set<string>();
  return xs.filter((x) => {
    const k = `${x.technique}|${[...x.cells].sort((a, b) => a - b)}|${x.digits}`;
    if (seen.has(k)) return false; seen.add(k); return true;
  });
}

/** Cells that see every one of `cells` (excluding them) and still hold digit d. */
export function seenByAll(b: Board, cells: number[], d: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 81; i++) if (!cells.includes(i) && has(b.cands[i], d) && cells.every((c) => sees(i, c))) out.push(i);
  return out;
}
