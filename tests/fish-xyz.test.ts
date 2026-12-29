import { describe, it, expect } from 'vitest';
import { swordfish, jellyfish } from '../src/solver/techniques/fish';
import { xyzWing } from '../src/solver/techniques/wings';
import { generate, mulberry } from '../src/generator/generate';
import { fullBoard } from '../src/solver/candidates';
import { solveBacktrack } from '../src/solver/backtrack';
import { TECHNIQUES, apply } from '../src/solver';
import type { Instance } from '../src/solver/types';
import { open, only, row, rc, set, elimKeys } from './helpers';

describe('Swordfish', () => {
  // 5 in rows 1, 4, 7 only in columns 2, 5, 8 (2 or 3 spots each).
  const b = open();
  only(b, row(1), 5, [rc(1, 2), rc(1, 5)]);
  only(b, row(4), 5, [rc(4, 5), rc(4, 8)]);
  only(b, row(7), 5, [rc(7, 2), rc(7, 8)]);
  it('finds it and removes 5 from the rest of columns 2, 5, 8', () => {
    const inst = swordfish.find(b).find((i) => i.digits[0] === 5 && i.cells.includes(rc(1, 2)))!;
    expect(inst).toBeTruthy();
    expect(inst.elims.every((e) => [1, 4, 7].includes(e.cell % 9) && ![0, 3, 6].includes(Math.floor(e.cell / 9)))).toBe(true);
    expect(inst.elims.length).toBe(18);
  });
  it('check accepts the 6 cells and names a missing spot', () => {
    const cells = [rc(1, 2), rc(1, 5), rc(4, 5), rc(4, 8), rc(7, 2), rc(7, 8)];
    expect(swordfish.check(b, cells).ok).toBe(true);
    const r = swordfish.check(b, cells.slice(0, 5));
    expect(r.ok).toBe(false);
  });
});

describe('XYZ-Wing', () => {
  const b = open();
  set(b, rc(1, 1), [1, 2, 3]); // pivot
  set(b, rc(1, 5), [1, 3]);    // pincer in the row
  set(b, rc(2, 2), [2, 3]);    // pincer in the box
  it('removes 3 only from cells that see all three', () => {
    const inst = xyzWing.find(b).find((i) => i.cells[0] === rc(1, 1))!;
    expect(elimKeys(inst.elims)).toEqual(elimKeys([rc(1, 2), rc(1, 3)].map((cell) => ({ cell, digit: 3 }))));
  });
  it('check passes in any order and rejects a pincer with an outside digit', () => {
    expect(xyzWing.check(b, [rc(2, 2), rc(1, 5), rc(1, 1)]).ok).toBe(true);
    set(b, rc(2, 2), [2, 4]);
    expect(xyzWing.check(b, [rc(1, 1), rc(1, 5), rc(2, 2)]).ok).toBe(false);
  });
});

describe('soundness on real puzzles', () => {
  it('Swordfish, Jellyfish and XYZ-Wing never remove a correct digit', () => {
    const r = mulberry(4242);
    let checked = 0;
    for (let n = 0; n < 40; n++) {
      const givens = generate(r);
      const sol = solveBacktrack(givens)!;
      const b = fullBoard(givens);
      for (let k = 0; k < 300; k++) {
        for (const t of [swordfish, jellyfish, xyzWing]) for (const inst of t.find(b)) {
          checked++;
          for (const e of inst.elims) expect(sol[e.cell], `${inst.name}: ${inst.explanation}`).not.toBe(e.digit);
        }
        let step: Instance | undefined;
        for (const t of TECHNIQUES) { step = t.find(b)[0]; if (step) break; }
        if (!step) break;
        apply(b, step);
      }
    }
    console.log('instances checked', checked);
    expect(checked).toBeGreaterThan(0);
  });
});

import BANK from '../src/generator/swordfish-bank.json';
import { countSolutions } from '../src/solver/backtrack';
import { rate } from '../src/generator/generate';
describe('Swordfish practice set', () => {
  it('every puzzle has one solution and needs a swordfish', () => {
    expect(BANK.length).toBe(20);
    for (const p of BANK) {
      const g = [...p].map(Number);
      expect(countSolutions(g, 2)).toBe(1);
      expect(rate(g).used).toContain('swordfish');
    }
  });
});
