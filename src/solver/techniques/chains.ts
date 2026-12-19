// Single-digit chains: Simple Coloring and X-Chains.
import type { Board, Instance, Link, Technique } from '../types';
import { UNITS, has, list, sees, seenByAll, unitName, digitsOf } from '../util';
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
