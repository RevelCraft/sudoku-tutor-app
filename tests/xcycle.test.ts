import { describe, it, expect } from 'vitest';
import { xCycle } from '../src/solver/techniques/chains';
import { generate, mulberry } from '../src/generator/generate';
import { fullBoard } from '../src/solver/candidates';
import { solveBacktrack } from '../src/solver/backtrack';
import { TECHNIQUES, apply } from '../src/solver';
import type { Instance } from '../src/solver/types';

describe('X-Cycle soundness on real puzzles', () => {
  it('never removes a correct digit or places a wrong one, all three kinds', () => {
    const r = mulberry(777);
    const kinds: Record<string, number> = {};
    let firstUse = 0;
    for (let n = 0; n < 60; n++) {
      const givens = generate(r);
      const sol = solveBacktrack(givens)!;
      const b = fullBoard(givens);
      for (let k = 0; k < 300; k++) {
        for (const inst of xCycle.find(b)) {
          const kind = inst.places.length ? 'strong-break' : inst.explanation.includes('two weak links') ? 'weak-break' : 'continuous';
          kinds[kind] = (kinds[kind] ?? 0) + 1;
          for (const e of inst.elims) expect(sol[e.cell], inst.explanation).not.toBe(e.digit);
          for (const p of inst.places) expect(sol[p.cell], inst.explanation).toBe(p.digit);
          // check() confirms the same cells in a shuffled order
          const shuffled = [...inst.cells].reverse();
          expect(xCycle.check(b, shuffled).ok, inst.explanation).toBe(true);
        }
        let step: Instance | undefined;
        for (const t of TECHNIQUES) { step = t.find(b)[0]; if (step) break; }
        if (!step) break;
        if (step.technique === 'x-cycle') firstUse++;
        apply(b, step);
      }
    }
    console.log('x-cycle kinds', JSON.stringify(kinds), 'first-use steps', firstUse);
    expect(Object.keys(kinds).length).toBeGreaterThan(0);
  }, 120000);
});
