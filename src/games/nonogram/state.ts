import { createHistory, createHistoryFrom, type History } from "../../kit/history";
import type { Rng } from "../../kit/rng";
import { dayKey as dayKeyOf } from "../../kit/daily";
import {
  dailyPicture,
  hintFor,
  isSolved,
  pickPicture,
  puzzleFromPicture,
  type CellMark,
  type Grid,
  type HintResult,
  type Picture,
  type Puzzle,
  type Size,
} from "./engine/nonogram";
import { pictureById } from "./engine/pictures";

export type Mode = "casual" | "daily";
export type Tool = "fill" | "mark";

export interface GameState {
  mode: Mode;
  size: Size;
  pictureId: string;
  dayKey: string | null;
  history: History<Grid>;
}

export interface Transition {
  state: GameState;
  justSolved: boolean;
}

export interface HintTransition {
  state: GameState;
  hint: HintResult;
  justSolved: boolean;
}

export interface SavedGame {
  mode: Mode;
  size: Size;
  pictureId: string;
  dayKey: string | null;
  entries: readonly Grid[];
  index: number;
  elapsedMs: number;
}

export interface SolveStats {
  solved: number;
  bestMs: number | null;
}

export interface DailyStats {
  lastSolvedDay: string | null;
  lastMs: number | null;
}

export interface NonogramStats {
  easy: SolveStats;
  medium: SolveStats;
  hard: SolveStats;
  daily: DailyStats;
}

export const SAVE_KEY = "brainfrizz.nonogram.save.v1";
export const STATS_KEY = "brainfrizz.nonogram.stats.v1";

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMode(value: unknown): value is Mode {
  return value === "casual" || value === "daily";
}

function isSize(value: unknown): value is Size {
  return value === 5 || value === 10 || value === 15;
}

function isDayKey(value: unknown): value is string {
  return typeof value === "string" && DAY_KEY.test(value);
}

function freshGrid(size: Size): CellMark[] {
  return new Array<CellMark>(size * size).fill("empty");
}

function copyGrid(grid: Grid): Grid {
  return [...grid];
}

export function newGame(
  mode: Mode,
  size: Size,
  pictureId: string,
  dayKey: string | null,
): GameState {
  if (!pictureById(size, pictureId)) {
    throw new RangeError(`Unknown ${size}×${size} picture "${pictureId}"`);
  }
  if (mode === "daily") {
    if (size !== 10) throw new RangeError("The daily puzzle is always 10×10");
    if (!isDayKey(dayKey)) {
      throw new RangeError("Daily puzzles need a YYYY-MM-DD day key");
    }
  } else if (dayKey !== null) {
    throw new RangeError("Casual puzzles must not carry a day key");
  }
  return {
    mode,
    size,
    pictureId,
    dayKey,
    history: createHistory(freshGrid(size)),
  };
}

export function newCasualGame(size: Size, rng: Rng, avoidId?: string): GameState {
  const picture = pickPicture(size, rng, avoidId);
  return newGame("casual", size, picture.id, null);
}

export function newDailyGame(today: Date): GameState {
  const picture = dailyPicture(today);
  return newGame("daily", 10, picture.id, dayKeyOf(today));
}

export function pictureFor(state: GameState): Picture {
  const picture = pictureById(state.size, state.pictureId);
  if (!picture) {
    throw new RangeError(`Unknown ${state.size}×${state.size} picture "${state.pictureId}"`);
  }
  return picture;
}

export function puzzleFor(state: GameState): Puzzle {
  return puzzleFromPicture(pictureFor(state));
}

export function isSolvedState(state: GameState): boolean {
  return isSolved(puzzleFor(state), state.history.present());
}

function replaceHistory(state: GameState, history: History<Grid>): GameState {
  return { ...state, history };
}

export function applyCell(state: GameState, index: number, tool: Tool): Transition {
  const cells = state.size * state.size;
  if (!Number.isInteger(index) || index < 0 || index >= cells) {
    throw new RangeError(`Cell index ${index} is out of range for ${state.size}×${state.size}`);
  }
  if (isSolvedState(state)) return { state, justSolved: false };

  const grid = state.history.present();
  const nextGrid = [...grid];
  const cell = nextGrid[index]!;
  nextGrid[index] =
    tool === "fill"
      ? cell === "filled"
        ? "empty"
        : "filled"
      : cell === "marked"
        ? "empty"
        : "marked";

  const history = createHistoryFrom(state.history.snapshot());
  history.push(nextGrid);
  const next = replaceHistory(state, history);
  return { state: next, justSolved: isSolvedState(next) };
}

export function applyHint(state: GameState): HintTransition {
  if (isSolvedState(state)) return { state, hint: { kind: "none" }, justSolved: false };

  const puzzle = puzzleFor(state);
  const grid = state.history.present();
  const hint = hintFor(puzzle, grid);
  if (hint.kind !== "reveal") return { state, hint, justSolved: false };

  const nextGrid = [...grid];
  nextGrid[hint.index] = hint.state;
  const history = createHistoryFrom(state.history.snapshot());
  history.push(nextGrid);
  const next = replaceHistory(state, history);
  return { state: next, hint, justSolved: isSolved(puzzle, nextGrid) };
}

export function undo(state: GameState): GameState {
  if (isSolvedState(state)) return state;
  const history = createHistoryFrom(state.history.snapshot());
  if (history.undo() === null) return state;
  return replaceHistory(state, history);
}

export function redo(state: GameState): GameState {
  if (isSolvedState(state)) return state;
  const history = createHistoryFrom(state.history.snapshot());
  if (history.redo() === null) return state;
  return replaceHistory(state, history);
}

export function setMode(
  state: GameState,
  mode: Mode,
  rng: Rng,
  today: Date,
): GameState {
  if (mode === state.mode) return state;
  if (mode === "daily") return newDailyGame(today);
  return newCasualGame(state.size, rng, state.pictureId);
}

export function setSize(state: GameState, size: Size, rng: Rng): GameState {
  if (state.mode === "daily" || size === state.size) return state;
  return newCasualGame(size, rng, state.pictureId);
}

export function newPuzzle(state: GameState, rng: Rng): GameState {
  if (state.mode === "daily") return state;
  return newCasualGame(state.size, rng, state.pictureId);
}

function sizeBucket(size: Size): "easy" | "medium" | "hard" {
  if (size === 5) return "easy";
  if (size === 10) return "medium";
  return "hard";
}

export function emptyStats(): NonogramStats {
  return {
    easy: { solved: 0, bestMs: null },
    medium: { solved: 0, bestMs: null },
    hard: { solved: 0, bestMs: null },
    daily: { lastSolvedDay: null, lastMs: null },
  };
}

function recordOne(record: SolveStats, ms: number): SolveStats {
  return {
    solved: record.solved + 1,
    bestMs: record.bestMs === null ? ms : Math.min(record.bestMs, ms),
  };
}

export function recordSolve(
  stats: NonogramStats,
  size: Size,
  elapsedMs: number,
  dailyDayKey: string | null = null,
): NonogramStats {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError(`elapsedMs must be a non-negative number, got ${elapsedMs}`);
  }
  if (dailyDayKey !== null) {
    if (size !== 10) throw new RangeError("Daily solves are always 10×10");
    if (!isDayKey(dailyDayKey)) {
      throw new RangeError(`Invalid daily day key "${dailyDayKey}"`);
    }
  }

  const ms = Math.max(1, Math.round(elapsedMs));
  const next = serializeStats(stats);
  const bucket = sizeBucket(size);
  next[bucket] = recordOne(next[bucket], ms);
  if (dailyDayKey !== null) {
    next.daily = { lastSolvedDay: dailyDayKey, lastMs: ms };
  }
  return next;
}

export function serializeStats(stats: NonogramStats): NonogramStats {
  return {
    easy: { ...stats.easy },
    medium: { ...stats.medium },
    hard: { ...stats.hard },
    daily: { ...stats.daily },
  };
}

function parseSolveStats(value: unknown): SolveStats | null {
  if (!isRecord(value)) return null;
  const { solved, bestMs } = value;
  if (typeof solved !== "number" || !Number.isInteger(solved) || solved < 0) {
    return null;
  }
  if (solved === 0) return bestMs === null ? { solved, bestMs: null } : null;
  if (typeof bestMs !== "number" || !Number.isFinite(bestMs) || bestMs <= 0) {
    return null;
  }
  return { solved, bestMs };
}

function parseDailyStats(value: unknown): DailyStats | null {
  if (!isRecord(value)) return null;
  const { lastSolvedDay, lastMs } = value;
  if (lastSolvedDay === null && lastMs === null) {
    return { lastSolvedDay: null, lastMs: null };
  }
  if (!isDayKey(lastSolvedDay)) return null;
  if (typeof lastMs !== "number" || !Number.isFinite(lastMs) || lastMs < 0) {
    return null;
  }
  return { lastSolvedDay, lastMs };
}

export function parseStats(value: unknown): NonogramStats | null {
  if (!isRecord(value)) return null;
  const easy = parseSolveStats(value.easy);
  const medium = parseSolveStats(value.medium);
  const hard = parseSolveStats(value.hard);
  const daily = parseDailyStats(value.daily);
  if (!easy || !medium || !hard || !daily) return null;
  return { easy, medium, hard, daily };
}

export function serializeSave(state: GameState, elapsedMs: number): SavedGame {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError(`elapsedMs must be a non-negative number, got ${elapsedMs}`);
  }
  const { entries, index } = state.history.snapshot();
  return {
    mode: state.mode,
    size: state.size,
    pictureId: state.pictureId,
    dayKey: state.dayKey,
    entries: entries.map(copyGrid),
    index,
    elapsedMs,
  };
}

export function restoreSave(save: SavedGame, todayKey: string): GameState | null {
  if (save.mode === "daily" && save.dayKey !== todayKey) return null;
  const state: GameState = {
    mode: save.mode,
    size: save.size,
    pictureId: save.pictureId,
    dayKey: save.dayKey,
    history: createHistoryFrom({
      entries: save.entries.map(copyGrid),
      index: save.index,
    }),
  };
  if (isSolvedState(state)) return null;
  return state;
}

function parseGrid(value: unknown, size: Size): Grid | null {
  if (!Array.isArray(value) || value.length !== size * size) return null;
  const cells: CellMark[] = [];
  for (const cell of value) {
    if (cell !== "empty" && cell !== "filled" && cell !== "marked") return null;
    cells.push(cell);
  }
  return cells;
}

export function parseSavedGame(value: unknown): SavedGame | null {
  if (!isRecord(value)) return null;
  const { mode, size, pictureId, dayKey, entries, index, elapsedMs } = value;
  if (!isMode(mode) || !isSize(size)) return null;
  if (typeof pictureId !== "string" || !pictureById(size, pictureId)) return null;
  if (mode === "daily") {
    if (size !== 10 || !isDayKey(dayKey)) return null;
  } else if (dayKey !== null) {
    return null;
  }
  if (typeof elapsedMs !== "number" || !Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return null;
  }
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const grids: Grid[] = [];
  for (const raw of entries) {
    const grid = parseGrid(raw, size);
    if (!grid) return null;
    grids.push(grid);
  }
  const first = grids[0]!;
  if (first.some((cell) => cell !== "empty")) return null;
  if (
    typeof index !== "number" ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= grids.length
  ) {
    return null;
  }
  return {
    mode,
    size,
    pictureId,
    dayKey: dayKey as string | null,
    entries: grids,
    index,
    elapsedMs,
  };
}
