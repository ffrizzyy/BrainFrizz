import { describe, expect, it } from "vitest";
import { en } from "../src/i18n/en";
import { id } from "../src/i18n/id";
import { dailyRng } from "../src/kit/daily";
import { createRng } from "../src/kit/rng";
import {
  checkProgress,
  cluesFor,
  countSolutions,
  dailyPicture,
  deduceLine,
  hintFor,
  isLineSatisfied,
  isSolved,
  pickPicture,
  puzzleFromPicture,
  solveLineByLine,
  type CellMark,
  type Grid,
  type Knowledge,
  type Picture,
  type Puzzle,
  type Size,
} from "../src/games/nonogram/engine/nonogram";
import {
  PICTURES,
  pictureById,
  picturesForSize,
} from "../src/games/nonogram/engine/pictures";

const DIAGONAL_5 = ["#....", "##...", "###..", "####.", "#####"];
const PLUS_5 = ["..#..", "..#..", "#####", "..#..", "..#.."];
const TOP_BAR_5 = ["#####", ".....", ".....", ".....", "....."];
const TWO_BARS_5 = ["##...", ".....", ".....", ".....", "##..."];
const RING_5 = [".##..", "#..#.", "#..#.", ".##..", "....."];
const TWO_CELLS_5 = ["#....", ".#...", ".....", ".....", "....."];
const PERMUTATIONS_CLUES = {
  rows: [[1], [1], [1], [0], [0]],
  columns: [[1], [1], [1], [0], [0]],
};

function pictureOf(
  size: Size,
  bitmap: readonly string[],
  id = "test",
): Picture {
  return { id, size, nameKey: "game.nonogram.picture.steps", bitmap };
}

function puzzleOf(size: Size, bitmap: readonly string[]): Puzzle {
  return puzzleFromPicture(pictureOf(size, bitmap));
}

function bools(rows: readonly string[]): boolean[] {
  return rows.flatMap((row) => Array.from(row, (ch) => ch === "#"));
}

function solutionGrid(puzzle: Puzzle): Grid {
  return puzzle.solution.map((cell): CellMark => (cell ? "filled" : "empty"));
}

describe("cluesFor", () => {
  it("computes row and column clues", () => {
    const solution = bools(["##.#.", ".....", "..#..", ".....", "#####"]);
    expect(cluesFor(solution, 5)).toEqual({
      rows: [[2, 1], [0], [1], [0], [5]],
      columns: [[1, 1], [1, 1], [1, 1], [1, 1], [1]],
    });
  });

  it("uses 0 for empty lines and the full length for full lines", () => {
    const empty = new Array<boolean>(25).fill(false);
    expect(cluesFor(empty, 5).rows.every((clue) => clue.join() === "0")).toBe(true);
    const full = new Array<boolean>(25).fill(true);
    expect(cluesFor(full, 5).rows.every((clue) => clue.join() === "5")).toBe(true);
    expect(cluesFor(full, 5).columns.every((clue) => clue.join() === "5")).toBe(true);
  });

  it("rejects a solution whose length does not match the size", () => {
    expect(() => cluesFor([true, false], 5)).toThrow(RangeError);
  });
});

describe("deduceLine", () => {
  const unknown = (n: number): Knowledge[] => new Array<Knowledge>(n).fill("unknown");

  it("forces the middle cells of a long block", () => {
    expect(deduceLine(unknown(5), [3])).toEqual([
      "unknown",
      "unknown",
      "filled",
      "unknown",
      "unknown",
    ]);
  });

  it("fills a full line and empties a zero clue", () => {
    expect(deduceLine(unknown(5), [5])).toEqual(new Array(5).fill("filled"));
    expect(deduceLine(unknown(5), [0])).toEqual(new Array(5).fill("empty"));
    expect(deduceLine(unknown(5), [])).toEqual(new Array(5).fill("empty"));
  });

  it("forces alternating single cells", () => {
    expect(deduceLine(unknown(5), [1, 1, 1])).toEqual([
      "filled",
      "empty",
      "filled",
      "empty",
      "filled",
    ]);
  });

  it("respects known filled and known empty cells", () => {
    expect(deduceLine(["filled", "unknown", "unknown", "unknown", "unknown"], [3])).toEqual([
      "filled",
      "filled",
      "filled",
      "empty",
      "empty",
    ]);
    expect(deduceLine(["unknown", "empty", "unknown", "unknown", "unknown"], [2])).toEqual([
      "empty",
      "empty",
      "unknown",
      "filled",
      "unknown",
    ]);
  });

  it("returns null on contradictions", () => {
    expect(deduceLine(["filled", "unknown", "filled", "filled", "unknown"], [3])).toBeNull();
    expect(deduceLine(["filled", "unknown", "unknown", "unknown", "filled"], [2])).toBeNull();
    expect(deduceLine(["filled", "unknown", "unknown", "unknown", "unknown"], [0])).toBeNull();
    expect(deduceLine(["filled", "unknown", "filled"], [2])).toBeNull();
  });
});

describe("solveLineByLine", () => {
  it("solves line-solvable pictures", () => {
    for (const bitmap of [DIAGONAL_5, PLUS_5, TOP_BAR_5]) {
      const puzzle = puzzleOf(5, bitmap);
      expect(solveLineByLine(puzzle.clues, 5), bitmap.join("/")).toEqual(puzzle.solution);
    }
  });

  it("returns null when deduction gets stuck", () => {
    expect(solveLineByLine(puzzleOf(5, RING_5).clues, 5)).toBeNull();
    expect(solveLineByLine(puzzleOf(5, TWO_CELLS_5).clues, 5)).toBeNull();
    expect(solveLineByLine(PERMUTATIONS_CLUES, 5)).toBeNull();
  });

  it("returns null on contradictory clues", () => {
    const clues = {
      rows: [[2], [1], [0], [0], [0]],
      columns: [[1], [0], [0], [0], [0]],
    };
    expect(solveLineByLine(clues, 5)).toBeNull();
    expect(countSolutions(clues, 5)).toBe(0);
  });
});

describe("countSolutions", () => {
  it("counts unique puzzles as 1", () => {
    expect(countSolutions(puzzleOf(5, DIAGONAL_5).clues, 5)).toBe(1);
    expect(countSolutions(puzzleOf(5, PLUS_5).clues, 5)).toBe(1);
    expect(countSolutions(puzzleOf(5, TOP_BAR_5).clues, 5)).toBe(1);
  });

  it("caps the count at the limit", () => {
    expect(countSolutions(puzzleOf(5, TWO_CELLS_5).clues, 5)).toBe(2);
    expect(countSolutions(PERMUTATIONS_CLUES, 5)).toBe(2);
    expect(countSolutions(PERMUTATIONS_CLUES, 5, 10)).toBe(6);
  });
});

describe("puzzleFromPicture", () => {
  it("parses the bitmap into solution and clues", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    expect(puzzle.size).toBe(5);
    expect(puzzle.solution).toEqual(bools(DIAGONAL_5));
    expect(puzzle.clues).toEqual(cluesFor(bools(DIAGONAL_5), 5));
  });

  it("rejects malformed bitmaps", () => {
    expect(() => puzzleOf(5, ["#####", "#####", "#####", "#####"])).toThrow(RangeError);
    expect(() => puzzleOf(5, ["####", ".....", ".....", ".....", "....."])).toThrow(RangeError);
    expect(() => puzzleOf(5, ["##x##", ".....", ".....", ".....", "....."])).toThrow(RangeError);
  });
});

describe("pickPicture", () => {
  it("is deterministic for a given rng seed", () => {
    for (const size of [5, 10, 15] as const) {
      const a = pickPicture(size, createRng(`seed-${size}`));
      const b = pickPicture(size, createRng(`seed-${size}`));
      expect(a.id).toBe(b.id);
      expect(a.size).toBe(size);
    }
  });

  it("avoids the requested picture when another one exists", () => {
    for (const size of [5, 10, 15] as const) {
      const list = picturesForSize(size);
      expect(list.length).toBeGreaterThan(1);
      const avoid = list[0]!.id;
      for (let seed = 0; seed < 40; seed++) {
        expect(pickPicture(size, createRng(seed), avoid).id).not.toBe(avoid);
      }
    }
  });

  it("falls back to the only picture when nothing else exists", () => {
    const list = picturesForSize(5);
    const first = list[0]!.id;
    for (let seed = 0; seed < 20; seed++) {
      const picked = pickPicture(5, createRng(seed), "not-in-catalogue");
      expect(list.map((p) => p.id)).toContain(picked.id);
      if (list.length === 1) expect(picked.id).toBe(first);
    }
  });
});

describe("dailyPicture", () => {
  it("is the same all day for the same local date", () => {
    const morning = new Date(2026, 11, 29, 0, 0, 0);
    const night = new Date(2026, 11, 29, 23, 59, 59);
    expect(dailyPicture(morning).id).toBe(dailyPicture(night).id);
    expect(dailyPicture(morning).size).toBe(10);
  });

  it("picks from the 10x10 catalogue with the kit daily rng", () => {
    const date = new Date(2026, 11, 29, 12, 0, 0);
    const list = picturesForSize(10);
    const expected = list[dailyRng(date).int(list.length)]!;
    expect(dailyPicture(date).id).toBe(expected.id);
  });

  it("rotates across dates", () => {
    const ids = new Set<string>();
    for (let day = 0; day < 30; day++) {
      ids.add(dailyPicture(new Date(2026, 11, 1 + day, 12, 0, 0)).id);
    }
    expect(ids.size).toBeGreaterThan(1);
  });
});

describe("hintFor", () => {
  it("reveals a forced filled cell first in scan order with its line and clue", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    const grid: CellMark[] = new Array<CellMark>(25).fill("empty");
    expect(hintFor(puzzle, grid)).toEqual({
      kind: "reveal",
      index: 12,
      state: "filled",
      line: { type: "row", number: 3, clue: [3] },
    });
  });

  it("reveals a forced crossed-out cell", () => {
    const puzzle = puzzleOf(5, TWO_BARS_5);
    const grid: CellMark[] = new Array<CellMark>(25).fill("empty");
    grid[0] = "filled";
    grid[1] = "filled";
    expect(hintFor(puzzle, grid)).toEqual({
      kind: "reveal",
      index: 2,
      state: "marked",
      line: { type: "row", number: 1, clue: [2] },
    });
  });

  it("skips cells the player already filled or crossed", () => {
    const puzzle = puzzleOf(5, TWO_BARS_5);
    const grid: CellMark[] = new Array<CellMark>(25).fill("empty");
    grid[0] = "filled";
    grid[1] = "filled";
    grid[2] = "marked";
    expect(hintFor(puzzle, grid)).toEqual({
      kind: "reveal",
      index: 3,
      state: "marked",
      line: { type: "row", number: 1, clue: [2] },
    });
  });

  it("reports a contradictory row before revealing anything", () => {
    const puzzle = puzzleOf(5, TOP_BAR_5);
    const grid: CellMark[] = new Array<CellMark>(25).fill("empty");
    grid[0] = "marked";
    grid[1] = "filled";
    expect(hintFor(puzzle, grid)).toEqual({
      kind: "contradiction",
      line: { type: "row", number: 1, clue: [5] },
    });
  });

  it("reports a contradictory column", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    const grid: CellMark[] = new Array<CellMark>(25).fill("empty");
    grid[0] = "marked";
    expect(hintFor(puzzle, grid)).toEqual({
      kind: "contradiction",
      line: { type: "column", number: 1, clue: [5] },
    });
  });

  it("reports the contradiction a wrong shade causes, even after a forced move exists", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    const grid: CellMark[] = new Array<CellMark>(25).fill("empty");
    grid[4] = "filled";
    expect(hintFor(puzzle, grid)).toEqual({
      kind: "contradiction",
      line: { type: "column", number: 1, clue: [5] },
    });
  });

  it("never consults the solution field", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    const empty: Grid = new Array(25).fill("empty");
    const lying: Puzzle = {
      ...puzzle,
      solution: new Array<boolean>(25).fill(true),
    };
    expect(hintFor(lying, empty)).toEqual(hintFor(puzzle, empty));
    expect(hintFor(lying, empty)).toEqual({
      kind: "reveal",
      index: 12,
      state: "filled",
      line: { type: "row", number: 3, clue: [3] },
    });
  });

  it("returns none on a solved grid", () => {
    const puzzle = puzzleOf(5, PLUS_5);
    expect(hintFor(puzzle, solutionGrid(puzzle))).toEqual({ kind: "none" });
  });

  it("rejects a grid of the wrong length", () => {
    const puzzle = puzzleOf(5, PLUS_5);
    expect(() => hintFor(puzzle, [])).toThrow(RangeError);
  });
});

describe("checkProgress", () => {
  it("counts only shaded cells that do not belong", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    const grid: CellMark[] = new Array<CellMark>(25).fill("empty");
    grid[0] = "filled";
    grid[4] = "filled";
    grid[9] = "filled";
    expect(checkProgress(puzzle, grid)).toEqual({ wrong: 2 });
  });

  it("ignores crossed-out cells, even on solution cells", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    const grid: CellMark[] = new Array<CellMark>(25).fill("empty");
    grid[0] = "marked";
    grid[12] = "marked";
    expect(checkProgress(puzzle, grid)).toEqual({ wrong: 0 });
  });

  it("rejects a grid of the wrong length", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    expect(() => checkProgress(puzzle, new Array(24).fill("empty"))).toThrow(RangeError);
  });
});

describe("isSolved", () => {
  it("is true when shaded cells equal the solution", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    expect(isSolved(puzzle, solutionGrid(puzzle))).toBe(true);
  });

  it("treats crossed-out cells on non-solution cells as fine", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    const grid = [...solutionGrid(puzzle)];
    grid[4] = "marked";
    grid[9] = "marked";
    expect(isSolved(puzzle, grid)).toBe(true);
  });

  it("is false when a solution cell is empty, marked or when extra cells are shaded", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    const missing = [...solutionGrid(puzzle)];
    missing[0] = "empty";
    expect(isSolved(puzzle, missing)).toBe(false);

    const crossed = [...solutionGrid(puzzle)];
    crossed[0] = "marked";
    expect(isSolved(puzzle, crossed)).toBe(false);

    const extra = [...solutionGrid(puzzle)];
    extra[1] = "filled";
    expect(isSolved(puzzle, extra)).toBe(false);
  });

  it("rejects a grid of the wrong length", () => {
    const puzzle = puzzleOf(5, DIAGONAL_5);
    expect(() => isSolved(puzzle, [])).toThrow(RangeError);
  });
});

describe("isLineSatisfied", () => {
  it("matches filled runs against the clue", () => {
    expect(
      isLineSatisfied(["filled", "filled", "empty", "marked", "filled"], [2, 1]),
    ).toBe(true);
    expect(
      isLineSatisfied(["filled", "filled", "empty", "marked", "filled"], [2]),
    ).toBe(false);
  });

  it("treats blank and crossed-out cells as not filled", () => {
    expect(
      isLineSatisfied(["empty", "empty", "empty", "empty", "empty"], [0]),
    ).toBe(true);
    expect(
      isLineSatisfied(["empty", "empty", "empty", "empty", "empty"], [1]),
    ).toBe(false);
    expect(isLineSatisfied(["filled", "marked", "filled"], [2])).toBe(false);
    expect(isLineSatisfied(["filled", "filled", "filled"], [3])).toBe(true);
  });
});

describe("picture catalogue", () => {
  const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
  const SIZES: readonly Size[] = [5, 10, 15];
  const MINIMUMS: Record<Size, number> = { 5: 12, 10: 10, 15: 6 };

  it("meets the per-size minimum counts", () => {
    for (const size of SIZES) {
      expect(picturesForSize(size).length, `size ${size}`).toBeGreaterThanOrEqual(
        MINIMUMS[size],
      );
    }
    const total = SIZES.reduce((sum, size) => sum + picturesForSize(size).length, 0);
    expect(PICTURES.length).toBe(total);
  });

  it("has kebab-case ids that are unique across the catalogue", () => {
    const ids = PICTURES.map((picture) => picture.id);
    for (const id of ids) expect(id, id).toMatch(KEBAB);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has square bitmaps matching the declared size, never blank or full", () => {
    for (const picture of PICTURES) {
      const puzzle = puzzleFromPicture(picture);
      expect(puzzle.solution.length, picture.id).toBe(picture.size * picture.size);
      const filled = puzzle.solution.filter(Boolean).length;
      expect(filled, picture.id).toBeGreaterThan(0);
      expect(filled, picture.id).toBeLessThan(picture.size * picture.size);
    }
  });

  it("gives every picture exactly one solution reachable by line deduction alone", () => {
    for (const picture of PICTURES) {
      const puzzle = puzzleFromPicture(picture);
      expect(countSolutions(puzzle.clues, picture.size), picture.id).toBe(1);
      expect(solveLineByLine(puzzle.clues, picture.size), picture.id).toEqual(
        puzzle.solution,
      );
    }
  });

  it("has no duplicate pictures within a size", () => {
    for (const size of SIZES) {
      const bitmaps = picturesForSize(size).map((picture) => picture.bitmap.join("/"));
      expect(new Set(bitmaps).size, `size ${size}`).toBe(bitmaps.length);
    }
  });

  it("names every picture in EN and ID, distinctly per size", () => {
    for (const size of SIZES) {
      for (const [language, dictionary] of [
        ["en", en],
        ["id", id],
      ] as const) {
        const names = picturesForSize(size).map((picture) => {
          expect(picture.nameKey, `${language}:${picture.id}`).toBe(
            `game.nonogram.picture.${picture.id}`,
          );
          const name = dictionary[picture.nameKey as keyof typeof dictionary];
          expect(name?.trim(), `${language}:${picture.nameKey}`).toBeTruthy();
          return name;
        });
        expect(new Set(names).size, `${language}:${size}`).toBe(names.length);
      }
    }
  });

  it("looks pictures up by size and id", () => {
    const steps = pictureById(5, "steps");
    expect(steps?.size).toBe(5);
    expect(pictureById(10, "steps")).toBeUndefined();
    expect(pictureById(5, "missing")).toBeUndefined();
  });
});
