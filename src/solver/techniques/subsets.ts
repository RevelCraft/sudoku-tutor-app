import type { Board, Instance, Technique, TechniqueId, CheckResult } from '../types';
import { cellName, combos, count, digitsOf, digitList, elimText, has, list, maskOf, sharedUnits, unitName, UNITS, where, dedupe, bit } from '../util';
import { best, fail, pass, selectCount } from './common';

const N_NAME: Record<number, string> = { 2: 'pair', 3: 'triple' };

// ---------- naked subsets ----------
function nakedInstance(b: Board, cells: number[], id: TechniqueId, name: string): Instance {
  const m = cells.reduce((a, c) => a | b.cands[c], 0);
  const ds = digitsOf(m);
  const units = sharedUnits(cells);
  const elims = [];
  const done = new Set<number>();
  for (const u of units) for (const c of u.cells) {
    if (cells.includes(c) || done.has(c) || b.values[c]) continue;
    done.add(c);
    for (const d of ds) if (has(b.cands[c], d)) elims.push({ cell: c, digit: d });
  }
  return {
    technique: id, name, digits: ds, cells, elims, places: [],
    explanation: `${list(cells)} together hold only ${digitList(ds)} in ${list(units.map(unitName))}. ` +
      `Those ${cells.length} digits must go in these ${cells.length} cells, so remove them from the rest of the ${units.length > 1 ? 'shared units' : units[0].type}` +
      (elims.length ? `: ${elimText(elims)}.` : '.'),
  };
}

function naked(n: number): Technique {
  const id = `naked-${N_NAME[n]}` as TechniqueId, name = `Naked ${N_NAME[n][0].toUpperCase()}${N_NAME[n].slice(1)}`;
  return {
    id, name,
    find(b) {
      const out: Instance[] = [];
      for (const u of UNITS) {
        const pool = u.cells.filter((c) => !b.values[c] && count(b.cands[c]) >= 2 && count(b.cands[c]) <= n);
        for (const cs of combos(pool, n)) {
          if (count(cs.reduce((a, c) => a | b.cands[c], 0)) !== n) continue;
          const inst = nakedInstance(b, cs, id, name);
          if (inst.elims.length) out.push(inst);
        }
      }
      return dedupe(out);
    },
    check(b, cells): CheckResult {
      const bad = selectCount(id, name.toLowerCase(), cells, n);
      if (bad) return bad;
      const filled = cells.filter((c) => b.values[c]);
      if (filled.length) return fail(id, [`${list(filled)} already ${filled.length > 1 ? 'hold digits' : `holds ${b.values[filled[0]]}`}. Every cell in a ${name.toLowerCase()} must be empty.`], 0);
      const failures: string[] = [];
      let score = 0;
      if (!sharedUnits(cells).length) failures.push(`${list(cells)} don't share a row, column, or box.`); else score += 0.4;
      const ds = digitsOf(cells.reduce((a, c) => a | b.cands[c], 0));
      if (ds.length !== n) {
        const detail = cells.map((c) => `${cellName(c)} has ${digitList(digitsOf(b.cands[c]))}`).join('; ');
        failures.push(`Together these cells hold ${ds.length} different candidates (${digitList(ds)}). A naked ${N_NAME[n]} needs exactly ${n}. ${detail}.`);
        score += 0.6 * Math.max(0, 1 - (ds.length - n) / 4);
      } else score += 0.6;
      if (failures.length) return fail(id, failures, score);
      return pass(id, nakedInstance(b, cells, id, name));
    },
  };
}

// ---------- hidden subsets ----------
/** "2 and 8 from r4c5, and 3, 5 and 9 from r6c5" */
function byCell(elims: { cell: number; digit: number }[]): string {
  const cells = [...new Set(elims.map((e) => e.cell))];
  const parts = cells.map((c) => `${digitList(elims.filter((e) => e.cell === c).map((e) => e.digit))} from ${cellName(c)}`);
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}` : parts[0];
}
function hiddenInstance(b: Board, unitIdx: number, cells: number[], ds: number[], id: TechniqueId, name: string): Instance {
  const u = UNITS[unitIdx];
  const keep = maskOf(ds);
  const elims = [];
  for (const c of cells) for (const d of digitsOf(b.cands[c] & ~keep)) elims.push({ cell: c, digit: d });
  return {
    technique: id, name, digits: ds, cells, elims, places: [],
    explanation: `In ${unitName(u)}, ${digitList(ds)} can only go in ${list(cells)}. ` +
      `Those cells must hold ${digitList(ds)}, so their other candidates go` + (elims.length ? `: remove ${byCell(elims)}.` : '.'),
  };
}

function hidden(n: number): Technique {
  const id = `hidden-${N_NAME[n]}` as TechniqueId, name = `Hidden ${N_NAME[n][0].toUpperCase()}${N_NAME[n].slice(1)}`;
  return {
    id, name,
    find(b) {
      const out: Instance[] = [];
      UNITS.forEach((u, ui) => {
        const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => { const k = where(b, u.cells, d).length; return k >= 2 && k <= n; });
        for (const ds of combos(digits, n)) {
          const cells = [...new Set(ds.flatMap((d) => where(b, u.cells, d)))];
          if (cells.length !== n) continue;
          const inst = hiddenInstance(b, ui, cells.sort((a, c) => a - c), ds, id, name);
          if (inst.elims.length) out.push(inst);
        }
      });
      return dedupe(out);
    },
    check(b, cells) {
      const bad = selectCount(id, name.toLowerCase(), cells, n);
      if (bad) return bad;
      const filled = cells.filter((c) => b.values[c]);
      if (filled.length) return fail(id, [`${list(filled)} already ${filled.length > 1 ? 'hold digits' : `holds ${b.values[filled[0]]}`}.`], 0);
      const units = sharedUnits(cells);
      if (!units.length) return fail(id, [`${list(cells)} don't share a row, column, or box.`], 0);
      const results: CheckResult[] = units.map((u) => {
        const ui = UNITS.indexOf(u);
        const inSel = digitsOf(cells.reduce((a, c) => a | b.cands[c], 0));
        const confined = inSel.filter((d) => where(b, u.cells, d).every((c) => cells.includes(c)));
        if (confined.length === n) return pass(id, hiddenInstance(b, ui, cells, confined, id, name));
        const leaks = inSel.filter((d) => !confined.includes(d))
          .map((d) => ({ d, out: where(b, u.cells, d).filter((c) => !cells.includes(c)) }))
          .sort((a, c) => a.out.length - c.out.length).slice(0, 2);
        const head = confined.length
          ? `In ${unitName(u)}, only ${digitList(confined)} ${confined.length > 1 ? 'are' : 'is'} confined to these cells. A hidden ${N_NAME[n]} needs ${n} digits that appear nowhere else in the ${u.type}.`
          : `In ${unitName(u)}, none of these cells' digits is confined to them. A hidden ${N_NAME[n]} needs ${n} digits that appear nowhere else in the ${u.type}.`;
        const tail = leaks.map((l) => `${l.d} also appears in ${list(l.out)}`).join('; ');
        return fail(id, [`${head} ${tail ? tail + '.' : ''}`.trim()], 0.3 + 0.7 * (confined.length / n));
      });
      return best(results, id, '');
    },
  };
}

export const nakedPair = naked(2);
export const nakedTriple = naked(3);
export const hiddenPair = hidden(2);
export const hiddenTriple = hidden(3);
export { bit };
