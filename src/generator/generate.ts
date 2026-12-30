import { solveBacktrack, countSolutions } from '../solver/backtrack';
import { fullBoard } from '../solver/candidates';
import { solveLogically, TECHNIQUES } from '../solver';
import type { TechniqueId } from '../solver/types';

export type Level = 'easy' | 'medium' | 'hard' | 'expert' | 'extreme';
export const LEVELS: { id: Level; name: string; detail: string }[] = [
  { id: 'easy', name: 'Easy', detail: 'Singles only' },
  { id: 'medium', name: 'Medium', detail: 'Pointing, box/line' },
  { id: 'hard', name: 'Hard', detail: 'Pairs and triples' },
  { id: 'expert', name: 'Expert', detail: 'X-wing, swordfish, XY- and XYZ-wing' },
  { id: 'extreme', name: 'Extreme', detail: 'Simple coloring, X-chain' },
];

const LEVEL_OF: Record<TechniqueId, Level> = {
  'naked-single': 'easy', 'hidden-single': 'easy',
  pointing: 'medium', 'box-line': 'medium',
  'naked-pair': 'hard', 'hidden-pair': 'hard', 'naked-triple': 'hard', 'hidden-triple': 'hard',
  'x-wing': 'expert', skyscraper: 'expert', 'xy-wing': 'expert', swordfish: 'expert', 'xyz-wing': 'expert',
  'simple-coloring': 'extreme', 'x-chain': 'extreme', 'x-cycle': 'extreme', jellyfish: 'extreme',
};

export interface Rating { solvable: boolean; used: TechniqueId[]; level: Level | null }

export function rate(givens: number[]): Rating {
  const r = solveLogically(fullBoard(givens));
  return { solvable: r.solved, used: r.used, level: r.solved && r.hardest ? LEVEL_OF[r.hardest] : null };
}

export function mulberry(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Full random grid, then remove clues in random order while the solution stays unique. Stops at minClues. */
export function generate(rand: () => number, minClues = 17): number[] {
  const grid = solveBacktrack(Array(81).fill(0), rand)!;
  const order = [...Array(81).keys()];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  let clues = 81;
  for (const i of order) {
    if (clues <= minClues) break;
    const keep = grid[i];
    grid[i] = 0;
    if (countSolutions(grid) !== 1) grid[i] = keep; else clues--;
  }
  return grid;
}

// Easy keeps more clues so it plays like an easy puzzle, not a sparse one solved by singles.
const MIN_CLUES: Record<Level, number> = { easy: 36, medium: 28, hard: 17, expert: 17, extreme: 17 };

export type Target = { kind: 'level'; level: Level } | { kind: 'technique'; technique: TechniqueId };

export const matches = (r: Rating, t: Target) =>
  r.solvable && (t.kind === 'level' ? r.level === t.level : r.used.includes(t.technique));

export function attempt(rand: () => number, t: Target): { givens: number[]; rating: Rating } {
  const givens = generate(rand, t.kind === 'level' ? MIN_CLUES[t.level] : 17);
  return { givens, rating: rate(givens) };
}

export const techniqueName = (id: TechniqueId) => TECHNIQUES.find((x) => x.id === id)!.name;
