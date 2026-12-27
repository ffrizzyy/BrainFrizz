import type { Rng } from "../../../kit/rng";

export type Mark = "X" | "O";
export type Cell = Mark | null;
export type Board = readonly Cell[];
export type Difficulty = "easy" | "medium" | "hard";
export type Mode = "computer" | "two-player";
export type ComputerDifficulty = Difficulty;

export interface WinResult {
  player: Mark;
  line: readonly [number, number, number];
}

const BOARD_SIZE = 9;

const LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createEmptyBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => null);
}

export function winnerOf(board: Board): WinResult | null {
  for (const line of LINES) {
    const first = board[line[0]];
    if (first != null && first === board[line[1]] && first === board[line[2]]) {
      return { player: first, line };
    }
  }
  return null;
}

export function isFull(board: Board): boolean {
  return board.every((cell) => cell !== null);
}

export function legalMoves(board: Board): number[] {
  const moves: number[] = [];
  for (let index = 0; index < BOARD_SIZE; index++) {
    if (board[index] === null) moves.push(index);
  }
  return moves;
}

export function applyMove(board: Board, index: number, mark: Mark): Board {
  if (!Number.isInteger(index) || index < 0 || index >= BOARD_SIZE) {
    throw new RangeError(
      `Cell index must be an integer from 0 to ${BOARD_SIZE - 1}, got ${index}`,
    );
  }
  if (board[index] !== null) {
    throw new RangeError(`Cell ${index} is already occupied`);
  }
  if (winnerOf(board) !== null || isFull(board)) {
    throw new RangeError("Cannot move after the game has ended");
  }
  const next = [...board];
  next[index] = mark;
  return next;
}

export function sideToMove(board: Board): Mark {
  let x = 0;
  let o = 0;
  for (const cell of board) {
    if (cell === "X") x += 1;
    else if (cell === "O") o += 1;
  }
  return x === o ? "X" : "O";
}

function opponent(mark: Mark): Mark {
  return mark === "X" ? "O" : "X";
}

function boardKey(board: Board, toMove: Mark): string {
  let key = "";
  for (const cell of board) key += cell ?? "-";
  return key + toMove;
}

function minimax(
  board: Board,
  me: Mark,
  toMove: Mark,
  depth: number,
  memo: Map<string, number>,
): number {
  const key = boardKey(board, toMove);
  const cached = memo.get(key);
  if (cached !== undefined) return cached;

  const win = winnerOf(board);
  let score: number;
  if (win) {
    score = win.player === me ? 10 - depth : depth - 10;
  } else if (isFull(board)) {
    score = 0;
  } else {
    const nextTurn = opponent(toMove);
    const maximizing = toMove === me;
    score = maximizing ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY;
    for (const move of legalMoves(board)) {
      const child = minimax(
        applyMove(board, move, toMove),
        me,
        nextTurn,
        depth + 1,
        memo,
      );
      score = maximizing ? Math.max(score, child) : Math.min(score, child);
    }
  }

  memo.set(key, score);
  return score;
}

export function chooseComputerMove(
  board: Board,
  difficulty: Difficulty,
  rng: Rng,
): number {
  const legal = legalMoves(board);
  if (legal.length === 0) {
    throw new RangeError("Cannot choose a move on a full board");
  }
  if (winnerOf(board) !== null) {
    throw new RangeError("Cannot choose a move after the game has ended");
  }

  const me = sideToMove(board);
  const rival = opponent(me);

  if (difficulty === "easy") return rng.pick(legal);

  if (difficulty === "medium") {
    const winning = legal.filter(
      (index) => winnerOf(applyMove(board, index, me))?.player === me,
    );
    if (winning.length > 0) return rng.pick(winning);
    const blocking = legal.filter(
      (index) => winnerOf(applyMove(board, index, rival))?.player === rival,
    );
    if (blocking.length > 0) return rng.pick(blocking);
    return rng.pick(legal);
  }

  const memo = new Map<string, number>();
  let bestScore = Number.NEGATIVE_INFINITY;
  let bestMoves: number[] = [];
  for (const index of legal) {
    const score = minimax(applyMove(board, index, me), me, rival, 1, memo);
    if (score > bestScore) {
      bestScore = score;
      bestMoves = [index];
    } else if (score === bestScore) {
      bestMoves.push(index);
    }
  }
  return rng.pick(bestMoves);
}
