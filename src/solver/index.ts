// Technique registry. To add a technique: write a module in techniques/, add its id to
// TechniqueId in types.ts, and insert it here in difficulty order.
import type { Board, Instance, Technique, TechniqueId } from './types';
import { nakedSingle, hiddenSingle } from './techniques/singles';
import { nakedPair, nakedTriple, hiddenPair, hiddenTriple } from './techniques/subsets';
import { pointing, boxLine } from './techniques/locked';
import { xWing, swordfish, jellyfish, skyscraper } from './techniques/fish';
import { xyWing, xyzWing } from './techniques/wings';
import { simpleColoring, xChain, xCycle } from './techniques/chains';
import { cloneBoard, place } from './candidates';
import { bit } from './util';

export const TECHNIQUES: Technique[] = [
  nakedSingle, hiddenSingle,
  pointing, boxLine,
  nakedPair, hiddenPair, nakedTriple, hiddenTriple,
  xWing, skyscraper, xyWing, swordfish, xyzWing, simpleColoring, xChain, xCycle, jellyfish,
];

export const techniqueById = (id: TechniqueId) => TECHNIQUES.find((t) => t.id === id)!;

/** Every instance of every technique on this board, easiest first. */
export function findAll(b: Board): Instance[] {
  return TECHNIQUES.flatMap((t) => t.find(b));
}

export function apply(b: Board, inst: Instance) {
  for (const e of inst.elims) b.cands[e.cell] &= ~bit(e.digit);
  for (const p of inst.places) if (!b.values[p.cell]) place(b, p.cell, p.digit);
}

export interface SolveResult {
  solved: boolean;
  steps: Instance[];
  used: TechniqueId[];      // distinct techniques used, in first-use order
  hardest: TechniqueId | null;
  board: Board;             // final state (partial if stuck)
}

/** Human-style solve: always apply the easiest technique that makes progress. */
export function solveLogically(start: Board, maxSteps = 1000): SolveResult {
  const b = cloneBoard(start);
  const steps: Instance[] = [];
  const used: TechniqueId[] = [];
  let hardestIdx = -1;
  for (let n = 0; n < maxSteps && b.values.some((v) => !v); n++) {
    let step: Instance | undefined;
    for (let t = 0; t < TECHNIQUES.length && !step; t++) {
      step = TECHNIQUES[t].find(b)[0];
      if (step) hardestIdx = Math.max(hardestIdx, t);
    }
    if (!step) break;
    apply(b, step);
    steps.push(step);
    if (!used.includes(step.technique)) used.push(step.technique);
  }
  return {
    solved: b.values.every((v) => v), steps, used, board: b,
    hardest: hardestIdx >= 0 ? TECHNIQUES[hardestIdx].id : null,
  };
}
