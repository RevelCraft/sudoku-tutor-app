// Personal bests per difficulty level, saved separately from the game.
export interface LevelStats { solved: number; bestTime: number | null; fewestMistakes: number | null }
export type Stats = Record<string, LevelStats>;
const KEY = 'sudoku.v1.stats';

export function loadStats(): Stats {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}

/** Record a solve. Returns the level's stats before and after, to show what improved. */
export function recordSolve(level: string, seconds: number, mistakes: number): { before: LevelStats; after: LevelStats } {
  const all = loadStats();
  const before: LevelStats = all[level] ?? { solved: 0, bestTime: null, fewestMistakes: null };
  const after: LevelStats = {
    solved: before.solved + 1,
    bestTime: before.bestTime === null ? seconds : Math.min(before.bestTime, seconds),
    fewestMistakes: before.fewestMistakes === null ? mistakes : Math.min(before.fewestMistakes, mistakes),
  };
  all[level] = after;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* storage blocked */ }
  return { before, after };
}
