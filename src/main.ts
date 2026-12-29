import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import './style.css';
import {
  type Game, PEERS, newGame, placeDigit, toggleNote, erase, undo, setCellColor, setNoteColor,
  noteColorOf, hasNote, conflicts, clearAllColors, fillFrom, row, col, box,
} from './core/board';
import { PUZZLES } from './core/puzzles';
import { save, load } from './storage';
import { loadStats, recordSolve } from './stats';
import { loadSettings, saveSettings } from './settings';
import { solveBacktrack } from './solver/backtrack';
import { LEVELS, rate, techniqueName, type Target } from './generator/generate';
import SWORDFISH_BANK from './generator/swordfish-bank.json';
import type { FromWorker } from './generator/worker';
import { TECHNIQUES } from './solver';
import { initTutor, openTutor, closeTutor, onCellTap, tutorView } from './ui/tutor';

const COLORS = 6;
let game: Game = load() ?? start(PUZZLES[0].id);
let selected = -1;
let notesMode = false;
let colorMode = false;
let activeColor = 1; // 0 = clear
let locked = 0;
let lockMode = false; // digit-first mode stays on after a digit is finished
const settings = loadSettings();
let solCache: { key: string; grid: number[] } | null = null;
function solutionFor(givens: number[]): number[] {
  const key = givens.join('');
  if (!solCache || solCache.key !== key) solCache = { key, grid: solveBacktrack(givens) ?? givens };
  return solCache.grid;
}
      // digit-first mode: 0 = off, else the locked digit

function start(id: string): Game {
  const p = PUZZLES.find((x) => x.id === id)!;
  return newGame(p.id, p.name, p.grid.replace(/\./g, '0'));
}

// ---------- icons ----------
const ic = (d: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  undo: ic('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  erase: ic('<path d="m7 21-4.3-4.3a1 1 0 0 1 0-1.4l10-10a1 1 0 0 1 1.4 0l5.6 5.6a1 1 0 0 1 0 1.4L12 20.6"/><path d="M7 21h14"/><path d="m5.5 11.5 7 7"/>'),
  notes: ic('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>'),
  color: ic('<circle cx="13.5" cy="6.5" r="1.2"/><circle cx="17.5" cy="10.5" r="1.2"/><circle cx="8.5" cy="7.5" r="1.2"/><circle cx="6.5" cy="12.5" r="1.2"/><path d="M12 2a10 10 0 0 0 0 20c.9 0 1.7-.8 1.7-1.7 0-.4-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.8-1.7 1.7-1.7h2A5.6 5.6 0 0 0 22 11c0-5-4.5-9-10-9Z"/>'),
};

// ---------- layout ----------
const app = document.getElementById('app')!;
app.innerHTML = `
<div class="app">
  <header class="top">
    <div class="title">Sudoku · <b id="pname"></b></div>
    <div class="right"><span class="mcount" id="mcount" title="Mistakes">0</span><span class="timer" id="timer">0:00</span><button class="newbtn" id="tutor">Tutor</button><button class="newbtn" id="new">New</button><button class="gear" id="settings" aria-label="Settings"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg></button></div>
  </header>
  <div class="boardwrap"><div class="grid" id="grid"></div><svg class="chain" id="chain"></svg></div>
  <div class="controls">
    <button class="ctl" id="undo">${ICON.undo}<span class="lbl">Undo</span></button>
    <button class="ctl" id="erase">${ICON.erase}<span class="lbl">Erase</span></button>
    <button class="ctl" id="notes">${ICON.notes}<span class="badge" id="nbadge">OFF</span><span class="lbl">Notes</span></button>
    <button class="ctl" id="color">${ICON.color}<span class="lbl">Color</span></button>
  </div>
  <div class="tray hidden" id="tray"></div>
  <div class="trayhint hidden" id="trayhint">Tap a pencil mark to color it. Tap a selected cell again to color the whole cell. Double tap the empty circle to clear all colors.</div>
  <button class="autofill hidden" id="autofill">Autocomplete the last cells</button>
  <div class="pad" id="pad"></div>
  <section class="tutor" id="tpanel"></section>
</div>`;

const $ = (id: string) => document.getElementById(id)!;
const gridEl = $('grid'), padEl = $('pad'), trayEl = $('tray');

const cells: HTMLDivElement[] = [];
for (let i = 0; i < 81; i++) {
  const c = document.createElement('div');
  c.className = 'cell';
  c.dataset.i = String(i);
  gridEl.appendChild(c);
  cells.push(c);
}
for (let d = 1; d <= 9; d++) {
  const k = document.createElement('button');
  k.className = 'key'; k.dataset.d = String(d); k.textContent = String(d);
  padEl.appendChild(k);
}
for (let c = 1; c <= COLORS; c++) trayEl.insertAdjacentHTML('beforeend', `<button class="sw" data-c="${c}" style="background:var(--c${c})"></button>`);
trayEl.insertAdjacentHTML('beforeend', `<button class="sw clear" data-c="0" aria-label="Clear color"></button>`);

// ---------- chain lines (tutor) ----------
/** Pull both ends of a line in by r, so the line stops at the digit instead of covering it. */
function trim([x1, y1]: number[], [x2, y2]: number[], r: number) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, dx = (x2 - x1) / len * r, dy = (y2 - y1) / len * r;
  return [x1 + dx, y1 + dy, x2 - dx, y2 - dy];
}
const chainEl = document.getElementById('chain') as unknown as SVGSVGElement;
function drawChain() {
  const ch = tutorView.open ? tutorView.chain : null;
  if (!ch) { chainEl.innerHTML = ''; return; }
  const box0 = chainEl.getBoundingClientRect();
  chainEl.setAttribute('viewBox', `0 0 ${box0.width} ${box0.height}`);
  const cells = gridEl.querySelectorAll<HTMLElement>('.cell');
  // Point at the digit's note slot inside the cell, so lines join the notes themselves.
  const pt = (i: number) => {
    const r = cells[i].getBoundingClientRect(), k = ch.digit - 1;
    return [r.left - box0.left + r.width * ((k % 3) + 0.5) / 3, r.top - box0.top + r.height * (Math.floor(k / 3) + 0.5) / 3];
  };
  chainEl.innerHTML = ch.links.map((l) => {
    const [x1, y1, x2, y2] = trim(pt(l.a), pt(l.b), cells[0].getBoundingClientRect().width * 0.2);
    const at = `x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"`;
    // White halo underneath keeps digits readable where a line crosses them.
    return `<line ${at} class="halo"/><line ${at} class="${l.strong ? 'strong' : 'weak'}"/>`;
  }).join('');
}

// ---------- render ----------
function render() {
  const bad = conflicts(game.values);
  // Mistake warnings: also mark placed digits that don't match the solution.
  if (settings.mistakes) {
    const sol = solutionFor(game.givens);
    for (let i = 0; i < 81; i++) if (!game.givens[i] && game.values[i] && game.values[i] !== sol[i]) bad.add(i);
  }
  if (doneGame !== game) { doneGame = game; doneBefore = finished(game); } // new or restarted game
  gridEl.classList.toggle('won', game.solved);
  const counts = Array(10).fill(0);
  game.values.forEach((v) => counts[v]++);
  if (locked && counts[locked] >= 9) {
    // Digit finished: lock the next higher unfinished digit (wrapping to 1), keep the mode and notes setting.
    const next = [1, 2, 3, 4, 5, 6, 7, 8].map((k) => ((locked - 1 + k) % 9) + 1).find((d) => counts[d] < 9);
    locked = next ?? 0;
  }
  const sv = locked && !colorMode ? locked : selected >= 0 ? game.values[selected] : 0;

  for (let i = 0; i < 81; i++) {
    const el = cells[i];
    const v = game.values[i];
    const cls = ['cell'];
    if (col(i) % 3 === 2 && col(i) < 8) cls.push('bc');
    if (row(i) % 3 === 2 && row(i) < 8) cls.push('bb');
    const lockView = locked && !colorMode;
    if (lockView) {
      // Digit-first mode: only the locked digit is highlighted, not the last tapped cell.
      if (v === locked) cls.push('same');
    } else if (selected >= 0) {
      if (i === selected) cls.push('sel');
      else if (sv && v === sv) cls.push('same');
      else if (row(i) === row(selected) || col(i) === col(selected) || box(i) === box(selected)) cls.push('peer');
    }
    if (bad.has(i) && !game.givens[i]) cls.push('badcell');
    if (tutorView.open) {
      if (tutorView.pattern.includes(i)) cls.push('tp');
      if (tutorView.selection.includes(i)) cls.push('tsel');
      if (tutorView.flagged.includes(i)) cls.push('tflag');
      if (tutorView.focus === i) cls.push('tfocus');
      if (tutorView.chain?.a.includes(i)) cls.push('ca');
      if (tutorView.chain?.b.includes(i)) cls.push('cb');
    }
    el.className = cls.join(' ');

    let html = game.cellColor[i] ? `<div class="tint" style="background:var(--c${game.cellColor[i]})"></div>` : '';
    const elimHere = tutorView.open ? tutorView.elims.filter((e) => e.cell === i).map((e) => e.digit) : [];
    if (v) {
      html += `<span class="val${game.givens[i] ? ' given' : ''}${bad.has(i) ? ' bad' : ''}">${v}</span>`;
    } else if (game.notes[i] || elimHere.length) {
      html += '<div class="notes">';
      for (let d = 1; d <= 9; d++) {
        if (elimHere.includes(d)) { html += `<div class="n elim"><span>${d}</span></div>`; continue; }
        if (!hasNote(game, i, d)) { html += '<div class="n"></div>'; continue; }
        const nc = noteColorOf(game, i, d);
        // A note that a digit in the same row, column or box already rules out.
        const clash = PEERS[i].some((q) => game.values[q] === d);
        const cls2 = (nc ? 'n col' : sv === d ? 'n hit' : 'n') + (clash ? ' clash' : '');
        html += `<div class="${cls2}"><span${nc ? ` style="background:var(--c${nc})"` : ''}>${d}</span></div>`;
      }
      html += '</div>';
    }
    el.innerHTML = html;
  }

  padEl.querySelectorAll<HTMLButtonElement>('.key').forEach((k) => {
    const d = +k.dataset.d!;
    k.classList.toggle('done', counts[d] >= 9);
    k.disabled = counts[d] >= 9; // all 9 placed: the key can't be tapped or held
    k.classList.toggle('small', notesMode && !colorMode);
    k.classList.toggle('lock', d === locked && !colorMode);
  });
  padEl.classList.toggle('lockmode', lockMode && !locked && !colorMode);
  $('notes').classList.toggle('on', notesMode);
  $('nbadge').textContent = notesMode ? 'ON' : 'OFF';
  $('color').classList.toggle('on', colorMode);
  trayEl.classList.toggle('hidden', !colorMode);
  $('trayhint').classList.toggle('hidden', !colorMode);
  trayEl.querySelectorAll<HTMLButtonElement>('.sw').forEach((s) => s.classList.toggle('sel', +s.dataset.c! === activeColor));
  $('pname').textContent = game.name;
  document.querySelector('.app')!.classList.toggle('tutoring', tutorView.open);
  renderTimer();
  const m = game.mistakes ?? 0;
  $('mcount').textContent = `✕ ${m}`;
  $('mcount').setAttribute('aria-label', `${m} ${m === 1 ? 'mistake' : 'mistakes'}`);
  $('mcount').classList.toggle('some', m > 0);
  drawChain();
  // Offer autocomplete once 9 or fewer cells are empty and every placed digit is right.
  const empty = game.values.filter((v) => !v).length;
  const sol = empty && empty <= 9 && !game.solved ? solutionFor(game.givens) : null;
  const allRight = !!sol && game.values.every((v, i) => !v || v === sol[i]);
  $('autofill').classList.toggle('hidden', !allRight || tutorView.open);
  if (allRight) $('autofill').textContent = `Autocomplete the last ${empty === 1 ? 'cell' : `${empty} cells`}`;
}

function renderTimer() {
  const s = game.elapsed, h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  $('timer').textContent = (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(sec).padStart(2, '0')}`;
}

// Digits with all 9 placed, for the haptic buzz when one is finished.
const finished = (g: Game) => {
  const c = Array(10).fill(0);
  g.values.forEach((v) => c[v]++);
  return new Set([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => c[d] >= 9));
};
let doneGame: Game | null = null, doneBefore = new Set<number>();

function changed(did: boolean) {
  if (!did) return;
  const now = finished(game);
  const clash = conflicts(game.values);
  // Buzz only when the 9th copy is in and none of that digit clashes.
  const newlyDone = [...now].find((d) => !doneBefore.has(d) && !game.values.some((v, i) => v === d && clash.has(i)));
  doneBefore = now;
  save(game);
  render();
  if (game.solved && !game.recorded && game.level) {
    game.recorded = true;
    lastBest = recordSolve(game.level, game.elapsed, game.mistakes ?? 0);
    save(game);
  }
  if (game.solved) { navigator.vibrate?.([40, 60, 40, 60, 120]); celebrate(); }
  else if (newlyDone) { navigator.vibrate?.([35, 50, 35]); flashDigit(newlyDone); }
}

// Finished digit: its 9 cells pulse once.
function flashDigit(d: number) {
  gridEl.querySelectorAll<HTMLElement>('.cell').forEach((c, i) => {
    if (game.values[i] !== d) return;
    c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
    c.addEventListener('animationend', () => c.classList.remove('flash'), { once: true });
  });
}

// Solved: a wave sweeps the board from the top-left corner, then the result card opens.
function celebrate() {
  gridEl.querySelectorAll<HTMLElement>('.cell').forEach((c, i) => {
    c.style.animationDelay = `${(row(i) + col(i)) * 45}ms`;
    c.classList.add('wave');
    c.addEventListener('animationend', () => { c.classList.remove('wave'); c.style.animationDelay = ''; }, { once: true });
  });
  gridEl.classList.add('won'); // render keeps it in step with game.solved
  setTimeout(showSolved, 1300);
}

// ---------- input ----------
gridEl.addEventListener('click', (e) => {
  const el = (e.target as HTMLElement).closest<HTMLDivElement>('.cell');
  if (!el) return;
  const i = +el.dataset.i!;
  if (tutorView.open) { onCellTap(i); return; }
  const wasSelected = selected === i;
  selected = i;
  if (colorMode) {
    // Which 3x3 note slot was tapped?
    const r = el.getBoundingClientRect();
    const d = Math.min(2, Math.floor(((e.clientY - r.top) / r.height) * 3)) * 3 + Math.min(2, Math.floor(((e.clientX - r.left) / r.width) * 3)) + 1;
    if (!game.values[i] && hasNote(game, i, d)) changed(setNoteColor(game, i, d, activeColor));
    // Blank area: first tap selects, second tap colors the cell. Stops accidental cell coloring.
    else if (wasSelected) changed(setCellColor(game, i, activeColor));
  } else if (locked) {
    // Digit-first: tap a cell to enter the locked digit (or note). Same digit again removes it.
    if (notesMode) changed(toggleNote(game, i, locked));
    else if (game.values[i] === locked) changed(erase(game, i));
    else changed(place(i, locked));
  }
  render();
});

/** Place a digit and count it as a mistake if it isn't the answer. */
function place(i: number, d: number): boolean {
  const did = placeDigit(game, i, d);
  if (did && d !== solutionFor(game.givens)[i]) game.mistakes = (game.mistakes ?? 0) + 1;
  return did;
}

function digit(d: number) {
  if (selected < 0) return;
  if (colorMode) changed(setNoteColor(game, selected, d, activeColor));
  else if (notesMode) changed(toggleNote(game, selected, d));
  else changed(place(selected, d));
}

// Same digit again leaves digit-first mode; any other digit switches to it.
function setLock(d: number) {
  if (locked === d) { locked = 0; lockMode = false; }
  else { locked = d; lockMode = true; }
}

// Hold a number to lock it (digit-first mode). Tap: normal entry, or switch/unlock while locked.
const HOLD_MS = 450;
let holdTimer = 0, held = false;
padEl.addEventListener('pointerdown', (e) => {
  const k = (e.target as HTMLElement).closest<HTMLButtonElement>('.key');
  if (!k || k.disabled || colorMode) return;
  held = false;
  holdTimer = window.setTimeout(() => {
    held = true;
    const d = +k.dataset.d!;
    setLock(d);
    navigator.vibrate?.(15);
    render();
  }, HOLD_MS);
});
const cancelHold = () => clearTimeout(holdTimer);
padEl.addEventListener('pointerup', cancelHold);
padEl.addEventListener('pointerleave', cancelHold);
padEl.addEventListener('pointercancel', cancelHold);
padEl.addEventListener('contextmenu', (e) => e.preventDefault());
padEl.addEventListener('click', (e) => {
  const k = (e.target as HTMLElement).closest<HTMLButtonElement>('.key');
  if (!k) return;
  if (held) { held = false; return; }
  const d = +k.dataset.d!;
  if (lockMode && !colorMode) { setLock(d); render(); return; }
  digit(d);
});
trayEl.addEventListener('click', (e) => {
  const s = (e.target as HTMLElement).closest<HTMLButtonElement>('.sw');
  if (!s) return;
  const c = +s.dataset.c!;
  // Double tap the no-color button: clear every color on the board.
  const now = Date.now();
  if (c === 0 && now - lastClearTap < 400) {
    lastClearTap = 0;
    if (clearAllColors(game)) navigator.vibrate?.(20);
    changed(true);
    return;
  }
  lastClearTap = c === 0 ? now : 0;
  activeColor = c; render();
});
let lastClearTap = 0;
$('undo').onclick = () => changed(undo(game));
$('autofill').onclick = () => changed(fillFrom(game, solutionFor(game.givens)));
$('erase').onclick = () => {
  if (selected >= 0) changed(erase(game, selected));
};
$('notes').onclick = () => { notesMode = !notesMode; colorMode = false; render(); };
$('color').onclick = () => { colorMode = !colorMode; render(); };
$('new').onclick = showNew;
$('settings').onclick = showSettings;
$('tutor').onclick = () => { if (!tutorView.open) openTutor(); };
initTutor({ game: () => game, render, panel: $('tpanel') });

document.addEventListener('keydown', (e) => {
  if (document.querySelector('.overlay') || tutorView.open) return;
  if (e.key >= '1' && e.key <= '9') digit(+e.key);
  else if (e.key === 'Backspace' || e.key === 'Delete') $('erase').click();
  else if (e.key === 'n') $('notes').click();
  else if (e.key === 'c') $('color').click();
  else if (e.key === 'z' && (e.ctrlKey || e.metaKey)) $('undo').click();
  else if (e.key.startsWith('Arrow') && selected >= 0) {
    const r = row(selected), c = col(selected);
    const map: Record<string, number> = {
      ArrowUp: ((r + 8) % 9) * 9 + c, ArrowDown: ((r + 1) % 9) * 9 + c,
      ArrowLeft: r * 9 + (c + 8) % 9, ArrowRight: r * 9 + (c + 1) % 9,
    };
    selected = map[e.key]; render();
  } else return;
  e.preventDefault();
});

// ---------- sheets ----------
function overlay(html: string, center = false, closable = true) {
  const o = document.createElement('div');
  o.className = 'overlay' + (center ? ' center' : '');
  o.innerHTML = `<div class="sheet">${html}</div>`;
  if (closable) o.addEventListener('click', (e) => { if (e.target === o) o.remove(); });
  document.body.appendChild(o);
  return o;
}

// Jellyfish is too rare to generate on demand: tutor and library only.
const TECH_OPTIONS = TECHNIQUES.filter((t) => !t.id.endsWith('single') && t.id !== 'jellyfish');

function showNew() {
  const inProgress = !game.solved && game.history.length > 0;
  const o = overlay(`<h2>New game</h2><p>${inProgress ? 'This replaces your current game.' : 'Choose a level or a technique to practice.'}</p>
    ${game.history.length ? `<button class="opt" data-restart>Restart this puzzle<span>Clear your digits, notes and colors. Keeps the same puzzle.</span></button>` : ''}
    <div class="sect">Difficulty</div>
    ${LEVELS.map((l) => {
      const st = loadStats()[l.id];
      const best = st?.bestTime != null ? `<em>Best ${clock(st.bestTime)} · fewest mistakes ${st.fewestMistakes}</em>` : '';
      return `<button class="opt" data-level="${l.id}"><span class="opt-l">${l.name}${best}</span><span>${l.detail}</span></button>`;
    }).join('')}
    <div class="sect">Needs technique</div>
    <div class="chips">${TECH_OPTIONS.map((t) => `<button class="chip" data-tech="${t.id}">${t.name}</button>`).join('')}</div>
    <div class="sect">Test puzzles</div>
    <div class="chips">${PUZZLES.map((p) => `<button class="chip" data-id="${p.id}">${p.name}</button>`).join('')}</div>
    <button class="ghost" data-x>Cancel</button>`);
  o.querySelector('.sheet')!.classList.add('scroll');
  o.querySelectorAll<HTMLButtonElement>('[data-id]').forEach((b) => b.onclick = () => {
    game = start(b.dataset.id!); selected = -1; save(game); o.remove(); render();
  });
  o.querySelectorAll<HTMLButtonElement>('[data-level]').forEach((b) => b.onclick = () => {
    o.remove(); generateGame({ kind: 'level', level: b.dataset.level as never }, LEVELS.find((l) => l.id === b.dataset.level)!.name);
  });
  o.querySelectorAll<HTMLButtonElement>('[data-tech]').forEach((b) => b.onclick = () => {
    o.remove(); generateGame({ kind: 'technique', technique: b.dataset.tech as never }, techniqueName(b.dataset.tech as never));
  });
  o.querySelector<HTMLButtonElement>('[data-x]')!.onclick = () => o.remove();
  const r = o.querySelector<HTMLButtonElement>('[data-restart]');
  if (r) r.onclick = () => { o.remove(); confirmRestart(); };
}

function confirmRestart() {
  const o = overlay(`<h2>Restart puzzle?</h2><p>Your digits, notes, colors and timer reset. You can't undo this.</p>
    <button class="primary" data-yes>Restart</button><button class="ghost" data-x>Cancel</button>`, true);
  o.querySelector<HTMLButtonElement>('[data-x]')!.onclick = () => o.remove();
  o.querySelector<HTMLButtonElement>('[data-yes]')!.onclick = () => {
    const fresh = newGame(game.id, game.name, game.givens.join(''));
    if (game.used) fresh.used = game.used;
    if (game.level) fresh.level = game.level;
    game = fresh; selected = -1; locked = 0;
    if (tutorView.open) closeTutor();
    save(game); o.remove(); render();
  };
}

const TIME_LIMIT_MS = 60000;

function generateGame(target: Target, label: string) {
  // Swordfish puzzles take too long to find on a phone, so they come from a pre-built set.
  if (target.kind === 'technique' && target.technique === 'swordfish') {
    const pick = SWORDFISH_BANK[Math.floor(Math.random() * SWORDFISH_BANK.length)];
    game = newGame(pick, label, pick);
    game.used = rate([...pick].map(Number)).used;
    selected = -1; save(game); render();
    return;
  }
  const worker = new Worker(new URL('./generator/worker.ts', import.meta.url), { type: 'module' });
  const o = overlay(`<h2>Finding a puzzle</h2><p>${target.kind === 'level' ? `${label} difficulty` : `Needs ${label}`}</p>
    <div class="big" data-count>0</div><p class="small" data-status>puzzles checked</p>
    <button class="ghost" data-x>Cancel</button>`, true, false); // only Cancel closes it, so the worker always stops
  const stop = () => { worker.terminate(); o.remove(); };
  o.querySelector<HTMLButtonElement>('[data-x]')!.onclick = stop;
  worker.onmessage = (e: MessageEvent<FromWorker>) => {
    const m = e.data;
    if (m.type === 'progress') {
      o.querySelector('[data-count]')!.textContent = String(m.attempts);
      o.querySelector('[data-status]')!.textContent = `puzzles checked · ${Math.round(m.elapsedMs / 1000)}s`;
    } else if (m.type === 'found') {
      stop();
      game = newGame(m.givens.join(''), label, m.givens.join(''));
      game.used = m.used;
      if (m.level) game.level = m.level;
      selected = -1; save(game); render();
    } else {
      stop();
      const g = overlay(`<h2>Too rare</h2><p>No puzzle needing ${label} turned up in ${m.attempts} tries (${Math.round(m.elapsedMs / 1000)}s). This technique is rare in random puzzles. Try again, or practice a related one.</p>
        <button class="primary" data-n>Back</button>`, true);
      g.querySelector<HTMLButtonElement>('[data-n]')!.onclick = () => { g.remove(); showNew(); };
    }
  };
  worker.postMessage({ target, seed: (Math.random() * 2 ** 31) | 0, timeLimitMs: TIME_LIMIT_MS });
}

function showSettings() {
  const o = overlay(`<h2>Settings</h2>
    <label class="setting"><div><b>Mistake warnings</b><span>Mark a digit in red when it doesn't match the solution.</span></div>
      <input type="checkbox" class="switch" data-mistakes ${settings.mistakes ? 'checked' : ''}></label>
    <button class="ghost" data-x>Done</button>`);
  o.querySelector<HTMLInputElement>('[data-mistakes]')!.onchange = (e) => {
    settings.mistakes = (e.target as HTMLInputElement).checked; saveSettings(settings); render();
  };
  o.querySelector<HTMLButtonElement>('[data-x]')!.onclick = () => o.remove();
}

let lastBest: ReturnType<typeof recordSolve> | null = null;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const nMistakes = (n: number) => `${n} ${n === 1 ? 'mistake' : 'mistakes'}`;

/** Personal bests for this game's level, with what this solve improved. */
function bestsHtml(): string {
  if (!game.level) return '';
  const st = loadStats()[game.level];
  if (!st || st.bestTime === null) return '';
  const name = LEVELS.find((l) => l.id === game.level)?.name ?? game.level;
  const b = lastBest && lastBest.after.solved === st.solved ? lastBest.before : null; // this solve just counted
  const newTime = !!b && (b.bestTime === null || game.elapsed < b.bestTime) && st.solved > 1;
  const newMist = !!b && (b.fewestMistakes === null || (game.mistakes ?? 0) < b.fewestMistakes) && st.solved > 1;
  return `<div class="bests"><div class="bests-h">${name} personal bests · ${st.solved} solved</div>
    <div class="best-row"><span>Fastest</span><b>${clock(st.bestTime)}</b>${newTime ? '<i>New best</i>' : ''}</div>
    <div class="best-row"><span>Fewest mistakes</span><b>${st.fewestMistakes}</b>${newMist ? '<i>New best</i>' : ''}</div></div>`;
}

function showSolved() {
  const o = overlay(`<div class="check">✓</div><h2>Solved</h2><div class="big">${$('timer').textContent}</div><p>${game.name} · ${nMistakes(game.mistakes ?? 0)}</p>
    ${bestsHtml()}
    <button class="primary" data-n>New game</button><button class="ghost" data-x>View board</button>`, true);
  o.querySelector<HTMLButtonElement>('[data-n]')!.onclick = () => { o.remove(); showNew(); };
  o.querySelector<HTMLButtonElement>('[data-x]')!.onclick = () => o.remove();
}

// ---------- timer ----------
setInterval(() => {
  if (document.visibilityState !== 'visible' || game.solved || document.querySelector('.overlay')) return;
  game.elapsed++;
  renderTimer();
  if (game.elapsed % 5 === 0) save(game);
}, 1000);
document.addEventListener('visibilitychange', () => save(game));
window.addEventListener('pagehide', () => save(game));

// ---------- offline ----------
if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js');

render();
if (game.solved) showSolved();
window.addEventListener('resize', drawChain);
