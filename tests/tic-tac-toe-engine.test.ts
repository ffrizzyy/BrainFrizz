import { describe, expect, it } from "vitest";
import { createRng } from "../src/kit/rng";
import {
  applyMove,
  chooseComputerMove,
  createEmptyBoard,
  isFull,
  legalMoves,
  winnerOf,
  type Board,
  type Cell,
  type Difficulty,
  type Mark,
} from "../src/games/tic-tac-toe/engine/tic-tac-toe";

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
] as const;

function board(cells: string): Board {
  return cells
    .split("")
    .map((ch): Cell => (ch === "X" || ch === "O" ? ch : null));
}

function boardWith(cells: [number, Mark][]): Board {
  const next: Cell[] = Array.from({ length: 9 }, () => null);
  for (const [index, mark] of cells) next[index] = mark;
  return next;
}

const SEEDS = Array.from({ length: 30 }, (_, i) => i + 1);

function movesFor(b: Board, difficulty: Difficulty, seeds: number[]): number[] {
  return seeds.map((seed) => chooseComputerMove(b, difficulty, createRng(seed)));
}

function isSubsequenceOfLegal(moves: number[], b: Board): boolean {
  const legal = legalMoves(b);
  return moves.every((move) => legal.includes(move));
}

describe("createEmptyBoard", () => {
  it("returns nine empty cells", () => {
    const b = createEmptyBoard();
    expect(b).toHaveLength(9);
    expect(b.every((cell) => cell === null)).toBe(true);
  });
});

describe("applyMove", () => {
  it("places the mark on a new board without mutating the original", () => {
    const start = createEmptyBoard();
    const next = applyMove(start, 4, "X");

    expect(next[4]).toBe("X");
    expect(next).not.toBe(start);
    expect(start.every((cell) => cell === null)).toBe(true);
  });

  it("rejects out-of-range and non-integer indices", () => {
    const start = createEmptyBoard();
    for (const index of [-1, 9, 1.5, Number.NaN]) {
      expect(() => applyMove(start, index, "X")).toThrow(RangeError);
    }
  });

  it("rejects occupied cells", () => {
    const start = applyMove(createEmptyBoard(), 0, "X");
    expect(() => applyMove(start, 0, "O")).toThrow(RangeError);
  });

  it("rejects moves after the game is already won", () => {
    const won = board("XXXOO....");
    expect(() => applyMove(won, 5, "O")).toThrow(RangeError);
  });

  it("rejects moves on a full board", () => {
    const drawn = board("XOXXOOOXX");
    expect(() => applyMove(drawn, 4, "O")).toThrow(RangeError);
  });
});

describe("winnerOf", () => {
  it("returns null for the empty board", () => {
    expect(winnerOf(createEmptyBoard())).toBeNull();
  });

  it("returns null when nobody has a line", () => {
    expect(winnerOf(board("XOXXOOOXX"))).toBeNull();
  });

  it("detects every winning line for both marks", () => {
    for (const line of LINES) {
      for (const mark of ["X", "O"] as const) {
        const b = boardWith([
          [line[0], mark],
          [line[1], mark],
          [line[2], mark],
        ]);
        expect(winnerOf(b)).toEqual({ player: mark, line });
      }
    }
  });

  it("reports the player and line that won", () => {
    expect(winnerOf(board("XOOOX...."))).toBeNull();
    expect(winnerOf(board("XO..O..XO"))).toBeNull();
    expect(winnerOf(board("O..XO..XO"))).toEqual({ player: "O", line: [0, 4, 8] });
    expect(winnerOf(board("XX.OOOX.X"))).toEqual({ player: "O", line: [3, 4, 5] });
    expect(winnerOf(board(".X.OXO.X."))).toEqual({ player: "X", line: [1, 4, 7] });
  });
});

describe("isFull and legalMoves", () => {
  it("lists every index on the empty board", () => {
    expect(legalMoves(createEmptyBoard())).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(isFull(createEmptyBoard())).toBe(false);
  });

  it("only lists empty cells", () => {
    const b = board("X.O.X.O..");
    expect(legalMoves(b)).toEqual([1, 3, 5, 7, 8]);
    expect(isFull(b)).toBe(false);
  });

  it("reports a full board with no legal moves", () => {
    const b = board("XOXXOOOXX");
    expect(isFull(b)).toBe(true);
    expect(legalMoves(b)).toEqual([]);
  });
});

describe("chooseComputerMove", () => {
  it("throws on a full board for every difficulty", () => {
    const full = board("XOXXOOOXX");
    for (const difficulty of ["easy", "medium", "hard"] as const) {
      expect(() =>
        chooseComputerMove(full, difficulty, createRng(1)),
      ).toThrow(RangeError);
    }
  });

  it("throws when the game is already won", () => {
    expect(() =>
      chooseComputerMove(board("XXXOO...."), "easy", createRng(1)),
    ).toThrow(RangeError);
  });

  it("easy only picks legal moves and is deterministic per seed", () => {
    const b = board("X..O.....");
    const first = movesFor(b, "easy", SEEDS);
    const second = movesFor(b, "easy", SEEDS);

    expect(first).toEqual(second);
    expect(isSubsequenceOfLegal(first, b)).toBe(true);
    expect(new Set(first).size).toBeGreaterThan(1);
  });

  it("easy takes the only cell left on a nearly full board", () => {
    const b = board("XOXXOOOX.");
    expect(new Set(movesFor(b, "easy", SEEDS))).toEqual(new Set([8]));
  });

  it("medium takes an immediate winning move", () => {
    // O to move (X has three marks): O wins at 2, X also threatens 5.
    const b = board("OO.XX.X..");
    expect(new Set(movesFor(b, "medium", SEEDS))).toEqual(new Set([2]));
  });

  it("medium blocks the opponent's immediate win", () => {
    // O to move; O has no win, X threatens 2 along the top row.
    const b = board("XX..OX..O");
    expect(new Set(movesFor(b, "medium", SEEDS))).toEqual(new Set([2]));
  });

  it("medium falls back to random legal moves when it cannot win or block", () => {
    const b = createEmptyBoard();
    const first = movesFor(b, "medium", SEEDS);
    const second = movesFor(b, "medium", SEEDS);

    expect(first).toEqual(second);
    expect(isSubsequenceOfLegal(first, b)).toBe(true);
    expect(new Set(first).size).toBeGreaterThan(1);
  });

  it("medium prefers its own win over blocking", () => {
    // X threatens 2 along the top row, but O can win now at 5.
    const b = board("XX.OO...X");
    expect(new Set(movesFor(b, "medium", SEEDS))).toEqual(new Set([5]));
  });

  it("hard takes an immediate winning move", () => {
    const b = board("OO.XX.X..");
    expect(new Set(movesFor(b, "hard", SEEDS))).toEqual(new Set([2]));
  });

  it("hard blocks the opponent's immediate win", () => {
    const b = board("XX.......");
    expect(new Set(movesFor(b, "hard", SEEDS))).toEqual(new Set([2]));
  });

  it("hard is deterministic per seed and varies between seeds", () => {
    const first = movesFor(createEmptyBoard(), "hard", SEEDS);
    const second = movesFor(createEmptyBoard(), "hard", SEEDS);

    expect(first).toEqual(second);
    expect(new Set(first).size).toBeGreaterThan(1);
  });

  it("hard as O never loses against every possible sequence of X moves", () => {
    let losses = 0;
    let draws = 0;
    let wins = 0;

    function explore(b: Board, turn: Mark): void {
      const win = winnerOf(b);
      if (win) {
        if (win.player === "X") losses += 1;
        else wins += 1;
        return;
      }
      if (isFull(b)) {
        draws += 1;
        return;
      }
      if (turn === "X") {
        for (const move of legalMoves(b)) {
          explore(applyMove(b, move, "X"), "O");
        }
      } else {
        const move = chooseComputerMove(b, "hard", createRng(1234));
        explore(applyMove(b, move, "O"), "X");
      }
    }

    explore(createEmptyBoard(), "X");

    expect(losses).toBe(0);
    expect(wins + draws).toBeGreaterThan(0);
  });

  it("hard vs hard from the empty board ends in a draw", () => {
    let b: Board = createEmptyBoard();
    let turn: Mark = "X";

    while (winnerOf(b) === null && !isFull(b)) {
      const move = chooseComputerMove(b, "hard", createRng(turn === "X" ? 11 : 22));
      b = applyMove(b, move, turn);
      turn = turn === "X" ? "O" : "X";
    }

    expect(winnerOf(b)).toBeNull();
    expect(isFull(b)).toBe(true);
  });
});
