// Game state and every action that changes it. Each action returns a list of
// changes (field, index, previous value, next value) so undo can reverse it exactly.

export type Field = 'values' | 'notes' | 'cellColor' | 'noteColor';
export interface Change { f: Field; i: number; p: number; n: number }
export type Action = Change[];

export interface Game {
  id: string;
  name: string;
  givens: number[];     // 81, 0 = empty
  values: number[];     // 81, includes givens
  notes: number[];      // 81, bitmask: bit (d-1) set = candidate d noted
  cellColor: number[];  // 81, 0 = none, 1-6
  noteColor: number[];  // 729, index cell*9 + (d-1), 0 = none, 1-6
  history: Action[];
  elapsed: number;      // seconds
  solved: boolean;
  used?: string[];      // techniques the solver needed (generated puzzles)
  level?: string;       // difficulty level id (generated puzzles), for personal bests
  recorded?: boolean;   // this solve is already counted in personal bests
  mistakes?: number;    // wrong digits entered (notes don't count); undo doesn't lower it
}

export const row = (i: number) => Math.floor(i / 9);
export const col = (i: number) => i % 9;
export const box = (i: number) => Math.floor(row(i) / 3) * 3 + Math.floor(col(i) / 3);

export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) => {
  const out: number[] = [];
  for (let j = 0; j < 81; j++) {
    if (j !== i && (row(j) === row(i) || col(j) === col(i) || box(j) === box(i))) out.push(j);
  }
  return out;
});

export const bit = (d: number) => 1 << (d - 1);
export const hasNote = (g: Game, i: number, d: number) => (g.notes[i] & bit(d)) !== 0;
const nc = (i: number, d: number) => i * 9 + d - 1;

export function newGame(id: string, name: string, puzzle: string): Game {
  const givens = [...puzzle].map((c) => (c >= '1' && c <= '9' ? +c : 0));
  return {
    id, name, givens,
    values: givens.slice(),
    notes: Array(81).fill(0),
    cellColor: Array(81).fill(0),
    noteColor: Array(729).fill(0),
    history: [], elapsed: 0, solved: false,
  };
}

function commit(g: Game, changes: Action): boolean {
  const real = changes.filter((c) => c.p !== c.n);
  if (!real.length) return false;
  for (const c of real) g[c.f][c.i] = c.n;
  g.history.push(real);
  g.solved = isSolved(g);
  return true;
}

export function undo(g: Game): boolean {
  const a = g.history.pop();
  if (!a) return false;
  for (let k = a.length - 1; k >= 0; k--) g[a[k].f][a[k].i] = a[k].p;
  g.solved = isSolved(g);
  return true;
}

const editable = (g: Game, i: number) => g.givens[i] === 0 && !g.solved;

/** Place digit d. Removes d (and its note color) from the notes of every peer. */
export function placeDigit(g: Game, i: number, d: number): boolean {
  if (!editable(g, i) || g.values[i] === d) return false;
  const ch: Action = [{ f: 'values', i, p: g.values[i], n: d }];
  for (const p of PEERS[i]) {
    if (hasNote(g, p, d)) {
      ch.push({ f: 'notes', i: p, p: g.notes[p], n: g.notes[p] & ~bit(d) });
      ch.push({ f: 'noteColor', i: nc(p, d), p: g.noteColor[nc(p, d)], n: 0 });
    }
  }
  return commit(g, ch);
}

/** Toggle candidate d. Removing a candidate also removes its color. */
export function toggleNote(g: Game, i: number, d: number): boolean {
  if (!editable(g, i) || g.values[i]) return false;
  const on = hasNote(g, i, d);
  const ch: Action = [{ f: 'notes', i, p: g.notes[i], n: g.notes[i] ^ bit(d) }];
  if (on) ch.push({ f: 'noteColor', i: nc(i, d), p: g.noteColor[nc(i, d)], n: 0 });
  return commit(g, ch);
}

/** Erase removes the digit; on an empty cell it clears the notes. Cell color stays. */
export function erase(g: Game, i: number): boolean {
  if (!editable(g, i)) return false;
  if (g.values[i]) return commit(g, [{ f: 'values', i, p: g.values[i], n: 0 }]);
  const ch: Action = [{ f: 'notes', i, p: g.notes[i], n: 0 }];
  for (let d = 1; d <= 9; d++) ch.push({ f: 'noteColor', i: nc(i, d), p: g.noteColor[nc(i, d)], n: 0 });
  return commit(g, ch);
}

/** Color the cell background. Same color again, or color 0, clears it. */
export function setCellColor(g: Game, i: number, c: number): boolean {
  if (g.solved) return false;
  const n = g.cellColor[i] === c ? 0 : c;
  return commit(g, [{ f: 'cellColor', i, p: g.cellColor[i], n }]);
}

/** Color one pencil mark. Only works if the candidate is noted. Same color again clears it. */
export function setNoteColor(g: Game, i: number, d: number, c: number): boolean {
  if (g.solved || g.values[i] || !hasNote(g, i, d)) return false;
  const k = nc(i, d);
  const n = g.noteColor[k] === c ? 0 : c;
  return commit(g, [{ f: 'noteColor', i: k, p: g.noteColor[k], n }]);
}

export const noteColorOf = (g: Game, i: number, d: number) => g.noteColor[nc(i, d)];

export function conflicts(values: number[]): Set<number> {
  const bad = new Set<number>();
  for (let i = 0; i < 81; i++) {
    if (!values[i]) continue;
    for (const p of PEERS[i]) if (values[p] === values[i]) { bad.add(i); break; }
  }
  return bad;
}

export function isSolved(g: Game): boolean {
  return g.values.every((v) => v > 0) && conflicts(g.values).size === 0;
}

export const cellName = (i: number) => `r${row(i) + 1}c${col(i) + 1}`;

/** Remove every cell color and note color in one step (one Undo brings them all back). */
export function clearAllColors(g: Game): boolean {
  const ch: Action = [];
  g.cellColor.forEach((c, i) => { if (c) ch.push({ f: 'cellColor', i, p: c, n: 0 }); });
  g.noteColor.forEach((c, i) => { if (c) ch.push({ f: 'noteColor', i, p: c, n: 0 }); });
  return commit(g, ch);
}

/** Fill every empty cell from the solution in one step (one Undo takes it back). */
export function fillFrom(g: Game, solution: number[]): boolean {
  const ch: Action = [];
  g.values.forEach((v, i) => { if (!v && editable(g, i)) ch.push({ f: 'values', i, p: 0, n: solution[i] }); });
  return commit(g, ch);
}
