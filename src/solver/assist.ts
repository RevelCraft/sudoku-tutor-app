// The bridge between the player's notes and the solver: audits the notes, finds techniques
// on the notes and on the full candidate set, and checks the player's ideas against both.
import type { Board, CheckResult, Instance, TechniqueId } from './types';
import { basicCandidates, boardFromNotes, fullBoard } from './candidates';
import { findAll, techniqueById, TECHNIQUES } from './index';
import { PEERS, bit, cellName, digitsOf, digitList, has, list } from './util';

export type IssueKind = 'wrong-digit' | 'missing-answer' | 'stale-note' | 'no-notes';
export interface NoteIssue { kind: IssueKind; cell: number; digits: number[]; text: string }

/**
 * Problems with the player's notes. Never names a solution digit:
 * "missing-answer" says the notes rule out the correct digit without saying which.
 */
export function auditNotes(values: number[], notes: number[], givens: number[], solution: number[]): NoteIssue[] {
  const out: NoteIssue[] = [];
  const basic = basicCandidates(values);
  for (let i = 0; i < 81; i++) {
    if (values[i]) {
      if (!givens[i] && values[i] !== solution[i]) out.push({ kind: 'wrong-digit', cell: i, digits: [], text: `The ${values[i]} in ${cellName(i)} is not correct.` });
      continue;
    }
    if (!notes[i]) { out.push({ kind: 'no-notes', cell: i, digits: [], text: `${cellName(i)} has no notes.` }); continue; }
    const stale = digitsOf(notes[i] & ~basic[i]);
    if (stale.length) {
      const why = stale.map((d) => `${d} is already placed in ${cellName(PEERS[i].find((p) => values[p] === d)!)}`);
      out.push({ kind: 'stale-note', cell: i, digits: stale, text: `${cellName(i)} still has ${digitList(stale)} noted, but ${why.join(' and ')}.` });
    }
    if (!has(notes[i], solution[i])) out.push({ kind: 'missing-answer', cell: i, digits: [], text: `${cellName(i)}'s notes rule out the correct digit. One of the candidates you removed is the answer.` });
  }
  return out;
}

/** Does this instance remove or place something that contradicts the solution? */
export function contradiction(inst: Instance, solution: number[]): string | null {
  const badElim = inst.elims.find((e) => solution[e.cell] === e.digit);
  if (badElim) return `This would remove ${badElim.digit} from ${cellName(badElim.cell)}, which is wrong. The pattern only appears because some notes are missing a correct candidate.`;
  const badPlace = inst.places.find((p) => solution[p.cell] !== p.digit);
  if (badPlace) return `This would place ${badPlace.digit} in ${cellName(badPlace.cell)}, which is wrong. The pattern only appears because some notes are missing a correct candidate.`;
  return null;
}

export interface Scan {
  issues: NoteIssue[];
  filledIn: number[];                                  // cells with no notes that were treated as full candidates
  onNotes: (Instance & { warning?: string })[];        // techniques on the player's notes
  onFull: Instance[];                                  // techniques on the full candidate set
}

export function scan(values: number[], notes: number[], givens: number[], solution: number[]): Scan {
  const { board, filledIn } = boardFromNotes(values, notes);
  const onNotes = findAll(board).map((inst) => {
    const warning = contradiction(inst, solution);
    return warning ? { ...inst, warning } : inst;
  });
  return { issues: auditNotes(values, notes, givens, solution), filledIn, onNotes, onFull: findAll(fullBoard(values)) };
}

export interface IdeaResult extends CheckResult {
  diagnosis?: string; // explains how the player's notes change the answer
}

/**
 * Check the player's selected cells for a technique, using their notes.
 * If it fails only because of stale notes, or passes only because notes are missing a real candidate, say so.
 */
export function checkIdea(values: number[], notes: number[], solution: number[], cells: number[], id: TechniqueId): IdeaResult {
  const t = techniqueById(id);
  const { board } = boardFromNotes(values, notes);
  const r: IdeaResult = t.check(board, cells);
  if (r.ok) {
    const bad = contradiction(r.instance!, solution);
    if (bad) r.diagnosis = bad;
    return r;
  }
  const basic = basicCandidates(values);
  const cleaned: Board = { values: board.values, cands: board.cands.map((m, i) => m & basic[i]) };
  if (cleaned.cands.some((m, i) => m !== board.cands[i])) {
    const r2 = t.check(cleaned, cells);
    if (r2.ok) {
      const stale = cells.filter((c) => board.cands[c] !== cleaned.cands[c]);
      const other = board.cands.some((m, i) => !cells.includes(i) && m !== cleaned.cands[i]);
      r.diagnosis = `This fails only because of out-of-date notes` +
        (stale.length ? ` in ${list(stale)}` : other ? ' elsewhere in the same units' : '') +
        `: they still list digits that are already placed nearby. Remove those and the pattern works.`;
    }
  }
  return r;
}

/** For "I don't know the name": run every technique's check and rank by closeness. */
export function closestTechniques(values: number[], notes: number[], solution: number[], cells: number[]): IdeaResult[] {
  return TECHNIQUES.map((t) => checkIdea(values, notes, solution, cells, t.id))
    .sort((a, b) => Number(b.ok) - Number(a.ok) || b.score - a.score);
}

export { bit };
