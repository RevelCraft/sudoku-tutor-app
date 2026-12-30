export type TechniqueId =
  | 'naked-single' | 'hidden-single' | 'naked-pair' | 'naked-triple' | 'hidden-pair' | 'hidden-triple'
  | 'pointing' | 'box-line' | 'x-wing' | 'swordfish' | 'jellyfish' | 'skyscraper' | 'xy-wing' | 'xyz-wing' | 'simple-coloring' | 'x-chain' | 'x-cycle';

/** values: 81 digits (0 = empty). cands: 81 bitmasks (bit d-1 = candidate d); 0 for filled cells. */
export interface Board { values: number[]; cands: number[] }

export interface CellDigit { cell: number; digit: number }

export interface Instance {
  technique: TechniqueId;
  name: string;
  digits: number[];       // digits the pattern is about
  cells: number[];        // the cells that form the pattern
  elims: CellDigit[];     // candidates it removes
  places: CellDigit[];    // digits it places (singles)
  explanation: string;    // plain English, real cell names
  links?: Link[];         // chain techniques: lines to draw between cells
  groups?: number[];      // simple coloring: color group (0 = A, 1 = B) for each of `cells`, same order
}

/** strong: the digit has only these two spots in a row, column or box. weak: they share a unit, so not both. */
export interface Link { a: number; b: number; strong: boolean }

export interface CheckResult {
  ok: boolean;
  technique: TechniqueId;
  failures: string[];     // plain-English reasons it fails (empty when ok)
  note?: string;          // extra info, e.g. "valid but removes nothing"
  instance?: Instance;    // the instance when ok
  score: number;          // 0-1, how close the cells come to this pattern
}

export interface Technique {
  id: TechniqueId;
  name: string;
  find(b: Board): Instance[];
  check(b: Board, cells: number[]): CheckResult;
}
