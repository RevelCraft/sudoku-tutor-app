import type { Board } from './types';
import { PEERS, bit } from './util';

/** Candidates allowed by the placed digits alone (no technique applied). */
export function basicCandidates(values: number[]): number[] {
  return values.map((v, i) => {
    if (v) return 0;
    let m = 511;
    for (const p of PEERS[i]) if (values[p]) m &= ~bit(values[p]);
    return m;
  });
}

export function fullBoard(values: number[]): Board {
  return { values: values.slice(), cands: basicCandidates(values) };
}

/**
 * Board built from the player's notes. An empty cell with no notes gets its basic
 * candidates, so one un-noted cell doesn't break every technique. Those cells are reported.
 */
export function boardFromNotes(values: number[], notes: number[]): { board: Board; filledIn: number[] } {
  const basic = basicCandidates(values);
  const filledIn: number[] = [];
  const cands = values.map((v, i) => {
    if (v) return 0;
    if (notes[i]) return notes[i];
    filledIn.push(i);
    return basic[i];
  });
  return { board: { values: values.slice(), cands }, filledIn };
}

export function cloneBoard(b: Board): Board {
  return { values: b.values.slice(), cands: b.cands.slice() };
}

/** Place a digit and remove it from every peer's candidates. */
export function place(b: Board, cell: number, d: number) {
  b.values[cell] = d;
  b.cands[cell] = 0;
  for (const p of PEERS[cell]) b.cands[p] &= ~bit(d);
}
