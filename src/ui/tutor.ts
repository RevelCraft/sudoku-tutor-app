// Tutor mode. Reads the game, never changes it. Draws highlights through `tutorView`, which main.ts renders.
import type { Game } from '../core/board';
import { solveBacktrack } from '../solver/backtrack';
import { scan, checkIdea, type IdeaResult, type NoteIssue } from '../solver/assist';
import { techniqueById } from '../solver';
import type { CellDigit, Instance, Link, TechniqueId } from '../solver/types';
import { cellName } from '../solver/util';
import { openLibrary } from './library';

/** Techniques the tutor covers so far. Add ids here as they're tested. */
export const TUTOR_TECHS: TechniqueId[] = ['pointing', 'naked-pair', 'hidden-pair', 'x-wing', 'swordfish', 'jellyfish', 'skyscraper', 'xy-wing', 'xyz-wing', 'simple-coloring', 'x-chain', 'x-cycle'];

export interface TutorView {
  open: boolean; pattern: number[]; elims: CellDigit[]; selection: number[]; flagged: number[]; focus: number;
  chain: { digit: number; links: Link[]; a: number[]; b: number[] } | null; // chain lines and color groups to draw
}
export const tutorView: TutorView = { open: false, pattern: [], elims: [], selection: [], flagged: [], focus: -1, chain: null };

/** Chain lines and A/B groups for an instance, if it is a chain technique. */
export function chainOf(x: Instance | null | undefined): TutorView['chain'] {
  if (!x?.links) return null;
  const g = x.groups;
  return { digit: x.digits[0], links: x.links, a: g ? x.cells.filter((_, i) => g[i] === 0) : [], b: g ? x.cells.filter((_, i) => g[i] === 1) : [] };
}

interface Ctx { game: () => Game; render: () => void; panel: HTMLElement }
let ctx: Ctx;
let tab: 'scan' | 'check' = 'scan';
let pick: TechniqueId | 'unknown' = 'x-wing';
let solution: { id: string; grid: number[] } | null = null;
let active = -1; // index of expanded scan item

export function initTutor(c: Ctx) { ctx = c; }

const sol = () => {
  const g = ctx.game();
  if (!solution || solution.id !== g.id + g.givens.join('')) solution = { id: g.id + g.givens.join(''), grid: solveBacktrack(g.givens)! };
  return solution.grid;
};

// Capitalize the first letter, but leave cell names like r7c7 as they are.
const cap = (s: string) => (/^r\dc\d/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
/** Escape for HTML and capitalize the first letter. */
const esc = (s: string) => cap(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]!));
const learn = (id: TechniqueId) => `<span class="t-learn" role="button" data-learn="${id}">How ${techniqueById(id).name} works ›</span>`;
const clearMarks = () => { tutorView.chain = null; tutorView.pattern = []; tutorView.elims = []; tutorView.flagged = []; tutorView.focus = -1; };

export function openTutor() { tutorView.open = true; tab = 'check'; active = -1; tutorView.selection = []; clearMarks(); draw(); }
export function closeTutor() { tutorView.open = false; tutorView.selection = []; clearMarks(); ctx.render(); }

export function onCellTap(i: number) {
  if (tab !== 'check') return;
  const s = tutorView.selection;
  tutorView.selection = s.includes(i) ? s.filter((x) => x !== i) : [...s, i];
  clearMarks();
  lastResult = null;
  draw();
}

let lastResult: { kind: 'one'; r: IdeaResult } | { kind: 'unknown'; list: IdeaResult[] } | null = null;

function draw() {
  const p = ctx.panel;
  p.innerHTML = `
    <div class="t-head">
      <div class="t-tabs">
        <button class="t-tab${tab === 'scan' ? ' on' : ''}" data-tab="scan">Scan my board</button>
        <button class="t-tab${tab === 'check' ? ' on' : ''}" data-tab="check">Check my idea</button>
      </div>
      <div class="t-actions"><button class="t-close" data-lib>Library</button><button class="t-close" data-close aria-label="Close tutor">Done</button></div>
    </div>
    <div class="t-body">${tab === 'scan' ? scanHtml() : checkHtml()}</div>`;
  p.querySelectorAll<HTMLButtonElement>('[data-tab]').forEach((b) => b.onclick = () => {
    tab = b.dataset.tab as 'scan' | 'check'; active = -1; clearMarks(); lastResult = null; draw();
  });
  p.querySelector<HTMLButtonElement>('[data-close]')!.onclick = closeTutor;
  p.querySelector<HTMLButtonElement>('[data-lib]')!.onclick = () => openLibrary();
  p.querySelectorAll<HTMLElement>('[data-learn]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); openLibrary(b.dataset.learn as TechniqueId); });
  if (tab === 'scan') wireScan(); else wireCheck();
  ctx.render();
}

// ---------- scan ----------
let scanCache: { items: (Instance & { warning?: string })[]; issues: NoteIssue[]; fullOnly: Instance[]; simpler: number; filledIn: number } | null = null;

function runScan() {
  const g = ctx.game();
  const s = scan(g.values, g.notes, g.givens, sol());
  const mine = (x: Instance) => TUTOR_TECHS.includes(x.technique);
  const items = s.onNotes.filter(mine);
  const key = (x: Instance) => `${x.technique}|${x.digits}|${[...x.cells].sort()}`;
  const onNotesKeys = new Set(items.map(key));
  scanCache = {
    items,
    issues: s.issues.filter((i) => i.kind !== 'no-notes'),
    fullOnly: items.length ? [] : s.onFull.filter(mine).filter((x) => !onNotesKeys.has(key(x))),
    simpler: s.onNotes.filter((x) => !mine(x)).length,
    filledIn: s.filledIn.length,
  };
}

function itemHtml(x: Instance & { warning?: string }, idx: number) {
  const open = idx === active;
  return `<button class="t-item${open ? ' open' : ''}" data-item="${idx}">
    <div class="t-row"><b>${x.name}</b><span>${x.digits.length === 1 ? `digit ${x.digits[0]}` : `{${x.digits.join('')}}`} · ${x.cells.map(cellName).join(' ')}</span></div>
    ${open ? `<p>${esc(x.explanation)}</p>${x.warning ? `<p class="warn">${esc(x.warning)}</p>` : ''}${learn(x.technique)}` : ''}
  </button>`;
}

function scanHtml() {
  runScan();
  const c = scanCache!;
  tutorView.flagged = [...new Set(c.issues.map((i) => i.cell))];
  let h = '';
  if (c.issues.length) {
    h += `<div class="t-sect warn">Note problems (${c.issues.length})</div>`;
    h += `<div class="t-muted">Outlined in red on the board. Tap one to find it.</div>`;
    h += c.issues.map((i) => `<button class="t-issue${i.cell === tutorView.focus ? ' on' : ''}" data-cell="${i.cell}">${esc(i.text)}</button>`).join('');
  }
  if (c.filledIn > 0) h += `<div class="t-muted">${c.filledIn} empty ${c.filledIn === 1 ? 'cell has' : 'cells have'} no notes. I used their full candidates.</div>`;
  h += `<div class="t-sect">On your notes</div>`;
  h += c.items.length ? c.items.map(itemHtml).join('')
    : `<div class="t-muted">No ${TUTOR_TECHS.map((t) => techniqueById(t).name).join(', ')} on your notes right now.</div>`;
  if (c.fullOnly.length) {
    h += `<div class="t-sect">With all candidates filled in</div><div class="t-muted">These show up if every candidate is noted. Your notes may have already used them, or may be missing candidates.</div>`;
    h += c.fullOnly.map((x, k) => itemHtml(x, 1000 + k)).join('');
  }
  if (c.simpler) h += `<div class="t-muted">${c.simpler} simpler ${c.simpler === 1 ? 'move is' : 'moves are'} also available (singles, pairs, triples, box/line). The tutor doesn't cover those yet.</div>`;
  return h;
}

function wireScan() {
  const p = ctx.panel, c = scanCache!;
  p.querySelectorAll<HTMLButtonElement>('[data-item]').forEach((b) => b.onclick = () => {
    const idx = +b.dataset.item!;
    active = active === idx ? -1 : idx;
    const x = active < 0 ? null : active >= 1000 ? c.fullOnly[active - 1000] : c.items[active];
    tutorView.pattern = x?.cells ?? []; tutorView.elims = x?.elims ?? []; tutorView.chain = chainOf(x); tutorView.focus = -1;
    draw();
  });
  p.querySelectorAll<HTMLButtonElement>('[data-cell]').forEach((b) => b.onclick = () => {
    // Keep every problem outlined; fill the one being read.
    const cell = +b.dataset.cell!;
    tutorView.pattern = []; tutorView.elims = []; tutorView.chain = null; active = -1;
    tutorView.focus = tutorView.focus === cell ? -1 : cell;
    p.querySelectorAll('.t-item.open').forEach((el) => el.classList.remove('open'));
    p.querySelectorAll('.t-issue').forEach((el) => el.classList.toggle('on', +(el as HTMLElement).dataset.cell! === tutorView.focus));
    ctx.render();
  });
}

// ---------- check ----------
function resultHtml(r: IdeaResult, heading: string) {
  const name = techniqueById(r.technique).name;
  let h = `<div class="t-verdict ${r.ok ? 'yes' : 'no'}">${heading || (r.ok ? `Yes, this is a ${name}.` : `Not a ${name}.`)}</div>`;
  if (r.ok) h += `<p>${esc(r.instance!.explanation)}</p>`;
  else h += r.failures.map((f) => `<p>${esc(f)}</p>`).join('');
  if (r.note) h += `<p class="t-muted">${esc(r.note)}</p>`;
  if (r.diagnosis) h += `<p class="warn">${esc(r.diagnosis)}</p>`;
  return h + learn(r.technique);
}

function checkHtml() {
  const sel = tutorView.selection;
  let h = `<div class="t-muted">Tap cells on the board to select them. Then pick the technique you think you see.</div>
    <div class="t-sel">${sel.length ? sel.map(cellName).join(' ') : 'No cells selected'}${sel.length ? ' <button class="t-link" data-clear>Clear</button>' : ''}</div>
    <div class="chips">${TUTOR_TECHS.map((t) => `<button class="chip${pick === t ? ' on' : ''}" data-pick="${t}">${techniqueById(t).name}</button>`).join('')}
    <button class="chip${pick === 'unknown' ? ' on' : ''}" data-pick="unknown">I don't know the name</button></div>
    <button class="primary" data-check${sel.length ? '' : ' disabled'}>Check</button>`;
  if (lastResult?.kind === 'one') h += `<div class="t-result">${resultHtml(lastResult.r, '')}</div>`;
  if (lastResult?.kind === 'unknown' && lastResult.list.filter((r) => r.ok).length > 1) {
    // The same cells can form more than one valid pattern. Show each one.
    const oks = lastResult.list.filter((r) => r.ok);
    h += `<div class="t-result"><div class="t-verdict yes">These cells match ${oks.length} techniques.</div>` +
      oks.map((r) => `<div class="t-sub">${resultHtml(r, techniqueById(r.technique).name)}</div>`).join('') + '</div>';
  } else if (lastResult?.kind === 'unknown') {
    const [top, ...rest] = lastResult.list;
    const name = techniqueById(top.technique).name;
    h += `<div class="t-result">${resultHtml(top, top.ok ? `This is a ${name}.` : `Closest match: ${name}.`)}`;
    if (!top.ok && rest.length) h += `<div class="t-muted">Next closest: ${rest.slice(0, 2).map((r) => techniqueById(r.technique).name).join(', ')}.</div>`;
    h += '</div>';
  }
  return h;
}

function wireCheck() {
  const p = ctx.panel;
  p.querySelectorAll<HTMLButtonElement>('[data-pick]').forEach((b) => b.onclick = () => { pick = b.dataset.pick as never; lastResult = null; clearMarks(); draw(); });
  p.querySelector<HTMLButtonElement>('[data-clear]')?.addEventListener('click', () => { tutorView.selection = []; lastResult = null; clearMarks(); draw(); });
  p.querySelector<HTMLButtonElement>('[data-check]')!.onclick = () => {
    const g = ctx.game(), cells = tutorView.selection;
    if (pick === 'unknown') {
      const list = TUTOR_TECHS.map((t) => checkIdea(g.values, g.notes, sol(), cells, t))
        .sort((a, b) => Number(b.ok) - Number(a.ok) || b.score - a.score);
      // When several patterns hold, drop the ones that remove nothing (unless all of them do).
      const useful = list.filter((r) => r.ok && !r.note);
      lastResult = { kind: 'unknown', list: useful.length ? [...useful, ...list.filter((r) => !r.ok)] : list };
    } else lastResult = { kind: 'one', r: checkIdea(g.values, g.notes, sol(), cells, pick) };
    const shown = lastResult.kind === 'one' ? [lastResult.r] : lastResult.list.filter((r) => r.ok);
    tutorView.pattern = [...new Set(shown.filter((r) => r.ok).flatMap((r) => r.instance!.cells))];
    tutorView.elims = shown.filter((r) => r.ok).flatMap((r) => r.instance!.elims);
    tutorView.chain = chainOf(shown.find((r) => r.ok && r.instance!.links)?.instance);
    draw();
    p.querySelector('.t-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}
