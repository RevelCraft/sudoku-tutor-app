// App settings, saved separately from the game.
export interface Settings { mistakes: boolean }
const KEY = 'sudoku.v1.settings';
const DEFAULTS: Settings = { mistakes: false };

export function loadSettings(): Settings {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { ...DEFAULTS }; }
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ }
}
