import { describe, expect, it } from "vitest";
import {
  isFull,
  winnerOf,
  type Board,
  type Cell,
} from "../src/games/tic-tac-toe/engine/tic-tac-toe";
import {
  SAVE_KEY,
  STATS_KEY,
  applyPlayerMove,
  emptyStats,
  newGame,
  parseSavedGame,
  parseStats,
  recordOutcomeFor,
  redo,
  serializeSave,
  serializeStats,
  setDifficulty,
  setMode,
  stateFromSave,
  undo,
  type GameSnapshot,
  type GameState,
  type SavedGame,
} from "../src/games/tic-tac-toe/state";

function boardFrom(cells: string): Board {
  return cells
    .split("")
    .map((ch): Cell => (ch === "X" || ch === "O" ? ch : null));
}

function snapshotOf(cells: string): GameSnapshot {
  const board = boardFrom(cells);
  const win = winnerOf(board);
  let x = 0;
  let o = 0;
  for (const cell of board) {
    if (cell === "X") x += 1;
    else if (cell === "O") o += 1;
  }
  return {
    board,
    turn: x === o ? "X" : "O",
    status: win ? "won" : isFull(board) ? "draw" : "playing",
    winner: win ? win.player : null,
    line: win ? win.line : null,
  };
}

function playMoves(state: GameState, moves: number[]): GameState {
  let current = state;
  for (const move of moves) current = applyPlayerMove(current, move).state;
  return current;
}

function savedGame(
  entries: string[],
  overrides: Partial<SavedGame> = {},
): SavedGame {
  return {
    mode: "computer",
    difficulty: "medium",
    seed: 1,
    statsRecorded: false,
    entries: entries.map(snapshotOf),
    index: entries.length - 1,
    elapsedMs: 0,
    ...overrides,
  };
}

describe("newGame", () => {
  it("starts with an empty board, X to move and no history", () => {
    const state = newGame("computer", "medium", 42);

    expect(state.mode).toBe("computer");
    expect(state.difficulty).toBe("medium");
    expect(state.seed).toBe(42);
    expect(state.statsRecorded).toBe(false);
    expect(state.history.present()).toMatchObject({
      turn: "X",
      status: "playing",
      winner: null,
      line: null,
    });
    expect(state.history.present().board.every((cell) => cell === null)).toBe(true);
    expect(state.history.canUndo()).toBe(false);
    expect(state.history.canRedo()).toBe(false);
  });
});

describe("applyPlayerMove in two-player mode", () => {
  it("alternates X and O, one history entry per move", () => {
    const start = newGame("two-player", "medium", 7);
    const first = applyPlayerMove(start, 0);

    expect(first.outcome).toBeNull();
    expect(first.state.history.present()).toMatchObject({ turn: "O", status: "playing" });
    expect(first.state.history.present().board[0]).toBe("X");
    expect(first.state.history.snapshot().entries).toHaveLength(2);

    const second = applyPlayerMove(first.state, 1);
    expect(second.state.history.present()).toMatchObject({ turn: "X", status: "playing" });
    expect(second.state.history.present().board[1]).toBe("O");
    expect(second.state.history.snapshot().entries).toHaveLength(3);
  });

  it("does not mutate the previous state", () => {
    const start = newGame("two-player", "medium", 7);
    const next = applyPlayerMove(start, 4);

    expect(start.history.present().board[4]).toBeNull();
    expect(start.history.snapshot().entries).toHaveLength(1);
    expect(next.state.history.present().board[4]).toBe("X");
  });

  it("rejects occupied cells with RangeError", () => {
    const state = playMoves(newGame("two-player", "medium", 7), [0]);
    expect(() => applyPlayerMove(state, 0)).toThrow(RangeError);
  });

  it("rejects moves after the game has ended", () => {
    const state = playMoves(newGame("two-player", "medium", 7), [0, 3, 1, 4, 2]);
    expect(state.history.present().status).toBe("won");
    expect(() => applyPlayerMove(state, 5)).toThrow(RangeError);
  });

  it("ends the game when X completes a line, without recording stats", () => {
    const state = newGame("two-player", "medium", 7);
    const result = applyPlayerMove(playMoves(state, [0, 3, 1, 4]), 2);

    expect(result.outcome).toBeNull();
    expect(result.state.statsRecorded).toBe(false);
    expect(result.state.history.present()).toMatchObject({
      status: "won",
      winner: "X",
      line: [0, 1, 2],
    });
  });

  it("ends the game when O completes a line, without recording stats", () => {
    const state = newGame("two-player", "medium", 7);
    const result = applyPlayerMove(playMoves(state, [0, 3, 1, 4, 8]), 5);

    expect(result.outcome).toBeNull();
    expect(result.state.statsRecorded).toBe(false);
    expect(result.state.history.present()).toMatchObject({
      status: "won",
      winner: "O",
      line: [3, 4, 5],
    });
  });

  it("ends the game in a draw when the board fills up", () => {
    const state = playMoves(
      newGame("two-player", "medium", 7),
      [0, 4, 8, 2, 6, 3, 5, 7, 1],
    );

    expect(state.history.present()).toMatchObject({
      status: "draw",
      winner: null,
      line: null,
    });
    expect(isFull(state.history.present().board)).toBe(true);
  });

  it("clears redo when a new move is played after undo", () => {
    const state = playMoves(newGame("two-player", "medium", 7), [0, 1, 2]);
    const undone = undo(state).state;
    expect(undone.history.canRedo()).toBe(true);

    const after = applyPlayerMove(undone, 4).state;

    expect(after.history.canRedo()).toBe(false);
    expect(after.history.snapshot().entries).toHaveLength(4);
    expect(after.history.present().board[4]).toBe("X");
    expect(after.history.present().board[2]).toBeNull();
  });
});

describe("applyPlayerMove in computer mode", () => {
  it("replies immediately and records the round as one history entry", () => {
    const start = newGame("computer", "medium", 123);
    const result = applyPlayerMove(start, 0);
    const present = result.state.history.present();

    expect(result.outcome).toBeNull();
    expect(present.status).toBe("playing");
    expect(present.turn).toBe("X");
    expect(present.board[0]).toBe("X");
    expect(present.board.filter((cell) => cell === "O")).toHaveLength(1);
    expect(result.state.history.snapshot()).toMatchObject({
      index: 1,
      entries: [
        { turn: "X", status: "playing" },
        { turn: "X", status: "playing" },
      ],
    });
  });

  it("is deterministic for the same seed and player moves", () => {
    function firstLegal(state: GameState): number {
      return state.history.present().board.findIndex((cell) => cell === null);
    }

    let a = newGame("computer", "hard", 99);
    let b = newGame("computer", "hard", 99);
    for (let round = 0; round < 3; round++) {
      a = applyPlayerMove(a, firstLegal(a)).state;
      b = applyPlayerMove(b, firstLegal(b)).state;
    }

    expect(a.history.present().board).toEqual(b.history.present().board);
    expect(a.history.snapshot()).toEqual(b.history.snapshot());
  });

  it("varies computer replies across seeds", () => {
    const replies = new Set<number>();
    for (let seed = 1; seed <= 30; seed++) {
      const state = applyPlayerMove(newGame("computer", "easy", seed), 4).state;
      const oIndex = state.history.present().board.indexOf("O");
      replies.add(oIndex);
    }
    expect(replies.size).toBeGreaterThan(1);
  });

  it("undo steps back a full round and redo replays it", () => {
    const start = newGame("computer", "medium", 5);
    const round1 = applyPlayerMove(start, 0).state;
    const round2 = applyPlayerMove(round1, 2).state;

    const undone = undo(round2);
    expect(undone.outcome).toBeNull();
    expect(undone.state.history.present()).toEqual(round1.history.present());
    expect(undone.state.history.canUndo()).toBe(true);

    const toStart = undo(undone.state);
    expect(toStart.state.history.present()).toEqual(start.history.present());
    expect(toStart.state.history.canUndo()).toBe(false);

    const noop = undo(toStart.state);
    expect(noop.state.history.present()).toEqual(start.history.present());

    const redone = redo(toStart.state);
    expect(redone.state.history.present()).toEqual(round1.history.present());

    const atEnd = redo(redo(redone.state).state);
    expect(atEnd.state.history.present()).toEqual(round2.history.present());
    expect(redo(atEnd.state).state.history.present()).toEqual(
      round2.history.present(),
    );
  });

  it("records the outcome once when the player wins, even after undo and redo", () => {
    // Player X at 0 and 1, computer O at 4 and 8: X wins at 2.
    const state = stateFromSave(savedGame([".........", "X...O....", "XX..O...O"]));
    const win = applyPlayerMove(state, 2);

    expect(win.outcome).toBe("win");
    expect(win.state.statsRecorded).toBe(true);
    expect(win.state.history.present()).toMatchObject({
      status: "won",
      winner: "X",
      line: [0, 1, 2],
    });

    const reopened = undo(win.state);
    expect(reopened.outcome).toBeNull();
    expect(reopened.state.statsRecorded).toBe(true);
    expect(reopened.state.history.present()).toMatchObject({ status: "playing" });

    const closedAgain = redo(reopened.state);
    expect(closedAgain.outcome).toBeNull();
    expect(closedAgain.state.statsRecorded).toBe(true);
    expect(closedAgain.state.history.present().status).toBe("won");

    const winAgain = applyPlayerMove(reopened.state, 2);
    expect(winAgain.outcome).toBeNull();
    expect(winAgain.state.statsRecorded).toBe(true);
    expect(winAgain.state.history.present().status).toBe("won");
  });

  it("records a loss when the computer's reply ends the game", () => {
    // X at 0,1; O at 3,4. X plays 8; medium O wins at 5.
    const state = stateFromSave(savedGame([".........", "X..O.....", "XX.OO...."]));
    const result = applyPlayerMove(state, 8);

    expect(result.outcome).toBe("loss");
    expect(result.state.statsRecorded).toBe(true);
    expect(result.state.history.present()).toMatchObject({
      status: "won",
      winner: "O",
      line: [3, 4, 5],
    });
  });

  it("records a draw when the player's move fills the board", () => {
    const state = stateFromSave(
      savedGame([
        ".........",
        "XO.......",
        "XOX.O....",
        "XOXXOO...",
        "XOXXOOOX.",
      ]),
    );
    const result = applyPlayerMove(state, 8);

    expect(result.outcome).toBe("draw");
    expect(result.state.statsRecorded).toBe(true);
    expect(result.state.history.present()).toMatchObject({
      status: "draw",
      winner: null,
      line: null,
    });
  });

  it("a new game resets history and the stats guard but keeps mode and difficulty", () => {
    const state = stateFromSave(savedGame([".........", "X...O....", "XX..O...O"]));
    const finished = applyPlayerMove(state, 2).state;
    expect(finished.statsRecorded).toBe(true);

    const fresh = newGame(finished.mode, finished.difficulty, 55);

    expect(fresh.mode).toBe("computer");
    expect(fresh.difficulty).toBe("medium");
    expect(fresh.seed).toBe(55);
    expect(fresh.statsRecorded).toBe(false);
    expect(fresh.history.canUndo()).toBe(false);
    expect(fresh.history.canRedo()).toBe(false);
    expect(fresh.history.present()).toMatchObject({ turn: "X", status: "playing" });
  });
});

describe("setMode and setDifficulty", () => {
  it("setMode starts a new game with the chosen mode and keeps difficulty", () => {
    const state = playMoves(newGame("two-player", "hard", 1), [0, 1]);
    const next = setMode(state, "computer", 77);

    expect(next.mode).toBe("computer");
    expect(next.difficulty).toBe("hard");
    expect(next.seed).toBe(77);
    expect(next.statsRecorded).toBe(false);
    expect(next.history.canUndo()).toBe(false);
    expect(next.history.present().board.every((cell) => cell === null)).toBe(true);
  });

  it("setDifficulty starts a new game with the chosen difficulty and keeps mode", () => {
    const state = playMoves(newGame("two-player", "easy", 1), [0, 1]);
    const next = setDifficulty(state, "hard", 88);

    expect(next.mode).toBe("two-player");
    expect(next.difficulty).toBe("hard");
    expect(next.seed).toBe(88);
    expect(next.statsRecorded).toBe(false);
    expect(next.history.canUndo()).toBe(false);
  });

  it("setMode discards a finished game's guard", () => {
    const finished = applyPlayerMove(
      stateFromSave(savedGame([".........", "X...O....", "XX..O...O"])),
      2,
    ).state;
    expect(finished.statsRecorded).toBe(true);

    expect(setMode(finished, "two-player", 9).statsRecorded).toBe(false);
    expect(setDifficulty(finished, "hard", 9).statsRecorded).toBe(false);
  });
});

describe("stats", () => {
  it("uses versioned storage keys", () => {
    expect(STATS_KEY).toBe("brainfrizz.tic-tac-toe.stats.v1");
    expect(SAVE_KEY).toBe("brainfrizz.tic-tac-toe.save.v1");
  });

  it("emptyStats has zeroed records for all difficulties", () => {
    expect(emptyStats()).toEqual({
      easy: { played: 0, wins: 0, losses: 0, draws: 0 },
      medium: { played: 0, wins: 0, losses: 0, draws: 0 },
      hard: { played: 0, wins: 0, losses: 0, draws: 0 },
    });
  });

  it("recordOutcomeFor updates only the chosen difficulty, immutably", () => {
    const base = emptyStats();
    const afterWin = recordOutcomeFor(base, "hard", "win");
    const afterDraw = recordOutcomeFor(afterWin, "hard", "draw");

    expect(base.hard).toEqual({ played: 0, wins: 0, losses: 0, draws: 0 });
    expect(afterWin.hard).toEqual({ played: 1, wins: 1, losses: 0, draws: 0 });
    expect(afterDraw.hard).toEqual({ played: 2, wins: 1, losses: 0, draws: 1 });
    expect(afterDraw.easy).toEqual(base.easy);
    expect(afterDraw.medium).toEqual(base.medium);
    expect(afterDraw).not.toBe(afterWin);
  });

  it("serializeStats returns a plain copy of the records", () => {
    const stats = recordOutcomeFor(emptyStats(), "easy", "loss");
    const serialized = serializeStats(stats);

    expect(serialized).toEqual(stats);
    expect(serialized).not.toBe(stats);
    expect(serialized.easy).not.toBe(stats.easy);
    expect(serialized.easy).toEqual({ played: 1, wins: 0, losses: 1, draws: 0 });
  });

  it("parseStats accepts a valid record and round-trips through JSON", () => {
    const stats = recordOutcomeFor(
      recordOutcomeFor(emptyStats(), "medium", "win"),
      "easy",
      "draw",
    );
    const parsed = parseStats(JSON.parse(JSON.stringify(serializeStats(stats))));

    expect(parsed).toEqual(stats);
  });

  it("parseStats rejects malformed values", () => {
    const valid = { played: 1, wins: 1, losses: 0, draws: 0 };
    for (const value of [
      null,
      undefined,
      "stats",
      42,
      [],
      { easy: valid, medium: valid },
      { easy: valid, medium: valid, hard: { played: -1, wins: 0, losses: 0, draws: 0 } },
      { easy: null, medium: valid, hard: valid },
      { easy: valid, medium: { played: 1.5, wins: 0, losses: 0, draws: 0 }, hard: valid },
    ]) {
      expect(parseStats(value)).toBeNull();
    }
  });
});

describe("saves", () => {
  it("serializes and parses a two-player game round-trip through JSON", () => {
    const state = playMoves(newGame("two-player", "hard", 7), [0, 1, 2]);
    const save = serializeSave(state, 1234.5);

    expect(save).toMatchObject({
      mode: "two-player",
      difficulty: "hard",
      seed: 7,
      statsRecorded: false,
      index: 3,
      elapsedMs: 1234.5,
    });
    expect(save.entries).toHaveLength(4);

    const parsed = parseSavedGame(JSON.parse(JSON.stringify(save)));
    expect(parsed).toEqual(save);
    expect(stateFromSave(parsed!)).toMatchObject({
      mode: "two-player",
      difficulty: "hard",
      seed: 7,
      statsRecorded: false,
    });
  });

  it("restores undo and redo history from a save", () => {
    const afterTwo = playMoves(newGame("two-player", "medium", 7), [0, 1]);
    const full = applyPlayerMove(afterTwo, 2).state;
    const state = undo(full).state;
    const save = serializeSave(state, 10);
    const restored = stateFromSave(parseSavedGame(JSON.parse(JSON.stringify(save)))!);

    expect(restored.history.present()).toEqual(state.history.present());
    expect(restored.history.canRedo()).toBe(true);
    expect(restored.history.canUndo()).toBe(true);
    const redone = redo(restored).state;
    expect(redone.history.present()).toEqual(full.history.present());
    const undone = undo(restored).state;
    expect(undone.history.present().board.filter((cell) => cell === "X")).toHaveLength(1);
    expect(undone.history.present().board.filter((cell) => cell === "O")).toHaveLength(0);
  });

  it("accepts a valid computer-mode save with redo after a finished game", () => {
    const state = stateFromSave(savedGame([".........", "X...O....", "XX..O...O"]));
    const finished = applyPlayerMove(state, 2).state;
    const reopened = undo(finished).state;
    const save = serializeSave(reopened, 250);
    const parsed = parseSavedGame(JSON.parse(JSON.stringify(save)));

    expect(parsed).not.toBeNull();
    const restored = stateFromSave(parsed!);
    expect(restored.history.canRedo()).toBe(true);
    expect(restored.statsRecorded).toBe(true);
    expect(redo(restored).state.history.present().status).toBe("won");
  });

  it("rejects non-objects and missing or mistyped fields", () => {
    const state = playMoves(newGame("two-player", "medium", 7), [0, 1]);
    const base = serializeSave(state, 100);

    for (const value of [null, undefined, 42, "save", []]) {
      expect(parseSavedGame(value)).toBeNull();
    }
    expect(parseSavedGame({ ...base, mode: "solo" })).toBeNull();
    expect(parseSavedGame({ ...base, difficulty: "insane" })).toBeNull();
    expect(parseSavedGame({ ...base, statsRecorded: "no" })).toBeNull();
    expect(parseSavedGame({ ...base, entries: [] })).toBeNull();
    expect(parseSavedGame({ ...base, entries: "nope" })).toBeNull();
    expect(parseSavedGame({ ...base, index: -1 })).toBeNull();
    expect(parseSavedGame({ ...base, index: base.entries.length })).toBeNull();
    expect(parseSavedGame({ ...base, index: 1.5 })).toBeNull();
  });

  it("rejects bad seeds and elapsed times", () => {
    const state = playMoves(newGame("two-player", "medium", 7), [0, 1]);
    const base = serializeSave(state, 100);

    for (const seed of [-1, 1.5, 2 ** 32, Number.NaN, "7", null]) {
      expect(parseSavedGame({ ...base, seed })).toBeNull();
    }
    for (const elapsedMs of [-0.5, -1, Number.NaN, Number.POSITIVE_INFINITY, "100", null]) {
      expect(parseSavedGame({ ...base, elapsedMs })).toBeNull();
    }
    expect(parseSavedGame({ ...base, seed: 0 })).not.toBeNull();
    expect(parseSavedGame({ ...base, seed: 2 ** 32 - 1 })).not.toBeNull();
  });

  it("rejects malformed snapshots", () => {
    const state = playMoves(newGame("two-player", "medium", 7), [0, 1]);
    const base = serializeSave(state, 100);

    function withSecondEntry(entry: unknown): unknown {
      return { ...base, entries: [base.entries[0], entry], index: 1 };
    }
    const good = base.entries[1]!;

    expect(parseSavedGame(withSecondEntry({ ...good }))).not.toBeNull();
    expect(
      parseSavedGame(withSecondEntry({ ...good, board: good.board.slice(0, 8) })),
    ).toBeNull();
    expect(
      parseSavedGame(
        withSecondEntry({ ...good, board: [...good.board.slice(0, 8), "Z"] }),
      ),
    ).toBeNull();
    expect(
      parseSavedGame(withSecondEntry({ ...good, status: "paused" })),
    ).toBeNull();
    // The board has X at 0 only, so O must be the side to move.
    expect(parseSavedGame(withSecondEntry({ ...good, turn: "X" }))).toBeNull();
    // Status "won" without a winning board.
    expect(
      parseSavedGame(
        withSecondEntry({
          ...good,
          status: "won",
          winner: "X",
          line: [0, 1, 2],
        }),
      ),
    ).toBeNull();
    // A playing snapshot cannot carry a winner or line.
    expect(
      parseSavedGame(withSecondEntry({ ...good, winner: "X" })),
    ).toBeNull();
    expect(
      parseSavedGame(withSecondEntry({ ...good, line: [0, 1, 2] })),
    ).toBeNull();
    // A won snapshot needs a line.
    expect(
      parseSavedGame(
        withSecondEntry({
          board: boardFrom("XXX.O...."),
          turn: "O",
          status: "won",
          winner: "X",
          line: null,
        }),
      ),
    ).toBeNull();
  });

  it("rejects inconsistent winner, line and status", () => {
    // Computer-mode history where the next round wins: X at 0,1,2.
    const base = savedGame(
      [".........", "X...O....", "XX..O...O", "XXX.O...O"],
      { index: 2 },
    );
    const won = base.entries[3]!;

    expect(parseSavedGame(base)).not.toBeNull();

    function withRedo(entry: unknown): unknown {
      return {
        ...base,
        entries: [...base.entries.slice(0, 3), entry],
        index: 2,
      };
    }

    // Wrong line for the winner.
    expect(parseSavedGame(withRedo({ ...won, line: [3, 4, 5] }))).toBeNull();
    // Winner disagrees with the board.
    expect(
      parseSavedGame(withRedo({ ...won, winner: "O", turn: "X" })),
    ).toBeNull();
    // Won without a winner.
    expect(
      parseSavedGame(withRedo({ ...won, winner: null, line: null })),
    ).toBeNull();
    // Draw declared on a board that is not full.
    expect(
      parseSavedGame(
        withRedo({
          ...base.entries[2],
          status: "draw",
          winner: null,
          line: null,
        }),
      ),
    ).toBeNull();
    // Playing declared on a board that already has a winner.
    expect(
      parseSavedGame(
        withRedo({ ...won, status: "playing", winner: null, line: null }),
      ),
    ).toBeNull();
    // A terminal snapshot cannot be the current position: the save is cleared on finish.
    expect(parseSavedGame({ ...base, index: 3 })).toBeNull();
  });

  it("rejects broken histories and inconsistent modes", () => {
    // Two-player history entries: "", X0, X0+O1.
    const twoPlayer = serializeSave(
      playMoves(newGame("two-player", "medium", 7), [0, 1]),
      50,
    );
    const empty = snapshotOf(".........");

    // First entry must be the fresh empty board.
    expect(
      parseSavedGame({
        ...twoPlayer,
        entries: [snapshotOf("X........"), twoPlayer.entries[1]],
        index: 1,
      }),
    ).toBeNull();
    // A two-player round adds exactly one mark.
    expect(
      parseSavedGame({
        ...twoPlayer,
        entries: [empty, snapshotOf("XO.......")],
        index: 1,
      }),
    ).toBeNull();
    // A move must match the side to move.
    expect(
      parseSavedGame({
        ...twoPlayer,
        entries: [empty, snapshotOf("O........")],
        index: 1,
      }),
    ).toBeNull();
    // Two-player games never set statsRecorded.
    expect(parseSavedGame({ ...twoPlayer, statsRecorded: true })).toBeNull();
    // A valid computer-mode save is accepted.
    expect(
      parseSavedGame(savedGame([".........", "X...O....", "XX..O...O"])),
    ).not.toBeNull();
    // A computer round adds one or two marks, never three or four.
    expect(parseSavedGame(savedGame([".........", "XO.X....."]))).toBeNull();
    expect(parseSavedGame(savedGame([".........", "XX.OO...."]))).toBeNull();
    // A computer-mode position in progress always has equal marks (full rounds).
    expect(
      parseSavedGame(savedGame([".........", "X...O....", "XX..O...."], { index: 2 })),
    ).toBeNull();
    // An in-progress entry cannot follow a terminal entry.
    expect(
      parseSavedGame(
        savedGame(
          [".........", "X...O....", "XX..O...O", "XXX.O...O", "XXXOO...O"],
          { index: 2 },
        ),
      ),
    ).toBeNull();
    // Non-integer index.
    expect(parseSavedGame({ ...twoPlayer, index: Number.NaN })).toBeNull();
  });

  it("keeps a serialized save independent from later history changes", () => {
    const state = newGame("two-player", "medium", 7);
    const save = serializeSave(state, 0);
    const next = applyPlayerMove(state, 0).state;

    expect(next.history.snapshot().entries).toHaveLength(2);
    expect(save.entries).toHaveLength(1);
    expect(save.entries[0]!.board[0]).toBeNull();
  });
});
