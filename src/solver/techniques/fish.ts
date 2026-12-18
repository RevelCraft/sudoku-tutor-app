// X-wing, skyscraper: single-digit patterns built from rows/columns where a digit has exactly two spots.
import type { Board, CheckResult, Instance, Technique } from '../types';
import { COLS, ROWS, col, row, has, list, seenByAll, unitName, digitsOf, type Unit } from '../util';
import { best, fail, pass, selectCount } from './common';

type Orient = 'row' | 'column';
const lines = (o: Orient) => (o === 'row' ? ROWS : COLS);
const across = (o: Orient) => (o === 'row' ? COLS : ROWS);
const lineIdx = (o: Orient, c: number) => (o === 'row' ? row(c) : col(c));
const crossIdx = (o: Orient, c: number) => (o === 'row' ? col(c) : row(c));
const spotsIn = (b: Board, u: Unit, d: number) => u.cells.filter((c) => has(b.cands[c], d));

// ---------- X-wing ----------
function xwingInstance(b: Board, o: Orient, d: number, cells: number[]): Instance {
  const ls = [...new Set(cells.map((c) => lineIdx(o, c)))].map((i) => lines(o)[i]);
  const xs = [...new Set(cells.map((c) => crossIdx(o, c)))].map((i) => across(o)[i]);
  const elims = xs.flatMap((x) => x.cells.filter((c) => !cells.includes(c) && has(b.cands[c], d))).map((cell) => ({ cell, digit: d }));
  return {
    technique: 'x-wing', name: 'X-Wing', digits: [d], cells, elims, places: [],
    explanation: `In ${list(ls.map(unitName))}, ${d} can only go in ${list(xs.map(unitName))}. ` +
      `Whichever way it resolves, ${d} fills both ${list(xs.map(unitName))} at these corners (${list(cells)}). ` +
      `Remove ${d} from the rest of those ${o === 'row' ? 'columns' : 'rows'}` + (elims.length ? `: ${list(elims.map((e) => e.cell))}.` : '.'),
  };
}

export const xWing: Technique = {
  id: 'x-wing', name: 'X-Wing',
  find(b) {
    const out: Instance[] = [];
    for (const o of ['row', 'column'] as Orient[]) for (let d = 1; d <= 9; d++) {
      const twos = lines(o).map((u) => spotsIn(b, u, d)).filter((s) => s.length === 2);
      for (let i = 0; i < twos.length; i++) for (let j = i + 1; j < twos.length; j++) {
        const [a, c] = [twos[i], twos[j]];
        if (crossIdx(o, a[0]) !== crossIdx(o, c[0]) || crossIdx(o, a[1]) !== crossIdx(o, c[1])) continue;
        const inst = xwingInstance(b, o, d, [...a, ...c].sort((x, y) => x - y));
        if (inst.elims.length) out.push(inst);
      }
    }
    return out;
  },
  check(b, cells) {
    const bad = selectCount('x-wing', 'X-wing', cells, 4);
    if (bad) return bad;
    const rs = new Set(cells.map(row)), cs = new Set(cells.map(col));
    if (rs.size !== 2 || cs.size !== 2) {
      return fail('x-wing', [`An X-wing's 4 cells form a rectangle: 2 rows and 2 columns. Yours cover ${rs.size} ${rs.size === 1 ? 'row' : 'rows'} and ${cs.size} ${cs.size === 1 ? 'column' : 'columns'}.`], 0.1);
    }
    const common = digitsOf(cells.reduce((a, c) => a & b.cands[c], 511));
    if (!common.length) return fail('x-wing', [`No candidate appears in all four corners (${list(cells)}).`], 0.3);
    const results: CheckResult[] = [];
    for (const d of common) {
      const msgs: string[] = [];
      let bestScore = 0;
      for (const o of ['row', 'column'] as Orient[]) {
        const ls = [...new Set(cells.map((c) => lineIdx(o, c)))].map((i) => lines(o)[i]);
        const extra = ls.map((u) => ({ u, out: spotsIn(b, u, d).filter((c) => !cells.includes(c)) })).filter((x) => x.out.length);
        if (!extra.length) { results.push(pass('x-wing', xwingInstance(b, o, d, cells))); continue; }
        bestScore = Math.max(bestScore, 0.5 + 0.4 / (1 + extra.reduce((n, x) => n + x.out.length, 0)));
        const parts = extra.map((x) => `Candidate ${d} also appears in ${list(x.out)}, so ${unitName(x.u)} has ${x.out.length + 2} cells with ${d}, not two.`);
        msgs.push(`As a ${o}-based X-wing: ${parts.join(' ')}`);
      }
      if (msgs.length === 2) results.push(fail('x-wing', msgs, bestScore));
    }
    return best(results, 'x-wing', '');
  },
};

// ---------- Skyscraper ----------
function skyscraperAttempt(b: Board, o: Orient, d: number, cells: number[]): CheckResult {
  const ls = [...new Set(cells.map((c) => lineIdx(o, c)))];
  const label = `As a ${o}-based skyscraper`;
  if (ls.length !== 2 || ls.some((l) => cells.filter((c) => lineIdx(o, c) === l).length !== 2)) {
    return fail('skyscraper', [`${label}: the 4 cells must be 2 in one ${o} and 2 in another.`], 0.1);
  }
  const pairs = ls.map((l) => cells.filter((c) => lineIdx(o, c) === l));
  const extra = ls.map((l) => ({ u: lines(o)[l], out: spotsIn(b, lines(o)[l], d).filter((c) => !cells.includes(c)) })).filter((x) => x.out.length);
  const failures = extra.map((x) => `Candidate ${d} also appears in ${list(x.out)}, so ${unitName(x.u)} has ${x.out.length + 2} cells with ${d}, not two.`);
  const shared = pairs[0].filter((a) => pairs[1].some((c) => crossIdx(o, c) === crossIdx(o, a)));
  const cross = o === 'row' ? 'column' : 'row';
  if (shared.length === 2) failures.push(`Both ends line up in the same ${cross}s. That's an X-wing, not a skyscraper.`);
  else if (shared.length === 0) failures.push(`No end of one ${o} lines up with an end of the other in a shared ${cross}. A skyscraper needs one aligned end (the base).`);
  if (failures.length) return fail('skyscraper', failures.map((f, i) => (i === 0 ? `${label}: ${f}` : f)), 0.4 + 0.5 / (1 + failures.length));
  const baseA = shared[0];
  const baseB = pairs[1].find((c) => crossIdx(o, c) === crossIdx(o, baseA))!;
  const tops = [pairs[0].find((c) => c !== baseA)!, pairs[1].find((c) => c !== baseB)!];
  const elims = seenByAll(b, tops, d).filter((c) => !cells.includes(c)).map((cell) => ({ cell, digit: d }));
  return pass('skyscraper', {
    technique: 'skyscraper', name: 'Skyscraper', digits: [d], cells, elims, places: [],
    explanation: `${unitName(lines(o)[ls[0]])} and ${unitName(lines(o)[ls[1]])} each have ${d} in exactly two cells. ` +
      `Their bases ${list([baseA, baseB])} share a ${cross}, so only one of them can be ${d}. That means at least one of the tops, ${list(tops)}, is ${d}. ` +
      `Any cell that sees both tops can't be ${d}` + (elims.length ? `: remove ${d} from ${list(elims.map((e) => e.cell))}.` : '.'),
  });
}

export const skyscraper: Technique = {
  id: 'skyscraper', name: 'Skyscraper',
  find(b) {
    const out: Instance[] = [];
    for (const o of ['row', 'column'] as Orient[]) for (let d = 1; d <= 9; d++) {
      const twos = lines(o).map((u) => spotsIn(b, u, d)).filter((s) => s.length === 2);
      for (let i = 0; i < twos.length; i++) for (let j = i + 1; j < twos.length; j++) {
        const r = skyscraperAttempt(b, o, d, [...twos[i], ...twos[j]].sort((x, y) => x - y));
        if (r.ok && r.instance!.elims.length) out.push(r.instance!);
      }
    }
    return out;
  },
  check(b, cells) {
    const bad = selectCount('skyscraper', 'skyscraper', cells, 4);
    if (bad) return bad;
    const common = digitsOf(cells.reduce((a, c) => a & b.cands[c], 511));
    if (!common.length) return fail('skyscraper', [`No candidate appears in all four cells (${list(cells)}).`], 0.2);
    return best(common.flatMap((d) => (['row', 'column'] as Orient[]).map((o) => skyscraperAttempt(b, o, d, cells))), 'skyscraper', '');
  },
};
