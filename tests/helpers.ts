import type { Board } from '../src/solver/types';
import { ROWS, COLS, BOXES, bit, type Unit } from '../src/solver/util';
export const rc = (r: number, c: number) => (r - 1) * 9 + (c - 1);

/** Empty board where every cell has all 9 candidates. Build patterns by restricting it. */
export const open = (): Board => ({ values: Array(81).fill(0), cands: Array(81).fill(511) });
export const row = (r: number) => ROWS[r - 1];
export const col = (c: number) => COLS[c - 1];
export const box = (b: number) => BOXES[b - 1];
/** Digit d stays only in `keep` within unit u. */
export function only(b: Board, u: Unit, d: number, keep: number[]) {
  for (const c of u.cells) if (!keep.includes(c)) b.cands[c] &= ~bit(d);
}
export const set = (b: Board, cell: number, ds: number[]) => { b.cands[cell] = ds.reduce((m, d) => m | bit(d), 0); };
export const elimKeys = (es: { cell: number; digit: number }[]) => es.map((e) => `${e.cell}:${e.digit}`).sort();

export function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
