// Technique library text. One entry per solver technique.
import type { TechniqueId } from '../solver/types';

export interface Entry {
  id: TechniqueId;
  level: 'Easy' | 'Medium' | 'Hard' | 'Expert' | 'Extreme';
  summary: string;
  spot: string[];   // how to spot it, step by step
  why: string;      // why the elimination is safe
}

export const ENTRIES: Entry[] = [
  {
    id: 'naked-single', level: 'Easy',
    summary: 'A cell has only one candidate left. That digit is the answer for the cell.',
    spot: [
      'Look for a cell with one note.',
      'Without notes: pick an empty cell and list the digits already in its row, column, and box. If 8 different digits show up, the ninth goes in the cell.',
    ],
    why: 'Every other digit already appears somewhere the cell can see, so the last one is the only option.',
  },
  {
    id: 'hidden-single', level: 'Easy',
    summary: 'Inside one row, column, or box, a digit fits in only one cell. The cell may still show other candidates, which is why it hides.',
    spot: [
      'Pick a digit and one box.',
      'Cross out every cell in the box that already sees that digit in its row or column.',
      'If one empty cell is left, the digit goes there.',
      'Repeat for rows and columns. Boxes usually give the most.',
    ],
    why: 'Every row, column, and box needs each digit exactly once. With only one place left, the digit must go there.',
  },
  {
    id: 'pointing', level: 'Medium',
    summary: 'Inside a box, every candidate for a digit sits in the same row (or column). Remove that digit from the rest of that row outside the box. Pointing and box/line reduction are both called intersection removal.',
    spot: [
      'Pick a box and a digit with 2 or 3 candidates in it.',
      'Check whether those candidates line up in one row or one column.',
      'If they do, look along that line outside the box. Any candidate for the digit there can go.',
    ],
    why: 'The box needs the digit somewhere, and every option is on that line. So the line gets its copy of the digit inside this box, and no other cell on the line can have it.',
  },
  {
    id: 'box-line', level: 'Medium',
    summary: 'Inside a row (or column), every candidate for a digit sits in the same box. Remove that digit from the rest of that box. Pointing and box/line reduction are both called intersection removal.',
    spot: [
      'Pick a row or column and a digit with 2 or 3 candidates in it.',
      'Check whether those candidates all fall in one box.',
      'If they do, any other candidate for the digit in that box, off the line, can go.',
    ],
    why: 'The line needs the digit, and every option is in this box. So the box gets its copy from that line, and the box\'s other cells can\'t have it. It is the reverse of a pointing pair.',
  },
  {
    id: 'naked-pair', level: 'Hard',
    summary: 'Two cells in the same row, column, or box hold the same two candidates and nothing else. Remove those two digits from every other cell in that unit.',
    spot: [
      'Look for cells with exactly two notes.',
      'Find two in the same unit with the same pair, for example {3,8} and {3,8}.',
      'Remove 3 and 8 from the other cells of every unit the two cells share. If they share a row and a box, clear both.',
    ],
    why: 'The two cells must hold those two digits between them, in some order. That uses up both digits for the unit.',
  },
  {
    id: 'naked-triple', level: 'Hard',
    summary: 'Three cells in one unit whose candidates, combined, are only three digits. Remove those digits from the rest of the unit.',
    spot: [
      'Look for cells with 2 or 3 notes in the same unit.',
      'Find three whose notes together use only three digits. A cell does not need all three: {1,2}, {2,3}, {1,3} counts.',
      'Remove those three digits from the other cells of the unit.',
    ],
    why: 'Three cells, three digits. The cells must use up exactly those digits, so nothing else in the unit can have them.',
  },
  {
    id: 'hidden-pair', level: 'Hard',
    summary: 'In one unit, two digits can only go in the same two cells. Those cells must hold those two digits, so clear their other candidates.',
    spot: [
      'Pick a unit and count where each digit can go.',
      'Find two digits that each appear in exactly two cells, and the same two cells.',
      'Remove every other candidate from those two cells.',
    ],
    why: 'Both digits have to go somewhere in the unit, and only these two cells can take them. The cells have no room left for anything else.',
  },
  {
    id: 'hidden-triple', level: 'Hard',
    summary: 'In one unit, three digits can only go in the same three cells. Clear every other candidate from those cells.',
    spot: [
      'Pick a unit and note where each digit can go.',
      'Find three digits whose possible cells, combined, are the same three cells.',
      'Remove everything else from those three cells.',
    ],
    why: 'Three digits must fit into three cells, so the cells are full with those digits.',
  },
  {
    id: 'x-wing', level: 'Expert',
    summary: 'For one digit, two rows each have exactly two candidates, and they sit in the same two columns. Remove the digit from the rest of those two columns. It also works with rows and columns swapped.',
    spot: [
      'Pick a digit. Find rows where it has exactly two candidates.',
      'Look for two such rows whose candidates line up in the same two columns. The four cells form a rectangle.',
      'Remove the digit from every other cell in those two columns.',
    ],
    why: 'Each row needs the digit once, in one of its two cells. Either way, the digit lands on opposite corners of the rectangle, one in each column. Both columns are covered, so their other cells can\'t have it.',
  },
  {
    id: 'swordfish', level: 'Expert',
    summary: 'An X-wing on three lines. For one digit, three rows have it in only two or three spots, and all those spots fall in the same three columns. Remove the digit from the rest of those three columns. Works with rows and columns swapped.',
    spot: [
      'Pick a digit. Find rows where it has only two or three candidates.',
      'Look for three such rows whose candidates, taken together, use only three columns. A row doesn\'t need a spot in every column: 2-2-2 patterns count.',
      'Remove the digit from every other cell in those three columns.',
    ],
    why: 'Each of the three rows needs the digit once, and it can only go in the three columns. Three rows, three columns: the rows fill all three columns\' quota for the digit. No other cell in those columns can have it.',
  },
  {
    id: 'jellyfish', level: 'Extreme',
    summary: 'An X-wing on four lines. For one digit, four rows have it in two to four spots, all within the same four columns. Remove the digit from the rest of those columns. Rare: most boards solve another way first.',
    spot: [
      'Pick a digit. Find rows where it has two, three or four candidates.',
      'Look for four rows whose candidates together use only four columns.',
      'Remove the digit from every other cell in those four columns.',
      'Tip: once the digit is placed in 2 or more rows, every jellyfish comes with a smaller fish (an X-wing or swordfish) in the other direction that removes the same candidates. Look for that one first.',
    ],
    why: 'The same count as an X-wing. Four rows each need the digit once, inside four columns, so those four columns get their digit from these rows. The rest of each column is empty of it.',
  },
  {
    id: 'skyscraper', level: 'Expert',
    summary: 'For one digit, two rows each have exactly two candidates. One end of each lines up in the same column, the other ends do not. Remove the digit from any cell that sees both of the unaligned ends.',
    spot: [
      'Pick a digit. Find two rows where it has exactly two candidates.',
      'Check that one candidate in each row shares a column (the base) and the other two (the tops) do not.',
      'Find cells that see both tops. Remove the digit from them.',
      'Works the same with columns in place of rows.',
    ],
    why: 'The two bases share a column, so at most one of them holds the digit. If a base is empty, the top in that row must hold it. So at least one top holds the digit, and any cell that sees both tops can\'t.',
  },
  {
    id: 'xy-wing', level: 'Expert',
    summary: 'Three cells with two candidates each: a pivot {X,Y} and two pincers {X,Z} and {Y,Z}, each seeing the pivot. One pincer must be Z, so remove Z from cells that see both pincers.',
    spot: [
      'Look for cells with exactly two notes.',
      'Pick one as the pivot, say {4,7}.',
      'Find two cells it sees: one with 4 plus a third digit, one with 7 plus the same third digit, for example {4,2} and {7,2}.',
      'Remove 2 from any cell that sees both pincers.',
    ],
    why: 'If the pivot is X, the {X,Z} pincer becomes Z. If the pivot is Y, the {Y,Z} pincer becomes Z. Either way one pincer is Z, so a cell that sees both can\'t be Z.',
  },
  {
    id: 'xyz-wing', level: 'Expert',
    summary: 'Like an XY-wing, but the pivot has three candidates {X,Y,Z}. The pincers {X,Z} and {Y,Z} each see the pivot. One of the three cells must be Z, so remove Z from cells that see all three.',
    spot: [
      'Find a cell with exactly three notes, say {2,5,8}. That is the pivot.',
      'Find two cells it sees, each with two of its notes, sharing one digit: for example {2,8} and {5,8}. The shared digit is Z, here 8.',
      'Remove Z only from cells that see the pivot and both pincers. Usually that means cells in the pivot\'s box, in line with one pincer.',
    ],
    why: 'If the pivot is Z, it holds Z. If it\'s X, the {X,Z} pincer becomes Z. If it\'s Y, the {Y,Z} pincer becomes Z. One of the three always holds Z. Because the pivot itself can be Z, a target must see the pivot too, which is why XYZ-wings remove fewer candidates than XY-wings.',
  },
  {
    id: 'simple-coloring', level: 'Extreme',
    summary: 'For one digit, join every pair of cells that are the only two spots for it in a row, column or box. Color the chain in two alternating groups, A and B. One whole group holds the digit. A cell that sees both groups can\'t hold it, and a group that sees itself is false.',
    spot: [
      'Pick a digit. Find every row, column and box where it has exactly two spots. Each of those pairs is a strong link.',
      'Start at one strong link. Mark one cell A and the other B.',
      'Follow strong links out from each cell, swapping A and B at every step, until the chain runs out.',
      'Trap: find a cell outside the chain that sees an A cell and a B cell. Remove the digit from it.',
      'Wrap: if two A cells (or two B cells) share a row, column or box, that group is false. Remove the digit from every cell in it.',
    ],
    why: 'In a strong link, exactly one of the two cells holds the digit. Moving along the chain, true and false alternate, so either every A cell holds it or every B cell does. A cell that sees both groups sees the true one either way. Two cells of one group in the same unit can\'t both hold the digit, so that group can\'t be the true one.',
  },
  {
    id: 'x-chain', level: 'Extreme',
    summary: 'For one digit, build a chain that alternates strong and weak links and starts and ends on a strong link. One of the two ends must hold the digit, so any cell that sees both ends can\'t.',
    spot: [
      'Pick a digit. A strong link (=) is a pair of cells that are the only two spots for it in a row, column or box. A weak link (-) is any two cells with it that share a unit.',
      'Start on a strong link. From its far cell, jump along a weak link to a new cell, then take a strong link from there.',
      'Keep alternating: strong, weak, strong. Stop on a strong link.',
      'Find cells that see both ends of the chain. Remove the digit from them.',
      'A Skyscraper is the shortest X-chain: strong, weak, strong.',
    ],
    why: 'Suppose the first end is not the digit. Its strong link forces the next cell to hold it. A weak link then rules the digit out of the cell after that, and the next strong link forces it into the one after that. The flip continues to the far end. So if the first end is empty, the last end holds the digit. At least one end holds it, so a cell that sees both ends can\'t.',
  },
  {
    id: 'x-cycle', level: 'Extreme',
    summary: 'An X-chain that closes into a loop on one digit, with strong (=) and weak (-) links alternating. There are three cases. If the loop alternates all the way round, every weak link acts as strong. If it breaks at one cell, that cell either must be the digit or can\'t be.',
    spot: [
      'Pick a digit. Mark its strong links: pairs of cells that are the only two spots for it in a row, column or box.',
      'Build a chain as for an X-chain, strong, weak, strong, weak, and look for a way back to the starting cell.',
      'Continuous loop (even number of links, alternating everywhere): for each weak link, remove the digit from any other cell that sees both of its ends.',
      'Two strong links meet at one cell, with an odd number of links in all: that cell is the digit. Place it.',
      'Two weak links meet at one cell, with an odd number of links in all: that cell can\'t be the digit. Remove it.',
      'A strong link can always stand in for a weak one. A weak link can never stand in for a strong one.',
    ],
    why: 'Going round a continuous loop, the cells alternate between holding the digit and not, so each weak link has the digit at exactly one end. That makes it a strong link, and anything seeing both ends loses the digit. In a broken loop, assume the opposite at the break cell and follow the flips round: you arrive back at the break with a contradiction, so the assumption was false.',
  },
];

export const entryFor = (id: TechniqueId) => ENTRIES.find((e) => e.id === id)!;
