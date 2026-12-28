import type { TranslationKey } from "../../../i18n";
import { dailyRng } from "../../../kit/daily";
import type { Rng } from "../../../kit/rng";
import { picturesForSize } from "./pictures";

export type Size = 5 | 10 | 15;
export type CellMark = "empty" | "filled" | "marked";
export type Grid = readonly CellMark[];
export type Knowledge = "unknown" | "filled" | "empty";
export type Clue = readonly number[];

export interface Picture {
  id: string;
  size: Size;
  nameKey: TranslationKey;
  bitmap: readonly string[];
}

export interface Puzzle {
  size: Size;
  clues: { rows: readonly Clue[]; columns: readonly Clue[] };
  solution: readonly boolean[];
}

export interface HintLine {
  type: "row" | "column";
  number: number;
  clue: Clue;
}

export type HintResult =
  | { kind: "reveal"; index: number; state: "filled" | "marked"; line: HintLine }
  | { kind: "contradiction"; line: HintLine }
  | { kind: "none" };

function blocksOf(clue: Clue): number[] {
  return clue.filter((n) => n > 0);
}

function runsOf(cells: readonly boolean[]): number[] {
  const runs: number[] = [];
  let run = 0;
  for (const cell of cells) {
    if (cell) {
      run += 1;
    } else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) runs.push(run);
  return runs.length === 0 ? [0] : runs;
}

export function cluesFor(
  solution: readonly boolean[],
  size: Size,
): { rows: Clue[]; columns: Clue[] } {
  if (solution.length !== size * size) {
    throw new RangeError(
      `Solution for size ${size} needs ${size * size} cells, got ${solution.length}`,
    );
  }
  const rows: Clue[] = [];
  for (let r = 0; r < size; r++) {
    rows.push(runsOf(solution.slice(r * size, r * size + size)));
  }
  const columns: Clue[] = [];
  for (let c = 0; c < size; c++) {
    const column: boolean[] = [];
    for (let r = 0; r < size; r++) column.push(solution[r * size + c]!);
    columns.push(runsOf(column));
  }
  return { rows, columns };
}

function placementsOf(
  length: number,
  blocks: readonly number[],
  states: readonly Knowledge[],
): number[] {
  const out: number[] = [];
  const minimum =
    blocks.reduce((sum, block) => sum + block, 0) + Math.max(0, blocks.length - 1);
  if (minimum > length) return out;

  const place = (pos: number, blockIndex: number, mask: number): void => {
    if (blockIndex === blocks.length) {
      for (let i = pos; i < length; i++) if (states[i] === "filled") return;
      out.push(mask);
      return;
    }
    const len = blocks[blockIndex]!;
    for (let start = pos; start + len <= length; start++) {
      if (start > pos && states[start - 1] === "filled") break;
      let fits = true;
      for (let i = start; i < start + len; i++) {
        if (states[i] === "empty") {
          fits = false;
          break;
        }
      }
      if (!fits) continue;
      if (start + len < length && states[start + len] === "filled") continue;
      let next = mask;
      for (let i = start; i < start + len; i++) next |= 1 << i;
      place(start + len + 1, blockIndex + 1, next);
    }
  };
  place(0, 0, 0);
  return out;
}

export function deduceLine(
  states: readonly Knowledge[],
  clue: Clue,
): Knowledge[] | null {
  const placements = placementsOf(states.length, blocksOf(clue), states);
  if (placements.length === 0) return null;

  let common = placements[0]!;
  let union = 0;
  for (const mask of placements) {
    common &= mask;
    union |= mask;
  }

  const result: Knowledge[] = [];
  for (let i = 0; i < states.length; i++) {
    const bit = 1 << i;
    if ((union & bit) === 0) result.push("empty");
    else if ((common & bit) !== 0) result.push("filled");
    else result.push("unknown");
  }
  return result;
}

interface LineNumber {
  type: "row" | "column";
  number: number;
}

interface Propagation {
  knowledge: Knowledge[];
  contradiction: LineNumber | null;
}

function rowStates(
  knowledge: readonly Knowledge[],
  size: Size,
  row: number,
): Knowledge[] {
  const out: Knowledge[] = [];
  for (let c = 0; c < size; c++) out.push(knowledge[row * size + c]!);
  return out;
}

function columnStates(
  knowledge: readonly Knowledge[],
  size: Size,
  column: number,
): Knowledge[] {
  const out: Knowledge[] = [];
  for (let r = 0; r < size; r++) out.push(knowledge[r * size + column]!);
  return out;
}

function propagate(
  size: Size,
  clues: Puzzle["clues"],
  initial: readonly Knowledge[],
): Propagation {
  const knowledge = [...initial];
  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < size; r++) {
      const deduced = deduceLine(rowStates(knowledge, size, r), clues.rows[r]!);
      if (!deduced) return { knowledge, contradiction: { type: "row", number: r } };
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        if (deduced[c] !== "unknown" && knowledge[idx] === "unknown") {
          knowledge[idx] = deduced[c]!;
          changed = true;
        }
      }
    }
    for (let c = 0; c < size; c++) {
      const deduced = deduceLine(
        columnStates(knowledge, size, c),
        clues.columns[c]!,
      );
      if (!deduced) return { knowledge, contradiction: { type: "column", number: c } };
      for (let r = 0; r < size; r++) {
        const idx = r * size + c;
        if (deduced[r] !== "unknown" && knowledge[idx] === "unknown") {
          knowledge[idx] = deduced[r]!;
          changed = true;
        }
      }
    }
  }
  return { knowledge, contradiction: null };
}

export function solveLineByLine(
  clues: Puzzle["clues"],
  size: Size,
): boolean[] | null {
  const initial = new Array<Knowledge>(size * size).fill("unknown");
  const { knowledge, contradiction } = propagate(size, clues, initial);
  if (contradiction || knowledge.some((cell) => cell === "unknown")) return null;
  return knowledge.map((cell) => cell === "filled");
}

export function countSolutions(
  clues: Puzzle["clues"],
  size: Size,
  limit = 2,
): number {
  const search = (initial: readonly Knowledge[]): number => {
    const { knowledge, contradiction } = propagate(size, clues, initial);
    if (contradiction) return 0;
    const pivot = knowledge.indexOf("unknown");
    if (pivot === -1) return 1;
    const filled = [...knowledge];
    filled[pivot] = "filled";
    const first = search(filled);
    if (first >= limit) return limit;
    const empty = [...knowledge];
    empty[pivot] = "empty";
    return Math.min(limit, first + search(empty));
  };
  return search(new Array<Knowledge>(size * size).fill("unknown"));
}

export function puzzleFromPicture(picture: Picture): Puzzle {
  const { size, bitmap } = picture;
  if (bitmap.length !== size) {
    throw new RangeError(
      `Picture "${picture.id}" needs ${size} rows, got ${bitmap.length}`,
    );
  }
  const solution: boolean[] = [];
  for (const row of bitmap) {
    if (row.length !== size) {
      throw new RangeError(
        `Picture "${picture.id}" rows must be ${size} cells wide, got ${row.length}`,
      );
    }
    for (const ch of row) {
      if (ch === "#") solution.push(true);
      else if (ch === ".") solution.push(false);
      else throw new RangeError(`Picture "${picture.id}" has an unknown cell "${ch}"`);
    }
  }
  return { size, clues: cluesFor(solution, size), solution };
}

export function pickPicture(size: Size, rng: Rng, avoidId?: string): Picture {
  const list = picturesForSize(size);
  const pool =
    avoidId === undefined ? list : list.filter((picture) => picture.id !== avoidId);
  return rng.pick(pool.length > 0 ? pool : list);
}

export function dailyPicture(date: Date): Picture {
  const list = picturesForSize(10);
  return list[dailyRng(date).int(list.length)]!;
}

function toKnowledge(cell: CellMark): Knowledge {
  if (cell === "filled") return "filled";
  if (cell === "marked") return "empty";
  return "unknown";
}

function assertGridLength(grid: Grid, size: Size): void {
  if (grid.length !== size * size) {
    throw new RangeError(
      `Grid for size ${size} needs ${size * size} cells, got ${grid.length}`,
    );
  }
}

export function hintFor(puzzle: Puzzle, grid: Grid): HintResult {
  const { size, clues } = puzzle;
  assertGridLength(grid, size);
  if (gridSatisfiesClues(grid, size, clues)) return { kind: "none" };
  const knowledge = grid.map(toKnowledge);
  let candidate: {
    index: number;
    state: "filled" | "marked";
    line: HintLine;
  } | null = null;

  let changed = true;
  while (changed) {
    changed = false;
    for (let r = 0; r < size; r++) {
      const line: HintLine = { type: "row", number: r + 1, clue: clues.rows[r]! };
      const deduced = deduceLine(rowStates(knowledge, size, r), line.clue);
      if (!deduced) return { kind: "contradiction", line };
      for (let c = 0; c < size; c++) {
        const idx = r * size + c;
        const value = deduced[c]!;
        if (value !== "unknown" && knowledge[idx] === "unknown") {
          knowledge[idx] = value;
          changed = true;
          if (!candidate) {
            candidate = {
              index: idx,
              state: value === "filled" ? "filled" : "marked",
              line,
            };
          }
        }
      }
    }
    for (let c = 0; c < size; c++) {
      const line: HintLine = { type: "column", number: c + 1, clue: clues.columns[c]! };
      const deduced = deduceLine(columnStates(knowledge, size, c), line.clue);
      if (!deduced) return { kind: "contradiction", line };
      for (let r = 0; r < size; r++) {
        const idx = r * size + c;
        const value = deduced[r]!;
        if (value !== "unknown" && knowledge[idx] === "unknown") {
          knowledge[idx] = value;
          changed = true;
          if (!candidate) {
            candidate = {
              index: idx,
              state: value === "filled" ? "filled" : "marked",
              line,
            };
          }
        }
      }
    }
  }

  if (candidate !== null) {
    const found: { index: number; state: "filled" | "marked"; line: HintLine } =
      candidate;
    return { kind: "reveal", index: found.index, state: found.state, line: found.line };
  }
  return { kind: "none" };
}

function gridSatisfiesClues(grid: Grid, size: Size, clues: Puzzle["clues"]): boolean {
  for (let r = 0; r < size; r++) {
    const cells: CellMark[] = [];
    for (let c = 0; c < size; c++) cells.push(grid[r * size + c]!);
    if (!isLineSatisfied(cells, clues.rows[r]!)) return false;
  }
  for (let c = 0; c < size; c++) {
    const cells: CellMark[] = [];
    for (let r = 0; r < size; r++) cells.push(grid[r * size + c]!);
    if (!isLineSatisfied(cells, clues.columns[c]!)) return false;
  }
  return true;
}

export function checkProgress(puzzle: Puzzle, grid: Grid): { wrong: number } {
  assertGridLength(grid, puzzle.size);
  let wrong = 0;
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] === "filled" && !puzzle.solution[i]) wrong += 1;
  }
  return { wrong };
}

export function isSolved(puzzle: Puzzle, grid: Grid): boolean {
  assertGridLength(grid, puzzle.size);
  for (let i = 0; i < grid.length; i++) {
    if ((grid[i] === "filled") !== puzzle.solution[i]) return false;
  }
  return true;
}

export function isLineSatisfied(cells: readonly CellMark[], clue: Clue): boolean {
  const runs: number[] = [];
  let run = 0;
  for (const cell of cells) {
    if (cell === "filled") {
      run += 1;
    } else if (run > 0) {
      runs.push(run);
      run = 0;
    }
  }
  if (run > 0) runs.push(run);
  const blocks = blocksOf(clue);
  if (runs.length !== blocks.length) return false;
  return runs.every((value, index) => value === blocks[index]);
}
