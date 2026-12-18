// Locked candidates. Pointing: a digit in a box is confined to one row/column -> remove it from the rest of that line.
// Box/line reduction (claiming): a digit in a row/column is confined to one box -> remove it from the rest of that box.
import type { Board, CheckResult, Instance, Technique, TechniqueId } from '../types';
import { BOXES, COLS, ROWS, box, col, row, digitsOf, has, list, unitName, where, type Unit } from '../util';
import { best, fail, pass } from './common';

function make(b: Board, id: TechniqueId, source: Unit, target: Unit, d: number, cells: number[]): Instance {
  const elims = target.cells.filter((c) => !source.cells.includes(c) && has(b.cands[c], d)).map((cell) => ({ cell, digit: d }));
  const name = id === 'pointing' ? 'Pointing Pair' : 'Box/Line Reduction';
  const label = id === 'pointing' && cells.length === 3 ? 'Pointing Triple' : name;
  return {
    technique: id, name: label, digits: [d], cells, elims, places: [],
    explanation: `In ${unitName(source)}, ${d} can only go in ${list(cells)}, which ${cells.length === 2 ? 'both' : 'all'} sit in ${unitName(target)}. ` +
      `So ${d} must be in ${unitName(target)} inside ${unitName(source)}. Remove ${d} from the rest of ${unitName(target)}` +
      (elims.length ? `: ${list(elims.map((e) => e.cell))}.` : '.'),
  };
}

function lineOf(cells: number[]): Unit | null {
  if (cells.every((c) => row(c) === row(cells[0]))) return ROWS[row(cells[0])];
  if (cells.every((c) => col(c) === col(cells[0]))) return COLS[col(cells[0])];
  return null;
}

function finder(id: TechniqueId) {
  return (b: Board) => {
    const out: Instance[] = [];
    const sources = id === 'pointing' ? BOXES : [...ROWS, ...COLS];
    for (const s of sources) for (let d = 1; d <= 9; d++) {
      const spots = where(b, s.cells, d);
      if (spots.length < 2) continue;
      let target: Unit | null = null;
      if (id === 'pointing') target = lineOf(spots);
      else if (spots.every((c) => box(c) === box(spots[0]))) target = BOXES[box(spots[0])];
      if (!target) continue;
      const inst = make(b, id, s, target, d, spots);
      if (inst.elims.length) out.push(inst);
    }
    return out;
  };
}

function checker(id: TechniqueId, name: string) {
  return (b: Board, cells: number[]): CheckResult => {
    if (cells.length < 2 || cells.length > 3) return fail(id, [`A ${name.toLowerCase()} uses 2 or 3 cells. You selected ${cells.length}.`], 0);
    const failures: string[] = [];
    const sameBox = cells.every((c) => box(c) === box(cells[0]));
    const line = lineOf(cells);
    if (!sameBox) failures.push(`${list(cells)} are not all in one box.`);
    if (!line) failures.push(`${list(cells)} are not all in one row or column.`);
    if (failures.length) return fail(id, failures, sameBox || line ? 0.3 : 0);
    const common = digitsOf(cells.reduce((a, c) => a & b.cands[c], 511));
    if (!common.length) return fail(id, [`No candidate appears in all of ${list(cells)}.`], 0.3);
    const bx = BOXES[box(cells[0])];
    const [source, target] = id === 'pointing' ? [bx, line!] : [line!, bx];
    const results = common.map((d) => {
      const outside = where(b, source.cells, d).filter((c) => !cells.includes(c));
      if (!outside.length) return pass(id, make(b, id, source, target, d, cells));
      return fail(id, [`Candidate ${d} also appears in ${list(outside)} in ${unitName(source)}, outside your selected cells. ` +
        `For this pattern, every ${d} in ${unitName(source)} must sit in ${unitName(target)}.`], 0.5 + 0.4 / (1 + outside.length));
    });
    return best(results, id, '');
  };
}

export const pointing: Technique = { id: 'pointing', name: 'Pointing Pair', find: finder('pointing'), check: checker('pointing', 'Pointing Pair') };
export const boxLine: Technique = { id: 'box-line', name: 'Box/Line Reduction', find: finder('box-line'), check: checker('box-line', 'Box/Line Reduction') };
