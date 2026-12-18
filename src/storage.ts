import type { Game } from './core/board';
const KEY = 'sudoku.v1.game';

export function save(g: Game) {
  try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* storage full or blocked */ }
}

export function load(): Game | null {
  try {
    const g = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (g && g.values?.length === 81 && g.noteColor?.length === 729 && Array.isArray(g.history)) return g;
  } catch { /* corrupt save */ }
  return null;
}
