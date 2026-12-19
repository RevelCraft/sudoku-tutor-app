import { describe, it, expect } from 'vitest';
import { open, only, row, col, rc, rng, elimKeys } from './helpers';
import { simpleColoring, xChain } from '../src/solver/techniques/chains';
import { TECHNIQUES, apply } from '../src/solver';
import { fullBoard } from '../src/solver/candidates';
import { solveBacktrack, countSolutions } from '../src/solver/backtrack';
import type { Instance } from '../src/solver/types';

const key = (cells: number[]) => elimKeys(cells.map((cell) => ({ cell, digit: 1 })));

describe('simple coloring', () => {
  // Chain for 1: r1c1 =row1= r1c5 =col5= r5c5 =row5= r5c2. A: r1c1, r5c5. B: r1c5, r5c2.
  const trapBoard = () => {
    const b = open();
    only(b, row(1), 1, [rc(1, 1), rc(1, 5)]);
    only(b, col(5), 1, [rc(1, 5), rc(5, 5)]);
    only(b, row(5), 1, [rc(5, 5), rc(5, 2)]);
    return b;
  };
  it('color trap: removes 1 from cells that see both colors', () => {
    const inst = simpleColoring.find(trapBoard()).find((i) => i.cells.includes(rc(1, 1)))!;
    expect(elimKeys(inst.elims)).toEqual(key([rc(2, 2), rc(3, 2), rc(4, 1), rc(6, 1)]));
    expect(inst.links!.every((l) => l.strong)).toBe(true);
    expect(inst.explanation).toContain('sees');
  });
  it('color wrap: a color that sees itself is false', () => {
    // r1c1 A, r1c5 B, r4c5 A, r4c2 B, r2c2 A. r1c1 and r2c2 share box 1.
    const b = open();
    only(b, row(1), 1, [rc(1, 1), rc(1, 5)]);
    only(b, col(5), 1, [rc(1, 5), rc(4, 5)]);
    only(b, row(4), 1, [rc(4, 5), rc(4, 2)]);
    only(b, col(2), 1, [rc(4, 2), rc(2, 2)]);
    const inst = simpleColoring.find(b).find((i) => i.cells.includes(rc(1, 1)))!;
    expect(elimKeys(inst.elims)).toEqual(key([rc(1, 1), rc(4, 5), rc(2, 2)]));
    expect(inst.explanation).toContain('is false');
  });
  it('check: accepts the chain in any order', () => {
    const r = simpleColoring.check(trapBoard(), [rc(5, 2), rc(1, 1), rc(5, 5), rc(1, 5)]);
    expect(r.ok).toBe(true);
    expect(r.instance!.elims.length).toBe(4);
  });
  it('check: names a cell with no strong link', () => {
    const r = simpleColoring.check(trapBoard(), [rc(1, 1), rc(1, 5), rc(5, 5), rc(9, 9)]);
    expect(r.ok).toBe(false);
    expect(r.failures.join(' ')).toContain('r9c9');
  });
});

describe('x-chain', () => {
  // r1c1 =row1= r1c5 -box2- r2c6 =col6= r7c6. Ends r1c1 and r7c6: r7c1 sees both.
  const b = () => {
    const x = open();
    only(x, row(1), 1, [rc(1, 1), rc(1, 5)]);
    only(x, col(6), 1, [rc(2, 6), rc(7, 6)]);
    return x;
  };
  it('find: removes 1 from cells that see both ends', () => {
    const inst = xChain.find(b()).find((i) => i.cells[0] === rc(1, 1) || i.cells.at(-1) === rc(1, 1));
    expect(inst).toBeDefined();
    expect(inst!.elims.map((e) => e.cell)).toContain(rc(7, 1));
    expect(inst!.links!.map((l) => l.strong)).toEqual([true, false, true]);
  });
  it('check: finds the order of selected cells', () => {
    const r = xChain.check(b(), [rc(7, 6), rc(1, 5), rc(1, 1), rc(2, 6)]);
    expect(r.ok).toBe(true);
    expect(r.instance!.elims.map((e) => e.cell)).toContain(rc(7, 1));
  });
  it('check: rejects an odd number of cells', () => {
    expect(xChain.check(b(), [rc(1, 1), rc(1, 5), rc(2, 6), rc(7, 6), rc(9, 9)]).failures.join(' ')).toContain('even number');
  });
});

function randomPuzzle(seed: number): number[] {
  const r = rng(seed);
  const grid = solveBacktrack(Array(81).fill(0), r)!;
  const order = [...Array(81).keys()].sort(() => r() - 0.5);
  for (const i of order) { const keep = grid[i]; grid[i] = 0; if (countSolutions(grid) !== 1) grid[i] = keep; }
  return grid;
}

describe('chain soundness', () => {
  it('no coloring or X-chain elimination ever removes the answer (40 random puzzles, every step)', () => {
    let checked = 0;
    for (let s = 1; s <= 40; s++) {
      const givens = randomPuzzle(1000 + s);
      const sol = solveBacktrack(givens)!;
      const b = fullBoard(givens);
      for (let k = 0; k < 200 && b.values.some((v) => !v); k++) {
        for (const t of [simpleColoring, xChain]) for (const inst of t.find(b)) {
          checked++;
          for (const e of inst.elims) expect(sol[e.cell], `${inst.technique}: ${inst.explanation}`).not.toBe(e.digit);
        }
        let step: Instance | undefined;
        for (const t of TECHNIQUES) { step = t.find(b)[0]; if (step) break; }
        if (!step) break;
        apply(b, step);
      }
    }
    expect(checked).toBeGreaterThan(0);
    console.log('chain instances checked:', checked);
  }, 120000);
});
