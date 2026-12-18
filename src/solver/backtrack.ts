// Plain backtracking: used for the answer key and uniqueness checks. Not a "human" solver.
import { PEERS } from './util';

function mrvSolve(v: number[], limit: number, out: number[][], rand?: () => number): number {
  let best = -1, bestMask = 0, bestCount = 10;
  for (let i = 0; i < 81; i++) {
    if (v[i]) continue;
    let m = 511;
    for (const p of PEERS[i]) if (v[p]) m &= ~(1 << (v[p] - 1));
    let n = 0; for (let x = m; x; x &= x - 1) n++;
    if (n < bestCount) { best = i; bestMask = m; bestCount = n; if (n <= 1) break; }
  }
  if (best < 0) { out.push(v.slice()); return 1; }
  if (bestCount === 0) return 0;
  const ds: number[] = [];
  for (let d = 1; d <= 9; d++) if (bestMask & (1 << (d - 1))) ds.push(d);
  if (rand) for (let i = ds.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ds[i], ds[j]] = [ds[j], ds[i]]; }
  let found = 0;
  for (const d of ds) {
    v[best] = d;
    found += mrvSolve(v, limit - found, out, rand);
    v[best] = 0;
    if (found >= limit) break;
  }
  return found;
}

/** Number of solutions, stopping at `limit`. */
export function countSolutions(values: number[], limit = 2): number {
  return mrvSolve(values.slice(), limit, []);
}

/** The first solution found, or null. Pass `rand` to get a random solution (for generating grids). */
export function solveBacktrack(values: number[], rand?: () => number): number[] | null {
  const out: number[][] = [];
  mrvSolve(values.slice(), 1, out, rand);
  return out[0] ?? null;
}
