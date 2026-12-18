// Builds (GEN_EXAMPLES=1) and always verifies the library's example boards.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { stuckAt, elimKeys } from './helpers';
import { TECHNIQUES, techniqueById } from '../src/solver';
import { ENTRIES } from '../src/library/content';
import type { Example } from '../src/library/examples';

const FILE = 'src/library/examples.json';

if (process.env.GEN_EXAMPLES) {
  it('writes examples', () => {
    const out: Record<string, Example> = {};
    for (const t of TECHNIQUES) {
      // Prefer a compact example: a few eliminations, found early.
      let best: Example | null = null;
      for (let seed = 1; seed <= 6 && !(best && best.elims.length <= 4); seed++) {
        try {
          const { board, step } = stuckAt(t.id, seed);
          const ex: Example = { values: board.values.join(''), cands: board.cands, cells: step.cells, digits: step.digits, elims: step.elims, places: step.places };
          if (!best || (ex.elims.length && (ex.elims.length < best.elims.length || !best.elims.length))) best = ex;
        } catch { /* rare technique: try next seed */ }
      }
      out[t.id] = best!;
    }
    writeFileSync(FILE, JSON.stringify(out));
  }, 300000);
}

describe('technique library', () => {
  const examples: Record<string, Example> = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};
  for (const t of TECHNIQUES) it(`${t.name} has an entry and a valid example`, () => {
    expect(ENTRIES.find((e) => e.id === t.id)).toBeTruthy();
    const ex = examples[t.id];
    expect(ex).toBeTruthy();
    const board = { values: [...ex.values].map(Number), cands: ex.cands };
    const r = techniqueById(t.id).check(board, ex.cells);
    expect(r.ok).toBe(true);
    expect(elimKeys(r.instance!.elims)).toEqual(elimKeys(ex.elims));
  });
});
