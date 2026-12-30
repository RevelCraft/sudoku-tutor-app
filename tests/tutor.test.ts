import { describe, it, expect } from 'vitest';
import { stuckAt } from './helpers';
import { solveBacktrack } from '../src/solver/backtrack';
import { scan, checkIdea } from '../src/solver/assist';
import { TUTOR_TECHS } from '../src/ui/tutor';

describe('tutor on real stuck boards', () => {
  // Jellyfish and X-Cycle never come first in the solver (simpler steps win), so stuckAt can't reach them.
  // Their checks are tested in fish-xyz.test.ts, xcycle.test.ts and the library examples.
  for (const tech of TUTOR_TECHS.filter((t) => t !== 'jellyfish' && t !== 'x-cycle')) it(`${tech}: scan finds it, check confirms it, unknown-name picks it`, () => {
    const { givens, board, step } = stuckAt(tech, 42);
    const sol = solveBacktrack(givens)!;
    const s = scan(board.values, board.cands, givens, sol);
    expect(s.issues).toEqual([]);
    const found = s.onNotes.find((x) => x.technique === tech && x.cells.join() === step.cells.join());
    expect(found).toBeTruthy();
    expect(found!.warning).toBeUndefined();
    expect(checkIdea(board.values, board.cands, sol, step.cells, tech as never).ok).toBe(true);
    const ranked = TUTOR_TECHS.map((t) => checkIdea(board.values, board.cands, sol, step.cells, t)).sort((a, b) => Number(b.ok) - Number(a.ok) || b.score - a.score);
    // The selection may form more than one valid pattern; the tutor shows every match.
    if (ranked[0].ok) expect(ranked.filter((r) => r.ok).map((r) => r.technique)).toContain(tech);
    else expect(ranked[0].technique).toBe(tech);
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
