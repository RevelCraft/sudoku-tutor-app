import { describe, it, expect } from 'vitest';
import { attempt, generate, matches, mulberry, rate, LEVELS, type Target } from '../src/generator/generate';
import { countSolutions, solveBacktrack } from '../src/solver/backtrack';
import { fullBoard } from '../src/solver/candidates';
import { solveLogically } from '../src/solver';

function findMatch(t: Target, seed: number, tries = 3000) {
  const r = mulberry(seed);
  for (let i = 0; i < tries; i++) { const a = attempt(r, t); if (matches(a.rating, t)) return a; }
  throw new Error('no match');
}

describe('generator', () => {
  it('makes puzzles with exactly one solution', () => {
    const r = mulberry(11);
    for (let i = 0; i < 20; i++) expect(countSolutions(generate(r))).toBe(1);
  });

  for (const l of LEVELS) it(`${l.name} puzzles rate as ${l.name} and the solver finishes them`, () => {
    const { givens, rating } = findMatch({ kind: 'level', level: l.id }, 5);
    expect(rating.level).toBe(l.id);
    expect(rating.solvable).toBe(true);
    expect(countSolutions(givens)).toBe(1);
    if (l.id === 'expert') expect(rating.used.some((t) => ['x-wing', 'skyscraper', 'xy-wing'].includes(t))).toBe(true);
    if (l.id === 'extreme') expect(rating.used.some((t) => ['simple-coloring', 'x-chain'].includes(t))).toBe(true);
    if (l.id === 'easy') expect(givens.filter(Boolean).length).toBeGreaterThanOrEqual(36);
  }, 30000);

  for (const tech of ['x-wing', 'skyscraper', 'xy-wing', 'hidden-triple'] as const) it(`finds a puzzle that needs ${tech}`, () => {
    const { rating } = findMatch({ kind: 'technique', technique: tech }, 9);
    expect(rating.used).toContain(tech);
  }, 60000);

  it('no technique makes a wrong move across 300 generated puzzles', () => {
    const r = mulberry(2024);
    let steps = 0;
    for (let i = 0; i < 300; i++) {
      const g = generate(r);
      const sol = solveBacktrack(g)!;
      for (const s of solveLogically(fullBoard(g)).steps) {
        steps++;
        for (const e of s.elims) expect(sol[e.cell], `${s.technique}: ${s.explanation}`).not.toBe(e.digit);
        for (const p of s.places) expect(p.digit, `${s.technique}: ${s.explanation}`).toBe(sol[p.cell]);
      }
    }
    expect(steps).toBeGreaterThan(10000);
  }, 120000);

  it('rate tags the puzzle', () => {
    expect(rate(generate(mulberry(1), 36)).used.length).toBeGreaterThan(0);
  });
});
