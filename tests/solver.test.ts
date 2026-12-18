import { describe, it, expect } from 'vitest';
import { rng } from './helpers';
import { PUZZLES } from '../src/core/puzzles';
import { fullBoard } from '../src/solver/candidates';
import { solveLogically, findAll } from '../src/solver';
import { solveBacktrack, countSolutions } from '../src/solver/backtrack';
import { auditNotes, checkIdea, scan } from '../src/solver/assist';
import { basicCandidates } from '../src/solver/candidates';
import { bit } from '../src/solver/util';

const parse = (s: string) => [...s].map((c) => (c >= '1' && c <= '9' ? +c : 0));

function randomPuzzle(seed: number): number[] {
  const r = rng(seed);
  const grid = solveBacktrack(Array(81).fill(0), r)!;
  const order = [...Array(81).keys()].sort(() => r() - 0.5);
  for (const i of order) {
    const keep = grid[i]; grid[i] = 0;
    if (countSolutions(grid) !== 1) grid[i] = keep;
  }
  return grid;
}

function assertSound(givens: number[]) {
  const sol = solveBacktrack(givens)!;
  const res = solveLogically(fullBoard(givens));
  for (const s of res.steps) {
    for (const e of s.elims) expect(sol[e.cell], `${s.technique} removed the answer`).not.toBe(e.digit);
    for (const p of s.places) expect(p.digit, `${s.technique} placed a wrong digit`).toBe(sol[p.cell]);
  }
  return res;
}

describe('logical solver', () => {
  it('solves the easy puzzle with singles only', () => {
    const r = assertSound(parse(PUZZLES[0].grid));
    expect(r.solved).toBe(true);
    expect(r.used.every((t) => t.endsWith('single'))).toBe(true);
  });
  for (const p of PUZZLES) it(`never makes a wrong move on ${p.name}`, () => { assertSound(parse(p.grid)); });
  it('never makes a wrong move on 40 random puzzles', () => {
    const tally: Record<string, number> = {};
    for (let s = 1; s <= 40; s++) for (const t of assertSound(randomPuzzle(s)).used) tally[t] = (tally[t] ?? 0) + 1;
    console.log('techniques used across 40 random puzzles:', tally);
  }, 60000);
});

describe('notes audit', () => {
  const givens = parse(PUZZLES[0].grid);
  const sol = solveBacktrack(givens)!;
  it('flags stale notes, missing answers, wrong digits, and empty cells', () => {
    const values = givens.slice();
    const notes = basicCandidates(values);
    notes[2] |= bit(5);                       // r1c3: 5 is placed in r1c1
    notes[3] &= ~bit(sol[3]);                 // r1c4: removed the real answer
    values[5] = sol[5] === 1 ? 2 : 1;         // r1c6: wrong digit
    notes[5] = 0;
    notes[80 - 9] = 0;                        // r8c9 left without notes (if empty)
    const kinds = auditNotes(values, notes, givens, sol).map((i) => `${i.kind}@${i.cell}`);
    expect(kinds).toContain('stale-note@2');
    expect(kinds).toContain('missing-answer@3');
    expect(kinds).toContain('wrong-digit@5');
    const text = auditNotes(values, notes, givens, sol).find((i) => i.kind === 'missing-answer')!.text;
    expect(text).not.toMatch(/\b[1-9]\b/); // never names a digit, so it can't spoil the answer
  });
  it('explains when stale notes are the only reason a pattern fails', () => {
    const values = givens.slice();
    const notes = basicCandidates(values);
    const target = findAll(fullBoard(values)).find((x) => x.technique === 'naked-single')!;
    const cell = target.cells[0];
    const extra = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((d) => d !== target.places[0].digit && !(notes[cell] & bit(d)))!;
    notes[cell] |= bit(extra);
    const r = checkIdea(values, notes, sol, [cell], 'naked-single');
    expect(r.ok).toBe(false);
    expect(r.diagnosis).toContain('out-of-date notes');
  });
  it('warns when a pattern on the notes would remove the answer', () => {
    const values = givens.slice();
    const notes = basicCandidates(values);
    const cell = values.findIndex((v) => !v);
    notes[cell] = bit(sol[cell] === 1 ? 2 : 1); // wrong lone candidate
    const s = scan(values, notes, givens, sol);
    expect(s.onNotes.some((x) => x.cells.includes(cell) && x.warning)).toBe(true);
  });
});
