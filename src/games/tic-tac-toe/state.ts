import { createHistory, createHistoryFrom, type History } from "../../kit/history";
import { createRng, type Rng } from "../../kit/rng";
import {
  emptyOutcomeRecord,
  parseOutcomeRecord,
  recordOutcome,
  type Outcome,
  type OutcomeRecord,
} from "../../kit/stats";
import {
  applyMove,
  chooseComputerMove,
  createEmptyBoard,
  isFull,
  sideToMove,
  winnerOf,
  type Board,
  type Cell,
  type Difficulty,
  type Mark,
  type Mode,
} from "./engine/tic-tac-toe";

export type SnapshotStatus = "playing" | "won" | "draw";

export interface GameSnapshot {
  board: Board;
  turn: Mark;
  status: SnapshotStatus;
  winner: Mark | null;
  line: readonly [number, number, number] | null;
}

export interface GameState {
  mode: Mode;
  difficulty: Difficulty;
  seed: number;
  statsRecorded: boolean;
  history: History<GameSnapshot>;
}

export interface Transition {
  state: GameState;
  outcome: Outcome | null;
}

export interface SavedGame {
  mode: Mode;
  difficulty: Difficulty;
  seed: number;
  statsRecorded: boolean;
  entries: readonly GameSnapshot[];
  index: number;
  elapsedMs: number;
}

export interface TicTacToeStats {
  easy: OutcomeRecord;
  medium: OutcomeRecord;
  hard: OutcomeRecord;
}

export const SAVE_KEY = "brainfrizz.tic-tac-toe.save.v1";
export const STATS_KEY = "brainfrizz.tic-tac-toe.stats.v1";

const BOARD_SIZE = 9;
const MAX_SEED = 0xffffffff;

function freshSnapshot(): GameSnapshot {
  return {
    board: createEmptyBoard(),
    turn: "X",
    status: "playing",
    winner: null,
    line: null,
  };
}

function snapshotFromBoard(board: Board): GameSnapshot {
  const win = winnerOf(board);
  const status: SnapshotStatus = win ? "won" : isFull(board) ? "draw" : "playing";
  return {
    board,
    turn: sideToMove(board),
    status,
    winner: win ? win.player : null,
    line: win ? win.line : null,
  };
}

function copySnapshot(snapshot: GameSnapshot): GameSnapshot {
  return {
    board: [...snapshot.board],
    turn: snapshot.turn,
    status: snapshot.status,
    winner: snapshot.winner,
    line: snapshot.line,
  };
}

function boardCode(board: Board): string {
  let code = "";
  for (const cell of board) code += cell ?? "-";
  return code;
}

function computerRng(seed: number, board: Board): Rng {
  return createRng(`${seed}:${boardCode(board)}`);
}

export function newGame(
  mode: Mode,
  difficulty: Difficulty,
  seed: number,
): GameState {
  return {
    mode,
    difficulty,
    seed: seed >>> 0,
    statsRecorded: false,
    history: createHistory(freshSnapshot()),
  };
}

export function applyPlayerMove(state: GameState, index: number): Transition {
  const current = state.history.present();
  if (current.status !== "playing") {
    throw new RangeError("Cannot move after the game has ended");
  }

  const afterPlayer = snapshotFromBoard(
    applyMove(current.board, index, current.turn),
  );
  let entry = afterPlayer;

  if (state.mode === "computer" && afterPlayer.status === "playing") {
    const rng = computerRng(state.seed, afterPlayer.board);
    const reply = chooseComputerMove(afterPlayer.board, state.difficulty, rng);
    entry = snapshotFromBoard(
      applyMove(afterPlayer.board, reply, sideToMove(afterPlayer.board)),
    );
  }

  const history = createHistoryFrom(state.history.snapshot());
  history.push(entry);

  let outcome: Outcome | null = null;
  let statsRecorded = state.statsRecorded;
  if (state.mode === "computer" && entry.status !== "playing" && !statsRecorded) {
    outcome =
      entry.status === "draw" ? "draw" : entry.winner === "X" ? "win" : "loss";
    statsRecorded = true;
  }

  return { state: { ...state, statsRecorded, history }, outcome };
}

export function undo(state: GameState): Transition {
  const history = createHistoryFrom(state.history.snapshot());
  if (history.undo() === null) return { state, outcome: null };
  return { state: { ...state, history }, outcome: null };
}

export function redo(state: GameState): Transition {
  const history = createHistoryFrom(state.history.snapshot());
  if (history.redo() === null) return { state, outcome: null };
  return { state: { ...state, history }, outcome: null };
}

export function setMode(state: GameState, mode: Mode, seed: number): GameState {
  return newGame(mode, state.difficulty, seed);
}

export function setDifficulty(
  state: GameState,
  difficulty: Difficulty,
  seed: number,
): GameState {
  return newGame(state.mode, difficulty, seed);
}

export function emptyStats(): TicTacToeStats {
  return {
    easy: emptyOutcomeRecord(),
    medium: emptyOutcomeRecord(),
    hard: emptyOutcomeRecord(),
  };
}

export function recordOutcomeFor(
  stats: TicTacToeStats,
  difficulty: Difficulty,
  outcome: Outcome,
): TicTacToeStats {
  return {
    easy: difficulty === "easy" ? recordOutcome(stats.easy, outcome) : stats.easy,
    medium:
      difficulty === "medium" ? recordOutcome(stats.medium, outcome) : stats.medium,
    hard: difficulty === "hard" ? recordOutcome(stats.hard, outcome) : stats.hard,
  };
}

export function serializeStats(stats: TicTacToeStats): TicTacToeStats {
  return {
    easy: { ...stats.easy },
    medium: { ...stats.medium },
    hard: { ...stats.hard },
  };
}

export function parseStats(value: unknown): TicTacToeStats | null {
  if (!isRecord(value)) return null;
  const easy = parseOutcomeRecord(value.easy);
  const medium = parseOutcomeRecord(value.medium);
  const hard = parseOutcomeRecord(value.hard);
  if (!easy || !medium || !hard) return null;
  return { easy, medium, hard };
}

export function serializeSave(state: GameState, elapsedMs: number): SavedGame {
  const { entries, index } = state.history.snapshot();
  return {
    mode: state.mode,
    difficulty: state.difficulty,
    seed: state.seed,
    statsRecorded: state.statsRecorded,
    entries: entries.map(copySnapshot),
    index,
    elapsedMs,
  };
}

export function stateFromSave(save: SavedGame): GameState {
  return {
    mode: save.mode,
    difficulty: save.difficulty,
    seed: save.seed,
    statsRecorded: save.statsRecorded,
    history: createHistoryFrom({
      entries: save.entries.map(copySnapshot),
      index: save.index,
    }),
  };
}

export function parseSavedGame(value: unknown): SavedGame | null {
  if (!isRecord(value)) return null;

  const { mode, difficulty, seed, statsRecorded, elapsedMs } = value;
  if (!isMode(mode) || !isDifficulty(difficulty)) return null;
  if (
    typeof seed !== "number" ||
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > MAX_SEED
  ) {
    return null;
  }
  if (typeof statsRecorded !== "boolean") return null;
  if (typeof elapsedMs !== "number" || !Number.isFinite(elapsedMs) || elapsedMs < 0) {
    return null;
  }
  if (mode === "two-player" && statsRecorded) return null;

  const rawEntries = value.entries;
  if (!Array.isArray(rawEntries) || rawEntries.length === 0) return null;
  const entries: GameSnapshot[] = [];
  for (const raw of rawEntries) {
    const snapshot = parseSnapshot(raw);
    if (!snapshot) return null;
    entries.push(snapshot);
  }

  const index = value.index;
  if (
    typeof index !== "number" ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= entries.length
  ) {
    return null;
  }

  const first = entries[0]!;
  if (
    first.turn !== "X" ||
    first.status !== "playing" ||
    first.board.some((cell) => cell !== null)
  ) {
    return null;
  }

  for (let i = 0; i < entries.length; i++) {
    const snapshot = entries[i]!;
    const isLast = i === entries.length - 1;
    if (!isLast && snapshot.status !== "playing") return null;

    if (mode === "computer" && snapshot.status === "playing") {
      const counts = markCounts(snapshot.board);
      if (counts.x !== counts.o) return null;
    }

    if (i === 0) continue;
    const previous = entries[i - 1]!;
    const added = addedMarks(previous.board, snapshot.board);
    if (!added) return null;

    if (mode === "two-player") {
      if (added.length !== 1 || added[0]!.mark !== previous.turn) return null;
    } else if (added.length === 1) {
      if (snapshot.status === "playing" || added[0]!.mark !== "X") return null;
    } else if (added.length === 2) {
      const marks = added.map((cell) => cell.mark);
      if (!marks.includes("X") || !marks.includes("O")) return null;
    } else {
      return null;
    }
  }

  if (entries[index]!.status !== "playing") return null;

  return { mode, difficulty, seed, statsRecorded, entries, index, elapsedMs };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isMark(value: unknown): value is Mark {
  return value === "X" || value === "O";
}

function isMode(value: unknown): value is Mode {
  return value === "computer" || value === "two-player";
}

function isDifficulty(value: unknown): value is Difficulty {
  return value === "easy" || value === "medium" || value === "hard";
}

function isStatus(value: unknown): value is SnapshotStatus {
  return value === "playing" || value === "won" || value === "draw";
}

function isLine(value: unknown): value is readonly [number, number, number] {
  return (
    Array.isArray(value) &&
    value.length === 3 &&
    value.every(
      (cell) => Number.isInteger(cell) && cell >= 0 && cell < BOARD_SIZE,
    )
  );
}

function markCounts(board: Board): { x: number; o: number } {
  let x = 0;
  let o = 0;
  for (const cell of board) {
    if (cell === "X") x += 1;
    else if (cell === "O") o += 1;
  }
  return { x, o };
}

function parseBoard(value: unknown): Board | null {
  if (!Array.isArray(value) || value.length !== BOARD_SIZE) return null;
  const cells: Cell[] = [];
  for (const cell of value) {
    if (cell !== null && !isMark(cell)) return null;
    cells.push(cell);
  }
  return cells;
}

function parseSnapshot(value: unknown): GameSnapshot | null {
  if (!isRecord(value)) return null;
  const board = parseBoard(value.board);
  if (!board || !isMark(value.turn) || !isStatus(value.status)) return null;

  const counts = markCounts(board);
  if (counts.x !== counts.o && counts.x !== counts.o + 1) return null;
  if (value.turn !== sideToMove(board)) return null;

  const win = winnerOf(board);
  if (value.status === "playing") {
    if (win !== null || isFull(board)) return null;
    if (value.winner !== null || value.line !== null) return null;
  } else if (value.status === "won") {
    if (win === null || value.winner !== win.player || !isLine(value.line)) {
      return null;
    }
    if (
      value.line[0] !== win.line[0] ||
      value.line[1] !== win.line[1] ||
      value.line[2] !== win.line[2]
    ) {
      return null;
    }
  } else {
    if (win !== null || !isFull(board)) return null;
    if (value.winner !== null || value.line !== null) return null;
  }

  return {
    board,
    turn: value.turn,
    status: value.status,
    winner: win ? win.player : null,
    line: win ? win.line : null,
  };
}

function addedMarks(
  previous: Board,
  next: Board,
): { mark: Mark }[] | null {
  const added: { mark: Mark }[] = [];
  for (let i = 0; i < BOARD_SIZE; i++) {
    const before = previous[i] ?? null;
    const after = next[i] ?? null;
    if (before !== null) {
      if (after !== before) return null;
    } else if (after !== null) {
      added.push({ mark: after });
    }
  }
  return added;
}
