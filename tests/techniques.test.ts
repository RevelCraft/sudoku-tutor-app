import { describe, it, expect } from 'vitest';
import { open, only, set, rc, row, col, box, elimKeys } from './helpers';
import { nakedSingle, hiddenSingle } from '../src/solver/techniques/singles';
import { nakedPair, nakedTriple, hiddenPair, hiddenTriple } from '../src/solver/techniques/subsets';
import { pointing, boxLine } from '../src/solver/techniques/locked';
import { xWing, skyscraper } from '../src/solver/techniques/fish';
import { xyWing } from '../src/solver/techniques/wings';

describe('naked single', () => {
  it('finds and checks', () => {
    const b = open(); set(b, rc(4, 4), [5]);
    expect(nakedSingle.find(b).map((x) => x.places[0])).toEqual([{ cell: rc(4, 4), digit: 5 }]);
    expect(nakedSingle.check(b, [rc(4, 4)]).ok).toBe(true);
    const r = nakedSingle.check(b, [rc(1, 1)]);
    expect(r.ok).toBe(false);
    expect(r.failures[0]).toContain('r1c1 has 9 candidates');
  });
});

describe('hidden single', () => {
  it('finds and checks', () => {
    const b = open(); only(b, row(1), 7, [rc(1, 4)]);
    expect(hiddenSingle.find(b).some((x) => x.places[0].cell === rc(1, 4) && x.places[0].digit === 7)).toBe(true);
    const ok = hiddenSingle.check(b, [rc(1, 4)]);
    expect(ok.ok).toBe(true);
    expect(ok.instance!.explanation).toContain('In row 1, 7 can only go in r1c4');
    expect(hiddenSingle.check(b, [rc(5, 5)]).ok).toBe(false);
  });
});

describe('naked pair / triple', () => {
  it('pair in row and box removes from both', () => {
    const b = open(); set(b, rc(1, 1), [3, 8]); set(b, rc(1, 2), [3, 8]);
    const inst = nakedPair.find(b).find((x) => x.cells.includes(rc(1, 1)))!;
    expect(inst.digits).toEqual([3, 8]);
    expect(inst.elims).toContainEqual({ cell: rc(1, 9), digit: 3 });
    expect(inst.elims).toContainEqual({ cell: rc(3, 3), digit: 8 });
    expect(inst.elims).not.toContainEqual({ cell: rc(5, 1), digit: 3 });
  });
  it('explains a failing pair', () => {
    const b = open(); set(b, rc(1, 1), [3, 8]); set(b, rc(1, 3), [3, 9]);
    const r = nakedPair.check(b, [rc(1, 1), rc(1, 3)]);
    expect(r.ok).toBe(false);
    expect(r.failures[0]).toContain('3 different candidates (3, 8 and 9)');
    expect(nakedPair.check(b, [rc(1, 1), rc(5, 5)]).failures[0]).toContain("don't share a row, column, or box");
  });
  it('triple where no cell has all three digits', () => {
    const b = open(); set(b, rc(5, 1), [1, 2]); set(b, rc(5, 5), [2, 3]); set(b, rc(5, 9), [1, 3]);
    const r = nakedTriple.check(b, [rc(5, 1), rc(5, 5), rc(5, 9)]);
    expect(r.ok).toBe(true);
    expect(r.instance!.elims).toContainEqual({ cell: rc(5, 2), digit: 3 });
  });
});

describe('hidden pair / triple', () => {
  it('finds a hidden pair and removes the other candidates', () => {
    const b = open(); only(b, row(1), 4, [rc(1, 3), rc(1, 7)]); only(b, row(1), 6, [rc(1, 3), rc(1, 7)]);
    const r = hiddenPair.check(b, [rc(1, 3), rc(1, 7)]);
    expect(r.ok).toBe(true);
    expect(r.instance!.elims).toContainEqual({ cell: rc(1, 3), digit: 1 });
    expect(r.instance!.elims.some((e) => e.digit === 4 || e.digit === 6)).toBe(false);
    expect(hiddenPair.find(b).length).toBeGreaterThan(0);
  });
  it('explains a leak', () => {
    const b = open(); only(b, row(1), 4, [rc(1, 3), rc(1, 7)]); only(b, row(1), 6, [rc(1, 3), rc(1, 7), rc(1, 9)]);
    const r = hiddenPair.check(b, [rc(1, 3), rc(1, 7)]);
    expect(r.ok).toBe(false);
    expect(r.failures[0]).toContain('only 4 is confined');
    expect(r.failures[0]).toContain('6 also appears in r1c9');
  });
  it('hidden triple', () => {
    const b = open();
    only(b, col(2), 1, [rc(1, 2), rc(4, 2)]); only(b, col(2), 2, [rc(4, 2), rc(8, 2)]); only(b, col(2), 3, [rc(1, 2), rc(8, 2)]);
    const r = hiddenTriple.check(b, [rc(1, 2), rc(4, 2), rc(8, 2)]);
    expect(r.ok).toBe(true);
    expect(r.instance!.elims).toContainEqual({ cell: rc(4, 2), digit: 9 });
  });
});

describe('pointing and box/line', () => {
  it('pointing pair clears the row outside the box', () => {
    const b = open(); only(b, box(1), 2, [rc(1, 1), rc(1, 2)]);
    const r = pointing.check(b, [rc(1, 1), rc(1, 2)]);
    expect(r.ok).toBe(true);
    expect(elimKeys(r.instance!.elims)).toEqual(elimKeys([4, 5, 6, 7, 8, 9].map((c) => ({ cell: rc(1, c), digit: 2 }))));
  });
  it('pointing explains the stray candidate', () => {
    const b = open(); only(b, box(1), 2, [rc(1, 1), rc(1, 2), rc(2, 3)]);
    const r = pointing.check(b, [rc(1, 1), rc(1, 2)]);
    expect(r.ok).toBe(false);
    expect(r.failures[0]).toContain('Candidate 2 also appears in r2c3 in box 1');
  });
  it('box/line clears the box outside the row', () => {
    const b = open(); only(b, row(5), 9, [rc(5, 1), rc(5, 2)]);
    const inst = boxLine.find(b).find((x) => x.digits[0] === 9 && x.cells.includes(rc(5, 1)))!;
    expect(elimKeys(inst.elims)).toEqual(elimKeys([4, 6].flatMap((r) => [1, 2, 3].map((c) => ({ cell: rc(r, c), digit: 9 })))));
  });
});

describe('X-wing', () => {
  it('finds a row-based X-wing', () => {
    const b = open(); only(b, row(1), 4, [rc(1, 2), rc(1, 7)]); only(b, row(5), 4, [rc(5, 2), rc(5, 7)]);
    const r = xWing.check(b, [rc(1, 2), rc(1, 7), rc(5, 2), rc(5, 7)]);
    expect(r.ok).toBe(true);
    expect(r.instance!.elims).toContainEqual({ cell: rc(9, 7), digit: 4 });
    expect(r.instance!.elims).toHaveLength(14);
  });
  it('names the extra candidate that breaks it', () => {
    const b = open(); only(b, row(3), 4, [rc(3, 2), rc(3, 5), rc(3, 7)]); only(b, row(6), 4, [rc(6, 2), rc(6, 5)]);
    const r = xWing.check(b, [rc(3, 2), rc(3, 5), rc(6, 2), rc(6, 5)]);
    expect(r.ok).toBe(false);
    expect(r.failures.join(' ')).toContain('Candidate 4 also appears in r3c7, so row 3 has 3 cells with 4, not two.');
  });
  it('rejects a non-rectangle', () => {
    const b = open();
    expect(xWing.check(b, [rc(1, 1), rc(1, 2), rc(2, 1), rc(3, 3)]).failures[0]).toContain('rectangle');
  });
});

describe('skyscraper', () => {
  const build = () => { const b = open(); only(b, row(1), 1, [rc(1, 1), rc(1, 4)]); only(b, row(5), 1, [rc(5, 1), rc(5, 6)]); return b; };
  it('removes the digit from cells that see both tops', () => {
    const b = build();
    const r = skyscraper.check(b, [rc(1, 1), rc(1, 4), rc(5, 1), rc(5, 6)]);
    expect(r.ok).toBe(true);
    expect(elimKeys(r.instance!.elims)).toEqual(elimKeys([[2, 6], [3, 6], [4, 4], [6, 4]].map(([r, c]) => ({ cell: rc(r, c), digit: 1 }))));
    expect(skyscraper.find(b).length).toBeGreaterThan(0);
  });
  it('calls out an X-wing shape', () => {
    const b = open(); only(b, row(1), 1, [rc(1, 1), rc(1, 4)]); only(b, row(5), 1, [rc(5, 1), rc(5, 4)]);
    expect(skyscraper.check(b, [rc(1, 1), rc(1, 4), rc(5, 1), rc(5, 4)]).failures.join(' ')).toContain("That's an X-wing");
  });
});

describe('XY-wing', () => {
  it('finds the wing and removes z', () => {
    const b = open(); set(b, rc(1, 1), [1, 2]); set(b, rc(1, 5), [1, 3]); set(b, rc(5, 1), [2, 3]);
    const r = xyWing.check(b, [rc(1, 5), rc(5, 1), rc(1, 1)]);
    expect(r.ok).toBe(true);
    expect(r.instance!.cells[0]).toBe(rc(1, 1));
    expect(r.instance!.elims).toContainEqual({ cell: rc(5, 5), digit: 3 });
    expect(xyWing.find(b).length).toBeGreaterThan(0);
  });
  it('explains a wrong shape', () => {
    const b = open(); set(b, rc(1, 1), [1, 2]); set(b, rc(1, 5), [1, 3]); set(b, rc(5, 1), [2, 4]);
    const r = xyWing.check(b, [rc(1, 1), rc(1, 5), rc(5, 1)]);
    expect(r.ok).toBe(false);
    expect(r.failures.join(' ')).toContain('r1c5 has {13} and r5c1 has {24}');
  });
  it('requires bivalue cells', () => {
    const b = open(); set(b, rc(1, 1), [1, 2, 3]);
    expect(xyWing.check(b, [rc(1, 1), rc(1, 5), rc(5, 1)]).failures[0]).toContain('r1c1 has 3 candidates');
  });
});
