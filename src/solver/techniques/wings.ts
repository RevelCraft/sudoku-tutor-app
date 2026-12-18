import type { Board, CheckResult, Instance, Technique } from '../types';
import { PEERS, cellName, count, digitsOf, digitList, list, seenByAll, sees } from '../util';
import { best, fail, pass, selectCount } from './common';

function xyAttempt(b: Board, pivot: number, a: number, c: number): CheckResult {
  const failures: string[] = [];
  let score = 0.3;
  const notSeen = [a, c].filter((p) => !sees(pivot, p));
  if (notSeen.length) failures.push(`${cellName(pivot)} doesn't see ${list(notSeen)}, so it can't be the pivot. The pivot must share a row, column, or box with both pincers.`);
  else score += 0.3;
  const [P, A, C] = [pivot, a, c].map((x) => b.cands[x]);
  const [x, y] = digitsOf(P);
  const z = digitsOf(A & C & ~P);
  const shape = (A & P) && (C & P) && (A & P) !== (C & P) && z.length === 1 && (A | C | P) === (P | (1 << (z[0] - 1)));
  if (!shape) {
    failures.push(`With ${cellName(pivot)} as pivot {${x}${y}}, the pincers need {${x}z} and {${y}z} for one shared digit z. ` +
      `${cellName(a)} has {${digitsOf(A).join('')}} and ${cellName(c)} has {${digitsOf(C).join('')}}.`);
  } else score += 0.3;
  if (failures.length) return fail('xy-wing', failures, score);
  const elims = seenByAll(b, [a, c], z[0]).filter((k) => k !== pivot).map((cell) => ({ cell, digit: z[0] }));
  const r = pass('xy-wing', {
    technique: 'xy-wing', name: 'XY-Wing', digits: [x, y, z[0]], cells: [pivot, a, c], elims, places: [],
    explanation: `Pivot ${cellName(pivot)} is ${x} or ${y}. If it's ${digitsOf(A & P)[0]}, ${cellName(a)} becomes ${z[0]}. ` +
      `If it's ${digitsOf(C & P)[0]}, ${cellName(c)} becomes ${z[0]}. Either way one pincer is ${z[0]}, ` +
      `so any cell that sees both ${cellName(a)} and ${cellName(c)} can't be ${z[0]}` +
      (elims.length ? `: remove ${z[0]} from ${list(elims.map((e) => e.cell))}.` : '.'),
  });
  if (sees(a, c)) r.note = `The logic holds, but all three cells see each other, so this is really a naked triple. A true XY-wing has pincers that don't see each other.`;
  return r;
}

export const xyWing: Technique = {
  id: 'xy-wing', name: 'XY-Wing',
  find(b) {
    const out: Instance[] = [];
    for (let p = 0; p < 81; p++) {
      if (count(b.cands[p]) !== 2) continue;
      const wings = PEERS[p].filter((q) => count(b.cands[q]) === 2 && count(b.cands[q] & b.cands[p]) === 1);
      for (let i = 0; i < wings.length; i++) for (let j = i + 1; j < wings.length; j++) {
        if (sees(wings[i], wings[j])) continue; // all three see each other: that's a naked triple, not a wing
        const r = xyAttempt(b, p, wings[i], wings[j]);
        if (r.ok && r.instance!.elims.length) out.push(r.instance!);
      }
    }
    return out;
  },
  check(b, cells) {
    const bad = selectCount('xy-wing', 'XY-wing', cells, 3);
    if (bad) return bad;
    const notBi = cells.filter((c) => b.values[c] || count(b.cands[c]) !== 2);
    if (notBi.length) {
      const why = notBi.map((c) => b.values[c] ? `${cellName(c)} already holds ${b.values[c]}` : `${cellName(c)} has ${count(b.cands[c])} candidates (${digitList(digitsOf(b.cands[c]))})`);
      return fail('xy-wing', [`Every XY-wing cell needs exactly 2 candidates. ${why.join('; ')}.`], 0.2 * (3 - notBi.length) / 3);
    }
    return best(cells.map((p) => xyAttempt(b, p, ...(cells.filter((c) => c !== p) as [number, number]))), 'xy-wing', '');
  },
};
