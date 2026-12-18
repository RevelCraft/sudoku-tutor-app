// Phase 1 test puzzles. Difficulty labels are rough until the Phase 2 solver rates them.
export interface Puzzle { id: string; name: string; grid: string }

export const PUZZLES: Puzzle[] = [
  { id: 'p1', name: 'Easy', grid: '530070000600195000098000060800060003400803001700020006060000280000419005000080079' },
  { id: 'p2', name: 'Medium', grid: '003020600900305001001806400008102900700000008006708200002609500800203009005010300' },
  { id: 'p3', name: 'Hard', grid: '..53.....8......2..7..1.5..4....53...1..7...6..32...8..6.5....9..4....3......97..' },
  { id: 'p4', name: 'Expert', grid: '1....7.9..3..2...8..96..5....53..9...1..8...26....4...3......1..4......7..7...3..' },
];
