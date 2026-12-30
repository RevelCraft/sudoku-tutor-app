// Single-digit chains: Simple Coloring and X-Chains.
import type { Board, Instance, Link, Technique } from '../types';
import { UNITS, cellName, has, list, sees, seenByAll, unitName, digitsOf } from '../util';
import { best, fail, pass } from './common';

/** Pairs of cells that are the only two spots for d in some row, column or box. */
function strongPairs(b: Board, d: number): [number, number][] {
  const seen = new Set<string>();
  const out: [number, number][] = [];
  for (const u of UNITS) {
    const s = u.cells.filter((c) => has(b.cands[c], d));
    if (s.length !== 2) continue;
    const k = `${s[0]},${s[1]}`;
    if (!seen.has(k)) { seen.add(k); out.push([s[0], s[1]]); }
  }
  return out;
}

/** The unit that makes a-b a strong link for d, for the explanation. */
function strongUnit(b: Board, a: number, c: number, d: number) {
  return UNITS.find((u) => u.cells.includes(a) && u.cells.includes(c) && u.cells.filter((x) => has(b.cands[x], d)).length === 2);
}

const isStrong = (b: Board, a: number, c: number, d: number) => !!strongUnit(b, a, c, d);

function adjacency(pairs: [number, number][]) {
  const adj = new Map<number, number[]>();
  for (const [a, c] of pairs) {
    adj.set(a, [...(adj.get(a) ?? []), c]);
    adj.set(c, [...(adj.get(c) ?? []), a]);
  }
  return adj;
}

// ---------- Simple Coloring ----------
interface Colored { cells: number[]; groups: number[]; links: Link[]; conflict: boolean }

/** Two-color the connected strong-link chains, using only `allowed` cells when given. */
function colorChains(b: Board, d: number, allowed?: number[]): Colored[] {
  const pairs = strongPairs(b, d).filter(([a, c]) => !allowed || (allowed.includes(a) && allowed.includes(c)));
  const adj = adjacency(pairs);
  const color = new Map<number, number>();
  const out: Colored[] = [];
  for (const start of adj.keys()) {
    if (color.has(start)) continue;
    const cells: number[] = [], groups: number[] = [];
    let conflict = false;
    color.set(start, 0);
    const queue = [start];
    while (queue.length) {
      const x = queue.shift()!;
      cells.push(x); groups.push(color.get(x)!);
      for (const y of adj.get(x)!) {
        if (!color.has(y)) { color.set(y, 1 - color.get(x)!); queue.push(y); }
        else if (color.get(y) === color.get(x)) conflict = true;
      }
    }
    const links = pairs.filter(([a]) => cells.includes(a)).map(([a, c]) => ({ a, b: c, strong: true }));
    out.push({ cells, groups, links, conflict });
  }
  return out;
}

function coloringInstance(b: Board, d: number, ch: Colored): Instance | null {
  const A = ch.cells.filter((_, i) => ch.groups[i] === 0), B = ch.cells.filter((_, i) => ch.groups[i] === 1);
  const base = {
    technique: 'simple-coloring' as const, name: 'Simple Coloring', digits: [d], cells: ch.cells, groups: ch.groups, links: ch.links, places: [],
  };
  const intro = `Each line joins two cells that are the only spots for ${d} in a row, column or box, so exactly one of them is ${d}. ` +
    `Color the chain in two groups. A: ${list(A)}. B: ${list(B)}. Every A cell is ${d}, or every B cell is ${d}. `;
  // Color wrap: two cells of one group see each other, so that group is false.
  for (const [grp, name] of [[A, 'A'], [B, 'B']] as const) {
    const clash = grp.flatMap((x, i) => grp.slice(i + 1).filter((y) => sees(x, y)).map((y) => [x, y]))[0];
    if (!clash) continue;
    const elims = grp.map((cell) => ({ cell, digit: d }));
    return { ...base, elims,
      explanation: intro + `${list(clash)} are both ${name} and see each other, so they can't both be ${d}. Group ${name} is false: remove ${d} from ${list(grp)}.` };
  }
  // Color trap: a cell that sees an A and a B can't be d.
  const trapped: { cell: number; a: number; b: number }[] = [];
  for (let i = 0; i < 81; i++) {
    if (ch.cells.includes(i) || !has(b.cands[i], d)) continue;
    const a = A.find((x) => sees(i, x)), c = B.find((x) => sees(i, x));
    if (a !== undefined && c !== undefined) trapped.push({ cell: i, a, b: c });
  }
  if (!trapped.length) return null;
  const ex = trapped[0];
  return { ...base, elims: trapped.map((t) => ({ cell: t.cell, digit: d })),
    explanation: intro + `${list([ex.cell])} sees ${list([ex.a])} (A) and ${list([ex.b])} (B). Whichever group is ${d}, one of those is ${d}, so ${list([ex.cell])} can't be. ` +
      (trapped.length > 1 ? `The same holds for ${list(trapped.slice(1).map((t) => t.cell))}. ` : '') +
      `Remove ${d} from ${list(trapped.map((t) => t.cell))}.` };
}

export const simpleColoring: Technique = {
  id: 'simple-coloring', name: 'Simple Coloring',
  find(b) {
    const out: Instance[] = [];
    for (let d = 1; d <= 9; d++) for (const ch of colorChains(b, d)) {
      if (ch.conflict || ch.cells.length < 3) continue;
      const inst = coloringInstance(b, d, ch);
      if (inst) out.push(inst);
    }
    return out;
  },
  check(b, cells) {
    if (cells.length < 3) return fail('simple-coloring', [`A coloring chain needs at least 3 cells. You selected ${cells.length}.`], 0);
    const common = digitsOf(cells.reduce((a, c) => a & b.cands[c], 511));
    if (!common.length) return fail('simple-coloring', [`No candidate appears in all ${cells.length} cells. A coloring chain follows one digit.`], 0.1);
    return best(common.map((d) => {
      const chains = colorChains(b, d, cells);
      const main = chains.reduce<Colored | null>((m, c) => (!m || c.cells.length > m.cells.length ? c : m), null);
      const loose = cells.filter((c) => !main || !main.cells.includes(c));
      if (loose.length) {
        return fail('simple-coloring', [`With ${d}: ${list(loose)} ${loose.length === 1 ? 'has' : 'have'} no strong link to the rest of the chain. ` +
          `A strong link means the two cells are the only spots for ${d} in a row, column or box.`], 0.3 + 0.6 * ((cells.length - loose.length) / cells.length));
      }
      if (main!.conflict) return fail('simple-coloring', [`With ${d}: the chain loops back so that two linked cells get the same color. Check your notes for ${d}.`], 0.5);
      const inst = coloringInstance(b, d, main!);
      return inst ? pass('simple-coloring', inst) : pass('simple-coloring', { ...coloringInstanceEmpty(d, main!) });
    }), 'simple-coloring', '');
  },
};

function coloringInstanceEmpty(d: number, ch: Colored): Instance {
  return { technique: 'simple-coloring', name: 'Simple Coloring', digits: [d], cells: ch.cells, groups: ch.groups, links: ch.links, elims: [], places: [],
    explanation: `The chain is valid, but no cell sees both colors and no color sees itself, so it removes no ${d}.` };
}

// ---------- X-Chain ----------
const MAX_LINKS = 7;

function xChainInstance(b: Board, d: number, path: number[]): Instance {
  const links: Link[] = path.slice(1).map((c, i) => ({ a: path[i], b: c, strong: i % 2 === 0 }));
  const [s, e] = [path[0], path[path.length - 1]];
  const elims = seenByAll(b, [s, e], d).filter((c) => !path.includes(c)).map((cell) => ({ cell, digit: d }));
  const chain = path.map((c, i) => list([c]) + (i < path.length - 1 ? (i % 2 === 0 ? ' = ' : ' - ') : '')).join('');
  const firstUnit = strongUnit(b, path[0], path[1], d);
  return {
    technique: 'x-chain', name: 'X-Chain', digits: [d], cells: path, links, elims, places: [],
    explanation: `Follow ${d} along ${chain}. An = link means the two cells are the only spots for ${d} in a row, column or box (here the first is ${firstUnit ? unitName(firstUnit) : 'a unit'}), so if one isn't ${d}, the other is. ` +
      `A - link means they share a unit, so if one is ${d}, the other isn't. ` +
      `Suppose ${list([s])} isn't ${d}. Then each step flips down the chain until ${list([e])} must be ${d}. So ${list([s])} or ${list([e])} is ${d}. ` +
      `Any cell that sees both can't be ${d}` + (elims.length ? `: remove ${d} from ${list(elims.map((x) => x.cell))}.` : '.'),
  };
}

export const xChain: Technique = {
  id: 'x-chain', name: 'X-Chain',
  find(b) {
    const out: Instance[] = [];
    const seen = new Set<string>();
    for (let d = 1; d <= 9; d++) {
      const adj = adjacency(strongPairs(b, d));
      const nodes = [...adj.keys()];
      const path: number[] = [];
      const walk = () => {
        if (out.length >= 40) return;
        const n = path.length - 1; // links so far
        if (n % 2 === 1 && n >= 3) {
          const [s, e] = [path[0], path[n]];
          const key = `${d}|${Math.min(s, e)},${Math.max(s, e)}`;
          // Every link strong: Simple Coloring already shows this chain, so skip the duplicate.
          const allStrong = path.slice(1).every((c, i) => i % 2 === 0 || isStrong(b, path[i], c, d));
          if (!seen.has(key) && !allStrong) {
            const inst = xChainInstance(b, d, path.slice());
            if (inst.elims.length) { seen.add(key); out.push(inst); }
          }
        }
        if (n >= MAX_LINKS) return;
        const last = path[n];
        // Odd link positions are weak: jump to any chain cell that shares a unit. Even positions are strong.
        const next = n % 2 === 0 ? adj.get(last)! : nodes.filter((c) => sees(last, c));
        for (const c of next) {
          if (path.includes(c)) continue;
          path.push(c); walk(); path.pop();
        }
      };
      for (const s of nodes) { path.length = 0; path.push(s); walk(); }
    }
    return out;
  },
  check(b, cells) {
    if (cells.length < 4) return fail('x-chain', [`An X-chain needs at least 4 cells: strong, weak, strong. You selected ${cells.length}.`], 0);
    if (cells.length % 2) return fail('x-chain', [`An X-chain has an even number of cells, so it starts and ends with a strong link. You selected ${cells.length}.`], 0.1);
    const common = digitsOf(cells.reduce((a, c) => a & b.cands[c], 511));
    if (!common.length) return fail('x-chain', [`No candidate appears in all ${cells.length} cells. An X-chain follows one digit.`], 0.1);
    return best(common.map((d) => {
      let longest = 1;
      let found: number[] | null = null;
      const path: number[] = [];
      const walk = () => {
        if (found) return;
        longest = Math.max(longest, path.length);
        if (path.length === cells.length) { found = path.slice(); return; }
        const last = path[path.length - 1], strong = (path.length - 1) % 2 === 0;
        for (const c of cells) {
          if (path.includes(c)) continue;
          if (strong ? !isStrong(b, last, c, d) : !sees(last, c)) continue;
          path.push(c); walk(); path.pop();
        }
      };
      for (const s of cells) { path.length = 0; path.push(s); walk(); if (found) break; }
      if (found) return pass('x-chain', xChainInstance(b, d, found));
      return fail('x-chain', [`With ${d}: these cells don't join into one chain that alternates strong and weak links. ` +
        `The longest run found covers ${longest} of ${cells.length} cells. Start and end on a strong link: two cells that are the only spots for ${d} in a row, column or box.`],
      0.2 + 0.7 * (longest / cells.length));
    }), 'x-chain', '');
  },
};

// ---------- X-Cycle (closed loops on one digit) ----------
// Links around the loop alternate strong (=) and weak (-). A strong link may stand in a weak spot.
// Continuous loop: every link alternates. Each weak link becomes strong, so cells that see both ends of a weak link lose d.
// Discontinuous loop: alternation breaks at one cell X. Two strong links at X: X is d. Two weak links at X: X is not d.
type CycleKind = 'continuous' | 'strong-break' | 'weak-break';
interface Cycle { kind: CycleKind; path: number[]; strong: boolean[] } // strong[i]: link path[i] -> path[i+1 mod n]

const MAX_CYCLE = 8;

function cycleInstance(b: Board, d: number, cy: Cycle): Instance {
  const { path, strong, kind } = cy;
  const n = path.length;
  const links: Link[] = path.map((a, i) => ({ a, b: path[(i + 1) % n], strong: strong[i] }));
  const loop = links.map((l) => `${cellName(l.a)}${l.strong ? '=' : '-'}`).join('') + cellName(path[0]);
  const base = { technique: 'x-cycle' as const, name: 'X-Cycle', digits: [d], cells: path.slice(), links };
  if (kind === 'continuous') {
    const elims = new Map<number, number>();
    links.forEach((l) => { if (!l.strong) for (const c of seenByAll(b, [l.a, l.b], d)) if (!path.includes(c)) elims.set(c, d); });
    const es = [...elims.keys()].sort((x, y) => x - y).map((cell) => ({ cell, digit: d }));
    return { ...base, elims: es, places: [],
      explanation: `For ${d}, the loop ${loop} alternates strong (=) and weak (-) links all the way round. ` +
        `Going round, the cells alternate between holding ${d} and not, so each weak link has exactly one ${d} at its ends. ` +
        `Any cell that sees both ends of a weak link can't be ${d}` + (es.length ? `: remove ${d} from ${list(es.map((e) => e.cell))}.` : '.') };
  }
  const x = path[0];
  if (kind === 'strong-break') {
    return { ...base, elims: [], places: [{ cell: x, digit: d }],
      explanation: `For ${d}, the loop ${loop} alternates everywhere except at ${cellName(x)}, where two strong links meet. ` +
        `If ${cellName(x)} were not ${d}, the first strong link would make its neighbor ${d}, and the flips around the loop would force the other neighbor to be empty, ` +
        `which breaks the second strong link. So ${cellName(x)} must be ${d}.` };
  }
  return { ...base, elims: [{ cell: x, digit: d }], places: [],
    explanation: `For ${d}, the loop ${loop} alternates everywhere except at ${cellName(x)}, where two weak links meet. ` +
      `If ${cellName(x)} were ${d}, both neighbors would lose ${d}, and the strong links around the loop would then force two ${d}s that see each other. ` +
      `So ${cellName(x)} can't be ${d}: remove it.` };
}

/** Every alternating loop through the given cells (all of them when `useAll`). */
function findCycles(b: Board, d: number, nodes: number[], useAll: boolean, cap = 60): Cycle[] {
  const out: Cycle[] = [];
  const seen = new Set<string>();
  const S = (a: number, c: number) => isStrong(b, a, c, d);
  const W = (a: number, c: number) => sees(a, c);
  const maxLen = useAll ? nodes.length : MAX_CYCLE;
  for (const x of nodes) for (const first of [true, false]) {
    const path = [x], strong: boolean[] = [];
    const dfs = () => {
      if (out.length >= cap) return;
      const last = path[path.length - 1];
      const want = strong.length % 2 === 0 ? first : !first; // type of the next link
      if (path.length >= 3 && (!useAll || path.length === nodes.length)) {
        // The closing link must have type `want` so the loop alternates at `last`.
        const ok = want ? S(last, x) : W(last, x);
        if (ok) {
          let kind: CycleKind | null = null;
          if (want !== first) kind = 'continuous';
          else if (want && first) kind = 'strong-break';
          else kind = 'weak-break';
          const key = kind + ':' + [...path].sort((a, c) => a - c).join(',') + (kind === 'continuous' ? '' : ':' + x);
          if (!seen.has(key)) { seen.add(key); out.push({ kind, path: path.slice(), strong: [...strong, want] }); }
        }
      }
      if (path.length >= maxLen) return;
      for (const y of nodes) {
        if (path.includes(y)) continue;
        if (want ? !S(last, y) : !W(last, y)) continue;
        path.push(y); strong.push(want); dfs(); path.pop(); strong.pop();
      }
    };
    dfs();
  }
  return out;
}

export const xCycle: Technique = {
  id: 'x-cycle', name: 'X-Cycle',
  find(b) {
    const out: Instance[] = [];
    for (let d = 1; d <= 9; d++) {
      const nodes = [...adjacency(strongPairs(b, d)).keys()].sort((a, c) => a - c);
      if (nodes.length < 4) continue;
      for (const cy of findCycles(b, d, nodes, false)) {
        // Shorter breaks are other techniques' work; keep loops of 4+ cells.
        if (cy.path.length < 4 || (cy.kind !== 'continuous' && cy.path.length < 5)) continue;
        const inst = cycleInstance(b, d, cy);
        if (inst.elims.length || inst.places.length) out.push(inst);
        if (out.length >= 40) return out;
      }
    }
    return out;
  },
  check(b, cells) {
    if (cells.length < 4) return fail('x-cycle', [`An X-cycle is a closed loop of at least 4 cells. You selected ${cells.length}.`], 0);
    if (cells.length > 12) return fail('x-cycle', [`That's ${cells.length} cells. Select only the cells in the loop.`], 0);
    const common = digitsOf(cells.reduce((a, c) => a & b.cands[c], 511));
    if (!common.length) return fail('x-cycle', [`No candidate appears in every selected cell (${list(cells)}).`], 0.1);
    const results = common.map((d) => {
      const cys = findCycles(b, d, cells, true, 20);
      if (!cys.length) {
        const loose = cells.filter((c) => !cells.some((o) => isStrong(b, c, o, d)));
        const why = loose.length
          ? `${list(loose)} ${loose.length === 1 ? 'has' : 'have'} no strong link on ${d} to another selected cell.`
          : `The cells can't be ordered into a loop where strong and weak links alternate.`;
        return fail('x-cycle', [`On ${d}: ${why}`], 0.5 - loose.length / (2 * cells.length));
      }
      const pick = cys.map((cy) => cycleInstance(b, d, cy)).sort((a, c) => (c.elims.length + c.places.length) - (a.elims.length + a.places.length))[0];
      return pass('x-cycle', pick);
    });
    return best(results, 'x-cycle', '');
  },
};
