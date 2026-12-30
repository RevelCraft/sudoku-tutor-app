// Technique library: a full-screen page over the game. Reads nothing from the game.
import { ENTRIES, entryFor } from '../library/content';
import { EXAMPLES, type Example } from '../library/examples';
import { techniqueById } from '../solver';
import type { Instance, TechniqueId } from '../solver/types';
import { has } from '../solver/util';

// Techniques about one digit: the example shows only that digit's candidates.
const ONE_DIGIT: TechniqueId[] = ['hidden-single', 'pointing', 'box-line', 'x-wing', 'swordfish', 'jellyfish', 'skyscraper', 'simple-coloring', 'x-chain', 'x-cycle'];

// Capitalize the first letter, but leave cell names like r7c7 as they are.
const cap = (s: string) => (/^r\dc\d/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));

let root: HTMLDivElement | null = null;

export function openLibrary(id?: TechniqueId) {
  if (!root) {
    root = document.createElement('div');
    root.className = 'lib';
    document.body.appendChild(root);
  }
  if (id) showEntry(id); else showIndex();
}

function close() { root?.remove(); root = null; }

function shell(title: string, body: string, back: boolean) {
  root!.innerHTML = `<div class="lib-inner">
    <header class="lib-head">
      ${back ? '<button class="lib-nav" data-back>‹ All techniques</button>' : '<span></span>'}
      <button class="lib-nav" data-close>Done</button>
    </header>
    <h1>${title}</h1>${body}</div>`;
  root!.scrollTop = 0;
  root!.querySelector<HTMLButtonElement>('[data-close]')!.onclick = close;
  root!.querySelector<HTMLButtonElement>('[data-back]')?.addEventListener('click', showIndex);
}

function showIndex() {
  const levels = ['Easy', 'Medium', 'Hard', 'Expert', 'Extreme'] as const;
  const body = levels.map((lv) => `<div class="lib-sect">${lv}</div>` +
    ENTRIES.filter((e) => e.level === lv).map((e) =>
      `<button class="lib-row" data-id="${e.id}"><b>${techniqueById(e.id).name}</b><span>${esc(e.summary)}</span></button>`).join('')).join('');
  shell('Technique library', body, false);
  root!.querySelectorAll<HTMLButtonElement>('[data-id]').forEach((b) => b.onclick = () => showEntry(b.dataset.id as TechniqueId));
}

function showEntry(id: TechniqueId) {
  const e = entryFor(id), ex = EXAMPLES[id];
  const t = techniqueById(id);
  const board = { values: [...ex.values].map(Number), cands: ex.cands };
  const inst = t.check(board, ex.cells).instance;
  const body = `
    <div class="lib-level">${e.level}</div>
    <p class="lib-sum">${esc(e.summary)}</p>
    <h2>How to spot it</h2>
    <ol>${e.spot.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    <h2>Why it works</h2>
    <p>${esc(e.why)}</p>
    <h2>Example</h2>
    ${mini(id, ex, inst)}
    <p class="lib-cap">${ONE_DIGIT.includes(id) ? `Only candidate ${ex.digits[0]} is shown. ` : ''}${inst?.links ? `Solid line: strong link. ${inst.links.some((l) => !l.strong) ? 'Dashed line: weak link. ' : ''}${inst.groups ? 'Orange: group A. Teal: group B. ' : ''}` : ''}Outlined: the pattern. Red slash: what it removes.${ex.places.length ? ' Green: the digit it places.' : ''}</p>
    ${inst ? `<p>${esc(cap(inst.explanation))}</p>` : ''}`;
  shell(t.name, body, true);
}

function mini(id: TechniqueId, ex: Example, inst?: Instance): string {
  const focus = ONE_DIGIT.includes(id) ? ex.digits[0] : 0;
  const showNotes = new Set([...ex.cells, ...ex.elims.map((x) => x.cell)]);
  let h = '<div class="mini">';
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9), c = i % 9;
    const cls = ['mc'];
    if (c % 3 === 2 && c < 8) cls.push('bc');
    if (r % 3 === 2 && r < 8) cls.push('bb');
    if (ex.cells.includes(i)) cls.push('tp');
    const gi = inst?.groups ? inst.cells.indexOf(i) : -1;
    if (gi >= 0) cls.push(inst!.groups![gi] ? 'cb' : 'ca');
    const v = +ex.values[i];
    let inner = '';
    if (v) inner = `<span class="mv">${v}</span>`;
    else {
      const place = ex.places.find((p) => p.cell === i);
      const elims = ex.elims.filter((x) => x.cell === i).map((x) => x.digit);
      if (focus) {
        // One-digit view: the digit centered and readable, not in its small note slot.
        const k = elims.includes(focus) ? ' x' : place?.digit === focus ? ' ok' : '';
        if (has(ex.cands[i], focus)) inner = `<span class="mf${k}">${focus}</span>`;
      } else if (showNotes.has(i)) {
        inner = '<div class="mn">';
        for (let d = 1; d <= 9; d++) {
          const on = has(ex.cands[i], d);
          const k = elims.includes(d) ? ' x' : place?.digit === d ? ' ok' : '';
          inner += `<i class="${k.trim()}">${on ? d : ''}</i>`;
        }
        inner += '</div>';
      }
    }
    h += `<div class="${cls.join(' ')}">${inner}</div>`;
  }
  h += '</div>';
  if (!inst?.links) return h;
  // Chain lines between cell centers (the one-digit view centers the digit).
  const ctr = (i: number) => [(i % 9) + 0.5, Math.floor(i / 9) + 0.5];
  const lines = inst.links.map((l) => {
    const [a1, b1] = ctr(l.a), [a2, b2] = ctr(l.b);
    // Stop short of each digit so it stays readable.
    const len = Math.hypot(a2 - a1, b2 - b1), k = 0.3 / len;
    const [x1, y1, x2, y2] = [a1 + (a2 - a1) * k, b1 + (b2 - b1) * k, a2 - (a2 - a1) * k, b2 - (b2 - b1) * k];
    const at = `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`;
    return `<line ${at} class="halo"/><line ${at} class="${l.strong ? 'strong' : 'weak'}"/>`;
  }).join('');
  return `<div class="boardwrap">${h}<svg class="chain mini-chain" viewBox="0 0 9 9" preserveAspectRatio="none">${lines}</svg></div>`;
}
