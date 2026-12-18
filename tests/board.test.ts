import { describe, it, expect } from 'vitest';
import { newGame, placeDigit, toggleNote, erase, undo, setCellColor, setNoteColor, noteColorOf, hasNote, conflicts, PEERS } from '../src/core/board';
import { PUZZLES } from '../src/core/puzzles';

const EMPTY = '.'.repeat(81);

// Simple backtracking counter, test-only. Phase 3 gets the real one.
function countSolutions(v: number[], limit = 2): number {
  const i = v.indexOf(0);
  if (i < 0) return 1;
  let n = 0;
  for (let d = 1; d <= 9 && n < limit; d++) {
    if (PEERS[i].some((p) => v[p] === d)) continue;
    v[i] = d; n += countSolutions(v, limit - n); v[i] = 0;
  }
  return n;
}

describe('test puzzles', () => {
  for (const p of PUZZLES) it(`${p.name} has exactly one solution`, () => {
    const g = newGame(p.id, p.name, p.grid);
    expect(conflicts(g.values).size).toBe(0);
    expect(countSolutions(g.values.slice())).toBe(1);
  });
});

describe('placing digits', () => {
  it('removes the digit from peer notes and undo restores notes and their colors', () => {
    const g = newGame('t', 't', EMPTY);
    toggleNote(g, 1, 5);           // r1c2, same row
    toggleNote(g, 9, 5);           // r2c1, same column and box
    toggleNote(g, 80, 5);          // r9c9, unrelated
    setNoteColor(g, 1, 5, 3);
    placeDigit(g, 0, 5);
    expect(hasNote(g, 1, 5)).toBe(false);
    expect(hasNote(g, 9, 5)).toBe(false);
    expect(hasNote(g, 80, 5)).toBe(true);
    expect(noteColorOf(g, 1, 5)).toBe(0);
    undo(g);
    expect(g.values[0]).toBe(0);
    expect(hasNote(g, 1, 5)).toBe(true);
    expect(hasNote(g, 9, 5)).toBe(true);
    expect(noteColorOf(g, 1, 5)).toBe(3);
  });

  it('cannot change givens', () => {
    const g = newGame('t', 't', PUZZLES[0].grid);
    expect(placeDigit(g, 0, 1)).toBe(false);
    expect(erase(g, 0)).toBe(false);
  });

  it('marks conflicts', () => {
    const g = newGame('t', 't', EMPTY);
    placeDigit(g, 0, 7); placeDigit(g, 8, 7);
    expect([...conflicts(g.values)].sort()).toEqual([0, 8]);
  });
});

describe('notes and colors', () => {
  it('clearing a note clears its color', () => {
    const g = newGame('t', 't', EMPTY);
    toggleNote(g, 0, 4); setNoteColor(g, 0, 4, 2);
    toggleNote(g, 0, 4);
    expect(noteColorOf(g, 0, 4)).toBe(0);
    undo(g);
    expect(noteColorOf(g, 0, 4)).toBe(2);
  });

  it('cannot color a candidate that is not noted', () => {
    const g = newGame('t', 't', EMPTY);
    expect(setNoteColor(g, 0, 4, 2)).toBe(false);
  });

  it('erase clears notes and note colors but keeps cell color', () => {
    const g = newGame('t', 't', EMPTY);
    toggleNote(g, 0, 1); toggleNote(g, 0, 2); setNoteColor(g, 0, 2, 6); setCellColor(g, 0, 4);
    erase(g, 0);
    expect(g.notes[0]).toBe(0);
    expect(noteColorOf(g, 0, 2)).toBe(0);
    expect(g.cellColor[0]).toBe(4);
    undo(g);
    expect(g.notes[0]).toBe(3);
    expect(noteColorOf(g, 0, 2)).toBe(6);
  });

  it('same color again clears; every color action undoes', () => {
    const g = newGame('t', 't', EMPTY);
    setCellColor(g, 0, 1); setCellColor(g, 0, 1);
    expect(g.cellColor[0]).toBe(0);
    undo(g);
    expect(g.cellColor[0]).toBe(1);
    undo(g);
    expect(g.cellColor[0]).toBe(0);
  });
});

describe('solving', () => {
  it('flags solved and locks the board', () => {
    const sol = '534678912672195348198342567859761423426853791713924856961537284287419635345286179';
    const g = newGame('t', 't', sol.slice(0, 80) + '.');
    expect(g.solved).toBe(false);
    placeDigit(g, 80, 9);
    expect(g.solved).toBe(true);
    expect(erase(g, 80)).toBe(false);
  });
});
