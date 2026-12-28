import { describe, expect, it } from "vitest";
import { dayKey } from "../src/kit/daily";
import { createRng } from "../src/kit/rng";
import {
  dailyPicture,
  puzzleFromPicture,
} from "../src/games/nonogram/engine/nonogram";
import { pictureById, picturesForSize } from "../src/games/nonogram/engine/pictures";
import {
  SAVE_KEY,
  STATS_KEY,
  applyCell,
  applyHint,
  beginStroke,
  continueStroke,
  emptyStats,
  isSolvedState,
  newCasualGame,
  newDailyGame,
  newGame,
  newPuzzle,
  parseSavedGame,
  parseStats,
  puzzleFor,
  recordSolve,
  redo,
  restoreSave,
  serializeSave,
  serializeStats,
  setMode,
  setSize,
  strokePath,
  undo,
  type GameState,
  type NonogramStats,
  type SavedGame,
  type Stroke,
} from "../src/games/nonogram/state";

const TODAY = new Date(2026, 11, 29, 12, 0, 0);
const TODAY_KEY = "2026-12-29";

function stepsGame(): GameState {
  return newGame("casual", 5, "steps", null);
}

function dotGame(): GameState {
  return newGame("casual", 5, "dot", null);
}

function solutionIndices(state: GameState): number[] {
  const puzzle = puzzleFromPicture(pictureById(state.size, state.pictureId)!);
  const out: number[] = [];
  puzzle.solution.forEach((filled, index) => {
    if (filled) out.push(index);
  });
  return out;
}

function solveByFilling(state: GameState): GameState {
  let current = state;
  for (const index of solutionIndices(state)) {
    current = applyCell(current, index, "fill").state;
  }
  return current;
}

describe("storage keys", () => {
  it("uses versioned keys", () => {
    expect(SAVE_KEY).toBe("brainfrizz.nonogram.save.v1");
    expect(STATS_KEY).toBe("brainfrizz.nonogram.stats.v1");
  });
});

describe("newGame", () => {
  it("starts a casual game with one all-empty history entry", () => {
    const state = stepsGame();
    expect(state.mode).toBe("casual");
    expect(state.size).toBe(5);
    expect(state.pictureId).toBe("steps");
    expect(state.dayKey).toBeNull();
    expect(state.history.present()).toEqual(new Array(25).fill("empty"));
    expect(state.history.canUndo()).toBe(false);
    expect(state.history.canRedo()).toBe(false);
    expect(isSolvedState(state)).toBe(false);
  });

  it("rejects pictures that are not in the size catalogue", () => {
    expect(() => newGame("casual", 5, "nope", null)).toThrow(RangeError);
    expect(() => newGame("casual", 10, "steps", null)).toThrow(RangeError);
  });

  it("rejects invalid daily and casual combinations", () => {
    expect(() => newGame("daily", 5, "steps", TODAY_KEY)).toThrow(RangeError);
    expect(() => newGame("daily", 10, "stripes", null)).toThrow(RangeError);
    expect(() => newGame("daily", 10, "stripes", "29-12-2026")).toThrow(RangeError);
    expect(() => newGame("casual", 5, "steps", TODAY_KEY)).toThrow(RangeError);
  });
});

describe("newCasualGame and newDailyGame", () => {
  it("picks catalogue pictures deterministically from the rng", () => {
    const a = newCasualGame(10, createRng("seed-a"));
    const b = newCasualGame(10, createRng("seed-a"));
    expect(a.pictureId).toBe(b.pictureId);
    expect(a.size).toBe(10);
    expect(a.dayKey).toBeNull();
    expect(pictureById(10, a.pictureId)).toBeDefined();
  });

  it("avoids the requested picture when another exists", () => {
    for (let seed = 0; seed < 30; seed++) {
      expect(newCasualGame(5, createRng(seed), "steps").pictureId).not.toBe("steps");
    }
  });

  it("builds today's daily game at 10x10 with the kit day key", () => {
    const state = newDailyGame(TODAY);
    expect(state.mode).toBe("daily");
    expect(state.size).toBe(10);
    expect(state.dayKey).toBe(TODAY_KEY);
    expect(state.pictureId).toBe(dailyPicture(TODAY).id);
    expect(state.history.present()).toHaveLength(100);
  });
});

describe("applyCell", () => {
  it("fill toggles filled and replaces marked or empty with filled", () => {
    let state = stepsGame();
    state = applyCell(state, 0, "fill").state;
    expect(state.history.present()[0]).toBe("filled");
    state = applyCell(state, 0, "fill").state;
    expect(state.history.present()[0]).toBe("empty");
    state = applyCell(state, 0, "mark").state;
    expect(state.history.present()[0]).toBe("marked");
    state = applyCell(state, 0, "fill").state;
    expect(state.history.present()[0]).toBe("filled");
  });

  it("cross out toggles marked and replaces filled or empty with marked", () => {
    let state = stepsGame();
    state = applyCell(state, 1, "mark").state;
    expect(state.history.present()[1]).toBe("marked");
    state = applyCell(state, 1, "mark").state;
    expect(state.history.present()[1]).toBe("empty");
    state = applyCell(state, 1, "fill").state;
    expect(state.history.present()[1]).toBe("filled");
    state = applyCell(state, 1, "mark").state;
    expect(state.history.present()[1]).toBe("marked");
  });

  it("records one history entry per action without touching other cells", () => {
    let state = stepsGame();
    state = applyCell(state, 0, "fill").state;
    state = applyCell(state, 1, "mark").state;
    expect(state.history.snapshot().entries).toHaveLength(3);
    expect(state.history.present()[0]).toBe("filled");
    expect(state.history.present()[1]).toBe("marked");
    expect(state.history.present()[2]).toBe("empty");
  });

  it("rejects indices outside the grid", () => {
    const state = stepsGame();
    expect(() => applyCell(state, -1, "fill")).toThrow(RangeError);
    expect(() => applyCell(state, 25, "fill")).toThrow(RangeError);
    expect(() => applyCell(state, 1.5, "fill")).toThrow(RangeError);
  });

  it("reports the solve once and locks the board afterwards", () => {
    const state = dotGame();
    const solved = applyCell(state, 12, "fill");
    expect(solved.justSolved).toBe(true);
    expect(isSolvedState(solved.state)).toBe(true);

    expect(applyCell(solved.state, 0, "fill")).toEqual({
      state: solved.state,
      justSolved: false,
    });
    expect(undo(solved.state)).toBe(solved.state);
    expect(redo(solved.state)).toBe(solved.state);
    expect(applyHint(solved.state)).toEqual({
      state: solved.state,
      hint: { kind: "none" },
      justSolved: false,
    });
  });

  it("is not solved by crossed-out solution cells or by wrong fills", () => {
    const marked = applyCell(dotGame(), 12, "mark").state;
    expect(isSolvedState(marked)).toBe(false);
    const wrong = applyCell(dotGame(), 0, "fill").state;
    expect(isSolvedState(wrong)).toBe(false);
  });

  it("solves when the filled set matches the solution with marks elsewhere", () => {
    let state = dotGame();
    state = applyCell(state, 0, "mark").state;
    const solved = applyCell(state, 12, "fill");
    expect(solved.justSolved).toBe(true);
    expect(isSolvedState(solved.state)).toBe(true);
  });
});

describe("drag strokes", () => {
  function runStroke(
    state: GameState,
    indices: number[],
    tool: "fill" | "mark",
  ): { state: GameState; stroke: Stroke | null; justSolved: boolean } {
    const [first, ...rest] = indices;
    if (first === undefined) return { state, stroke: null, justSolved: false };
    const begin = beginStroke(state, first, tool);
    let current = begin.state;
    let stroke = begin.stroke;
    let justSolved = begin.justSolved;
    for (const index of rest) {
      if (stroke === null) break;
      const step = continueStroke(current, stroke, index);
      current = step.state;
      stroke = step.stroke;
      justSolved = step.justSolved;
    }
    return { state: current, stroke, justSolved };
  }

  it("paints every cell in the stroke with the pressed cell's outcome", () => {
    const result = runStroke(stepsGame(), [0, 1, 2], "fill");
    expect(result.stroke?.outcome).toBe("filled");
    expect(result.state.history.present().slice(0, 3)).toEqual([
      "filled",
      "filled",
      "filled",
    ]);
    expect(result.justSolved).toBe(false);
  });

  it("keeps a whole stroke as one history entry", () => {
    const state = runStroke(stepsGame(), [0, 1, 2], "fill").state;
    expect(state.history.snapshot().entries).toHaveLength(2);
    expect(state.history.canUndo()).toBe(true);
    const back = undo(state);
    expect(back.history.present()).toEqual(new Array(25).fill("empty"));
    expect(redo(back).history.present().slice(0, 3)).toEqual([
      "filled",
      "filled",
      "filled",
    ]);
  });

  it("erases across the stroke when it starts on a filled cell", () => {
    const filled = runStroke(stepsGame(), [0, 1, 2], "fill").state;
    const erased = runStroke(filled, [1, 0, 2], "fill");
    expect(erased.stroke?.outcome).toBe("empty");
    expect(erased.state.history.present().slice(0, 3)).toEqual([
      "empty",
      "empty",
      "empty",
    ]);
    expect(erased.state.history.snapshot().entries).toHaveLength(3);
    expect(undo(erased.state).history.present().slice(0, 3)).toEqual([
      "filled",
      "filled",
      "filled",
    ]);
  });

  it("cross-out strokes mark cells and replace other states", () => {
    const filled = applyCell(stepsGame(), 4, "fill").state;
    const result = runStroke(filled, [3, 4], "mark");
    expect(result.stroke?.outcome).toBe("marked");
    expect(result.state.history.present().slice(3, 5)).toEqual([
      "marked",
      "marked",
    ]);
  });

  it("ignores cells that already carry the stroke's outcome", () => {
    const begin = beginStroke(stepsGame(), 0, "fill");
    const again = continueStroke(begin.state, begin.stroke!, 0);
    expect(again.state).toBe(begin.state);
    expect(again.stroke).toBe(begin.stroke);
    expect(again.justSolved).toBe(false);
    expect(again.state.history.snapshot().entries).toHaveLength(2);
  });

  it("clears redo when a stroke starts", () => {
    let state = applyCell(stepsGame(), 0, "fill").state;
    state = undo(state);
    expect(state.history.canRedo()).toBe(true);
    state = runStroke(state, [3, 4], "fill").state;
    expect(state.history.canRedo()).toBe(false);
    expect(state.history.snapshot().entries).toHaveLength(2);
    expect(state.history.present().slice(3, 5)).toEqual(["filled", "filled"]);
  });

  it("reports a solve mid-stroke once and locks the board", () => {
    const roof = newGame("casual", 5, "roof", null);
    const first = beginStroke(roof, 0, "fill");
    expect(first.justSolved).toBe(false);
    let state = first.state;
    let stroke = first.stroke!;
    for (const index of [1, 2, 3]) {
      const step = continueStroke(state, stroke, index);
      expect(step.justSolved).toBe(false);
      state = step.state;
      stroke = step.stroke!;
    }
    const last = continueStroke(state, stroke, 4);
    expect(last.justSolved).toBe(true);
    expect(isSolvedState(last.state)).toBe(true);

    expect(beginStroke(last.state, 0, "fill")).toEqual({
      state: last.state,
      stroke: null,
      justSolved: false,
    });
    expect(continueStroke(last.state, last.stroke!, 0)).toEqual({
      state: last.state,
      stroke: null,
      justSolved: false,
    });
  });

  it("rejects indices outside the grid", () => {
    const state = stepsGame();
    expect(() => beginStroke(state, -1, "fill")).toThrow(RangeError);
    expect(() => beginStroke(state, 25, "fill")).toThrow(RangeError);
    expect(() => beginStroke(state, 1.5, "fill")).toThrow(RangeError);
    const begin = beginStroke(state, 0, "fill");
    expect(() => continueStroke(begin.state, begin.stroke!, 25)).toThrow(RangeError);
    expect(() => continueStroke(begin.state, begin.stroke!, 0.5)).toThrow(RangeError);
  });
});

describe("strokePath", () => {
  it("fills skipped cells along a row in either direction", () => {
    expect(strokePath(0, 4, 5)).toEqual([1, 2, 3, 4]);
    expect(strokePath(29, 25, 10)).toEqual([28, 27, 26, 25]);
  });

  it("fills skipped cells along a column in either direction", () => {
    expect(strokePath(0, 40, 10)).toEqual([10, 20, 30, 40]);
    expect(strokePath(44, 4, 10)).toEqual([34, 24, 14, 4]);
  });

  it("jumps straight to the target when both row and column change", () => {
    expect(strokePath(0, 33, 10)).toEqual([33]);
    expect(strokePath(12, 7, 5)).toEqual([7]);
  });

  it("returns nothing for the same cell and the target when there is no previous cell", () => {
    expect(strokePath(5, 5, 10)).toEqual([]);
    expect(strokePath(null, 7, 10)).toEqual([7]);
  });

  it("rejects indices outside the grid", () => {
    expect(() => strokePath(0, 25, 5)).toThrow(RangeError);
    expect(() => strokePath(0, -1, 5)).toThrow(RangeError);
    expect(() => strokePath(30, 0, 5)).toThrow(RangeError);
  });
});

describe("applyHint", () => {
  it("reveals a forced cell as an undoable history entry", () => {
    const state = stepsGame();
    const result = applyHint(state);
    expect(result.hint).toEqual({
      kind: "reveal",
      index: 12,
      state: "filled",
      line: { type: "row", number: 3, clue: [3] },
    });
    expect(result.justSolved).toBe(false);
    expect(result.state.history.present()[12]).toBe("filled");
    expect(result.state.history.canUndo()).toBe(true);
    expect(undo(result.state).history.present()[12]).toBe("empty");
  });

  it("reports a contradiction without changing the board or history", () => {
    const marked = applyCell(stepsGame(), 0, "mark").state;
    const result = applyHint(marked);
    expect(result.hint).toEqual({
      kind: "contradiction",
      line: { type: "column", number: 1, clue: [5] },
    });
    expect(result.justSolved).toBe(false);
    expect(result.state).toBe(marked);
    expect(result.state.history.snapshot().entries).toHaveLength(2);
  });

  it("can finish the puzzle and reports the solve", () => {
    let state = stepsGame();
    for (const index of solutionIndices(state)) {
      if (index !== 0) state = applyCell(state, index, "fill").state;
    }
    for (const index of [1, 2, 3, 4]) state = applyCell(state, index, "mark").state;
    expect(isSolvedState(state)).toBe(false);

    const result = applyHint(state);
    expect(result.hint).toEqual({
      kind: "reveal",
      index: 0,
      state: "filled",
      line: { type: "row", number: 1, clue: [1] },
    });
    expect(result.justSolved).toBe(true);
    expect(isSolvedState(result.state)).toBe(true);
  });

  it("reveals marks first on a blank line before filling later cells", () => {
    const result = applyHint(dotGame());
    expect(result.hint).toEqual({
      kind: "reveal",
      index: 0,
      state: "marked",
      line: { type: "row", number: 1, clue: [0] },
    });
    expect(result.justSolved).toBe(false);
    expect(result.state.history.present()[0]).toBe("marked");
  });
});

describe("undo and redo", () => {
  it("walks grid snapshots and is a no-op at the ends", () => {
    let state = stepsGame();
    expect(undo(state)).toBe(state);
    expect(redo(state)).toBe(state);

    state = applyCell(state, 0, "fill").state;
    state = applyCell(state, 1, "fill").state;
    const back = undo(state);
    expect(back.history.present()[1]).toBe("empty");
    expect(back.history.present()[0]).toBe("filled");
    expect(redo(back).history.present()[1]).toBe("filled");
    const first = undo(back);
    expect(first.history.canUndo()).toBe(false);
    expect(undo(first)).toBe(first);
  });

  it("clears redo on a new action", () => {
    let state = stepsGame();
    state = applyCell(state, 0, "fill").state;
    state = applyCell(state, 1, "fill").state;
    state = undo(state);
    expect(state.history.canRedo()).toBe(true);
    state = applyCell(state, 2, "fill").state;
    expect(state.history.canRedo()).toBe(false);
    expect(state.history.present()[1]).toBe("empty");
    expect(state.history.present()[2]).toBe("filled");
  });
});

describe("newPuzzle, setSize and setMode", () => {
  it("newPuzzle restarts a casual game with a different picture", () => {
    let state = stepsGame();
    state = applyCell(state, 0, "fill").state;
    state = applyCell(state, 1, "mark").state;
    const next = newPuzzle(state, createRng("again"));
    expect(next.mode).toBe("casual");
    expect(next.size).toBe(5);
    expect(next.pictureId).not.toBe("steps");
    expect(next.history.present()).toEqual(new Array(25).fill("empty"));
    expect(next.history.canUndo()).toBe(false);
  });

  it("newPuzzle does nothing in daily mode", () => {
    const daily = newDailyGame(TODAY);
    expect(newPuzzle(daily, createRng("again"))).toBe(daily);
  });

  it("setSize starts a new casual puzzle of the new size", () => {
    let state = stepsGame();
    state = applyCell(state, 0, "fill").state;
    const next = setSize(state, 10, createRng("size"));
    expect(next.mode).toBe("casual");
    expect(next.size).toBe(10);
    expect(next.dayKey).toBeNull();
    expect(pictureById(10, next.pictureId)).toBeDefined();
    expect(next.history.present()).toEqual(new Array(100).fill("empty"));
    expect(next.history.canUndo()).toBe(false);
  });

  it("setSize ignores the current size and daily mode", () => {
    const state = stepsGame();
    expect(setSize(state, 5, createRng("same"))).toBe(state);
    const daily = newDailyGame(TODAY);
    expect(setSize(daily, 15, createRng("daily"))).toBe(daily);
  });

  it("setMode switches to today's daily and back to a fresh casual game", () => {
    const casual = stepsGame();
    const daily = setMode(casual, "daily", createRng("mode"), TODAY);
    expect(daily.mode).toBe("daily");
    expect(daily.size).toBe(10);
    expect(daily.dayKey).toBe(TODAY_KEY);
    expect(daily.pictureId).toBe(dailyPicture(TODAY).id);

    const back = setMode(daily, "casual", createRng("mode"), TODAY);
    expect(back.mode).toBe("casual");
    expect(back.size).toBe(10);
    expect(back.dayKey).toBeNull();
    expect(back.pictureId).not.toBe(daily.pictureId);
    expect(back.history.present()).toEqual(new Array(100).fill("empty"));
  });

  it("setMode is a no-op for the current mode", () => {
    const state = stepsGame();
    expect(setMode(state, "casual", createRng("noop"), TODAY)).toBe(state);
    const daily = newDailyGame(TODAY);
    expect(setMode(daily, "daily", createRng("noop"), TODAY)).toBe(daily);
  });

  it("keeps records untouched when the puzzle is replaced", () => {
    const stats = recordSolve(emptyStats(), 5, 1234);
    const next = newPuzzle(stepsGame(), createRng("keep"));
    expect(next.pictureId).not.toBe("steps");
    expect(stats.easy).toEqual({ solved: 1, bestMs: 1234 });
  });
});

describe("recordSolve", () => {
  it("counts casual solves per size and keeps the best time", () => {
    let stats = emptyStats();
    stats = recordSolve(stats, 5, 4200);
    expect(stats.easy).toEqual({ solved: 1, bestMs: 4200 });
    stats = recordSolve(stats, 5, 3100.4);
    expect(stats.easy).toEqual({ solved: 2, bestMs: 3100 });
    stats = recordSolve(stats, 5, 9000);
    expect(stats.easy).toEqual({ solved: 3, bestMs: 3100 });
    expect(stats.medium).toEqual({ solved: 0, bestMs: null });
    expect(stats.daily).toEqual({ lastSolvedDay: null, lastMs: null });
  });

  it("maps 10x10 to medium and 15x15 to hard", () => {
    let stats = emptyStats();
    stats = recordSolve(stats, 10, 5000);
    stats = recordSolve(stats, 15, 6000);
    expect(stats.medium).toEqual({ solved: 1, bestMs: 5000 });
    expect(stats.hard).toEqual({ solved: 1, bestMs: 6000 });
    expect(stats.easy).toEqual({ solved: 0, bestMs: null });
  });

  it("counts a daily solve in medium and records the daily result", () => {
    let stats = emptyStats();
    stats = recordSolve(stats, 10, 8000, "2026-12-28");
    stats = recordSolve(stats, 10, 6000, TODAY_KEY);
    expect(stats.medium).toEqual({ solved: 2, bestMs: 6000 });
    expect(stats.daily).toEqual({ lastSolvedDay: TODAY_KEY, lastMs: 6000 });
  });

  it("never mutates the stats it was given", () => {
    const before = serializeStats(emptyStats());
    const after = recordSolve(before, 10, 2000, TODAY_KEY);
    expect(before).toEqual(emptyStats());
    expect(after).not.toBe(before);
  });

  it("never records a best time below 1 ms", () => {
    const stats = recordSolve(emptyStats(), 5, 0);
    expect(stats.easy).toEqual({ solved: 1, bestMs: 1 });
  });

  it("rejects invalid inputs", () => {
    expect(() => recordSolve(emptyStats(), 5, Number.NaN)).toThrow(RangeError);
    expect(() => recordSolve(emptyStats(), 5, -1)).toThrow(RangeError);
    expect(() => recordSolve(emptyStats(), 5, 1000, TODAY_KEY)).toThrow(RangeError);
    expect(() => recordSolve(emptyStats(), 10, 1000, "today")).toThrow(RangeError);
  });
});

describe("stats storage", () => {
  it("round-trips through serialize and parse", () => {
    let stats = emptyStats();
    stats = recordSolve(stats, 5, 1500);
    stats = recordSolve(stats, 15, 9000);
    stats = recordSolve(stats, 10, 4000, TODAY_KEY);
    expect(parseStats(JSON.parse(JSON.stringify(serializeStats(stats))))).toEqual(stats);
  });

  it("parses an empty stats record", () => {
    expect(parseStats(JSON.parse(JSON.stringify(emptyStats())))).toEqual(emptyStats());
  });

  it("rejects malformed records", () => {
    const good = serializeStats(emptyStats());
    expect(parseStats(null)).toBeNull();
    expect(parseStats([])).toBeNull();
    expect(parseStats("stats")).toBeNull();
    expect(parseStats({ ...good, daily: undefined })).toBeNull();
    expect(parseStats({ ...good, easy: { solved: -1, bestMs: null } })).toBeNull();
    expect(parseStats({ ...good, easy: { solved: 1.5, bestMs: 100 } })).toBeNull();
    expect(parseStats({ ...good, easy: { solved: 0, bestMs: 100 } })).toBeNull();
    expect(parseStats({ ...good, easy: { solved: 2, bestMs: null } })).toBeNull();
    expect(parseStats({ ...good, hard: { solved: 1, bestMs: 0 } })).toBeNull();
    expect(parseStats({ ...good, hard: { solved: 1, bestMs: Number.POSITIVE_INFINITY } })).toBeNull();
    expect(parseStats({ ...good, daily: { lastSolvedDay: TODAY_KEY, lastMs: null } })).toBeNull();
    expect(parseStats({ ...good, daily: { lastSolvedDay: null, lastMs: 100 } })).toBeNull();
    expect(parseStats({ ...good, daily: { lastSolvedDay: "29/12/2026", lastMs: 100 } })).toBeNull();
    expect(parseStats({ ...good, daily: { lastSolvedDay: TODAY_KEY, lastMs: -5 } })).toBeNull();
  });
});

describe("save storage", () => {
  function playedSteps(): GameState {
    let state = stepsGame();
    state = applyCell(state, 0, "fill").state;
    state = applyCell(state, 1, "mark").state;
    state = undo(state);
    return state;
  }

  it("round-trips an in-progress game including the redo stack", () => {
    const state = playedSteps();
    const save = serializeSave(state, 1234.5);
    expect(save.entries).toHaveLength(3);
    expect(save.index).toBe(1);
    expect(save.elapsedMs).toBe(1234.5);

    const parsed = parseSavedGame(JSON.parse(JSON.stringify(save)));
    expect(parsed).toEqual(save);
    const restored = restoreSave(parsed!, TODAY_KEY);
    expect(restored?.history.present()).toEqual(state.history.present());
    expect(restored?.history.canUndo()).toBe(true);
    expect(restored?.history.canRedo()).toBe(true);
    expect(restored?.pictureId).toBe("steps");
    expect(restored?.mode).toBe("casual");
    expect(restored?.dayKey).toBeNull();
  });

  it("restores a same-day daily save and rejects a stale one", () => {
    let daily = newDailyGame(TODAY);
    daily = applyCell(daily, 0, "fill").state;
    const save = serializeSave(daily, 200);
    expect(restoreSave(parseSavedGame(save)!, TODAY_KEY)?.pictureId).toBe(daily.pictureId);
    expect(restoreSave(parseSavedGame(save)!, "2026-12-30")).toBeNull();
  });

  it("rejects a save whose puzzle was already solved", () => {
    const solved = applyCell(dotGame(), 12, "fill").state;
    const save = serializeSave(solved, 300);
    expect(restoreSave(parseSavedGame(save)!, TODAY_KEY)).toBeNull();
  });

  it("rejects malformed saves", () => {
    const good = serializeSave(playedSteps(), 100);
    expect(parseSavedGame(null)).toBeNull();
    expect(parseSavedGame({ ...good, mode: "speedrun" })).toBeNull();
    expect(parseSavedGame({ ...good, size: 7 })).toBeNull();
    expect(parseSavedGame({ ...good, pictureId: "stripes" })).toBeNull();
    expect(parseSavedGame({ ...good, dayKey: TODAY_KEY })).toBeNull();
    expect(parseSavedGame({ ...good, mode: "daily", size: 5, dayKey: TODAY_KEY })).toBeNull();
    expect(parseSavedGame({ ...good, mode: "daily", dayKey: null })).toBeNull();
    expect(parseSavedGame({ ...good, mode: "daily", dayKey: "29-12-2026" })).toBeNull();
    expect(parseSavedGame({ ...good, elapsedMs: -1 })).toBeNull();
    expect(parseSavedGame({ ...good, elapsedMs: Number.NaN })).toBeNull();
    expect(parseSavedGame({ ...good, entries: [] })).toBeNull();
    expect(parseSavedGame({ ...good, entries: "grids" })).toBeNull();
    expect(parseSavedGame({ ...good, index: 3 })).toBeNull();
    expect(parseSavedGame({ ...good, index: -1 })).toBeNull();
    expect(parseSavedGame({ ...good, index: 0.5 })).toBeNull();
    expect(parseSavedGame({ ...good, entries: [new Array(24).fill("empty")] })).toBeNull();

    const notEmptyFirst = good.entries.map((grid) => [...grid]);
    notEmptyFirst[0]![0] = "filled";
    expect(parseSavedGame({ ...good, entries: notEmptyFirst })).toBeNull();

    const badMark = good.entries.map((grid) => [...grid]);
    badMark[1]![0] = "shaded" as unknown as "filled";
    expect(parseSavedGame({ ...good, entries: badMark })).toBeNull();
  });

  it("rejects a non-finite elapsedMs on serialize", () => {
    expect(() => serializeSave(stepsGame(), Number.NaN)).toThrow(RangeError);
    expect(() => serializeSave(stepsGame(), -5)).toThrow(RangeError);
  });
});

describe("puzzleFor", () => {
  it("derives the puzzle from the state's picture", () => {
    const state = stepsGame();
    const puzzle = puzzleFor(state);
    expect(puzzle.size).toBe(5);
    expect(puzzle.solution.filter(Boolean)).toHaveLength(15);
    expect(puzzle.clues.rows[0]).toEqual([1]);
  });
});

describe("catalogue integrity through state", () => {
  it("every picture can be started as a game", () => {
    for (const size of [5, 10, 15] as const) {
      for (const picture of picturesForSize(size)) {
        const state = newGame("casual", size, picture.id, null);
        expect(isSolvedState(state), picture.id).toBe(false);
      }
    }
  });

  it("a solved casual save is refused by restoreSave for any size", () => {
    const stats: NonogramStats = recordSolve(emptyStats(), 5, 10);
    expect(stats.easy.solved).toBe(1);
    const state = solveByFilling(stepsGame());
    expect(isSolvedState(state)).toBe(true);
    const save: SavedGame = serializeSave(state, 10);
    expect(parseSavedGame(save)).not.toBeNull();
    expect(restoreSave(parseSavedGame(save)!, TODAY_KEY)).toBeNull();
    expect(dayKey(TODAY)).toBe(TODAY_KEY);
  });
});
