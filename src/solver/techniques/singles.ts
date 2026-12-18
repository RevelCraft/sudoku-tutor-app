import type { Board, Instance, Technique } from '../types';
import { cellName, count, digitsOf, digitList, has, list, unitName, unitsOf, UNITS, where } from '../util';
import { fail, pass, selectCount } from './common';

export const nakedSingle: Technique = {
  id: 'naked-single', name: 'Naked Single',
  find(b) {
    const out: Instance[] = [];
    for (let i = 0; i < 81; i++) {
      if (b.values[i] || count(b.cands[i]) !== 1) continue;
      const d = digitsOf(b.cands[i])[0];
      out.push({
        technique: 'naked-single', name: 'Naked Single', digits: [d], cells: [i], elims: [], places: [{ cell: i, digit: d }],
        explanation: `${cellName(i)} has only one candidate left: ${d}. Place ${d} in ${cellName(i)}.`,
      });
    }
    return out;
  },
  check(b, cells) {
    const bad = selectCount('naked-single', 'naked single', cells, 1);
    if (bad) return bad;
    const i = cells[0];
    if (b.values[i]) return fail('naked-single', [`${cellName(i)} already holds ${b.values[i]}.`], 0);
    const ds = digitsOf(b.cands[i]);
    if (ds.length === 1) return pass('naked-single', this.find(b).find((x) => x.cells[0] === i)!);
    if (ds.length === 0) return fail('naked-single', [`${cellName(i)} has no candidates left. Something earlier went wrong.`], 0);
    return fail('naked-single', [`${cellName(i)} has ${ds.length} candidates (${digitList(ds)}). A naked single needs exactly one.`], 1 / ds.length);
  },
};

function hiddenSingleAt(b: Board, i: number, d: number) {
  for (const u of unitsOf(i)) {
    const spots = where(b, u.cells, d);
    if (spots.length === 1) return u;
  }
  return null;
}

export const hiddenSingle: Technique = {
  id: 'hidden-single', name: 'Hidden Single',
  find(b) {
    const out: Instance[] = [];
    const seen = new Set<string>();
    for (const u of UNITS) for (let d = 1; d <= 9; d++) {
      const spots = where(b, u.cells, d);
      if (spots.length !== 1 || count(b.cands[spots[0]]) === 1) continue; // lone candidates are naked singles
      const k = `${spots[0]}-${d}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({
        technique: 'hidden-single', name: 'Hidden Single', digits: [d], cells: [spots[0]], elims: [], places: [{ cell: spots[0], digit: d }],
        explanation: `In ${unitName(u)}, ${d} can only go in ${cellName(spots[0])}. Place ${d} there.`,
      });
    }
    return out;
  },
  check(b, cells) {
    const bad = selectCount('hidden-single', 'hidden single', cells, 1);
    if (bad) return bad;
    const i = cells[0];
    if (b.values[i]) return fail('hidden-single', [`${cellName(i)} already holds ${b.values[i]}.`], 0);
    let closest: { d: number; u: string; others: number[] } | null = null;
    for (const d of digitsOf(b.cands[i])) {
      const u = hiddenSingleAt(b, i, d);
      if (u) return pass('hidden-single', {
        technique: 'hidden-single', name: 'Hidden Single', digits: [d], cells: [i], elims: [], places: [{ cell: i, digit: d }],
        explanation: `In ${unitName(u)}, ${d} can only go in ${cellName(i)}. Place ${d} there.`,
      });
      for (const unit of unitsOf(i)) {
        const others = where(b, unit.cells, d).filter((c) => c !== i);
        if (!closest || others.length < closest.others.length) closest = { d, u: unitName(unit), others };
      }
    }
    if (!closest) return fail('hidden-single', [`${cellName(i)} has no candidates.`], 0);
    return fail('hidden-single', [
      `None of ${cellName(i)}'s candidates is the only spot for its digit in a row, column, or box. ` +
      `Closest: ${closest.d} in ${closest.u} also appears in ${list(closest.others)}.`,
    ], 1 / (1 + closest.others.length));
  },
};

export { has };
