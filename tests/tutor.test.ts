import { describe, it, expect } from 'vitest';
import { generate, mulberry } from '../src/generator/generate';
import { fullBoard, cloneBoard } from '../src/solver/candidates';
import { TECHNIQUES, apply } from '../src/solver';
import { solveBacktrack } from '../src/solver/backtrack';
import { scan, checkIdea } from '../src/solver/assist';
import { TUTOR_TECHS } from '../src/ui/tutor';
import type { Board, Instance } from '../src/solver/types';

/** Generate puzzles and stop the solver at the first step that uses `tech`. Returns the board just before it. */
export function stuckAt(tech: string, seed: number): { givens: number[]; board: Board; step: Instance } {
  const r = mulberry(seed);
  for (let n = 0; n < 2000; n++) {
    const givens = generate(r);
    const b = fullBoard(givens);
    for (let k = 0; k < 300; k++) {
      let step: Instance | undefined;
      for (const t of TECHNIQUES) { step = t.find(b)[0]; if (step) break; }
      if (!step) break;
      if (step.technique === tech) return { givens, board: cloneBoard(b), step };
      apply(b, step);
    }
  }
  throw new Error('not found');
}

describe('tutor on real stuck boards', () => {
  for (const tech of TUTOR_TECHS) it(`${tech}: scan finds it, check confirms it, unknown-name picks it`, () => {
    const { givens, board, step } = stuckAt(tech, 42);
    const sol = solveBacktrack(givens)!;
    const s = scan(board.values, board.cands, givens, sol);
    expect(s.issues).toEqual([]);
    const found = s.onNotes.find((x) => x.technique === tech && x.cells.join() === step.cells.join());
    expect(found).toBeTruthy();
    expect(found!.warning).toBeUndefined();
    expect(checkIdea(board.values, board.cands, sol, step.cells, tech as never).ok).toBe(true);
    const ranked = TUTOR_TECHS.map((t) => checkIdea(board.values, board.cands, sol, step.cells, t)).sort((a, b) => Number(b.ok) - Number(a.ok) || b.score - a.score);
    expect(ranked[0].technique).toBe(tech);
  }, 60000);

  it('a missing candidate makes a fake pattern, and the tutor says so', () => {
    const { givens, board } = stuckAt('x-wing', 42);
    const sol = solveBacktrack(givens)!;
    // Remove correct candidates one at a time until some pattern on the notes would remove an answer.
    for (let i = 0; i < 81; i++) {
      if (board.values[i]) continue;
      const notes = board.cands.slice();
      notes[i] &= ~(1 << (sol[i] - 1));
      if (!notes[i]) continue;
      const s = scan(board.values, notes, givens, sol);
      expect(s.issues.some((x) => x.kind === 'missing-answer' && x.cell === i)).toBe(true);
      if (s.onNotes.some((x) => x.warning)) return;
    }
    throw new Error('no fake pattern produced');
  }, 60000);
});
