import { useEffect, useState } from "react";
import type { TranslationKey } from "../../i18n";
import { browserStorage, createStoredValue } from "../../kit/storage";
import { createTimer, type Timer } from "../../kit/timer";
import { useTranslation } from "../../shell/public";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { useElapsedMs } from "../../ui/useElapsedMs";
import type { Cell, Difficulty, Mode } from "./engine/tic-tac-toe";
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
  type GameState,
  type SavedGame,
  type TicTacToeStats,
} from "./state";
import "./tic-tac-toe.css";

const saveStore = createStoredValue<SavedGame>({
  key: SAVE_KEY,
  parse: parseSavedGame,
  storage: browserStorage(),
});

const statsStore = createStoredValue<TicTacToeStats>({
  key: STATS_KEY,
  parse: parseStats,
  storage: browserStorage(),
});

const MODES: readonly Mode[] = ["computer", "two-player"];
const DIFFICULTIES: readonly Difficulty[] = ["easy", "medium", "hard"];

const MODE_KEYS: Record<Mode, TranslationKey> = {
  computer: "game.tic-tac-toe.mode.computer",
  "two-player": "game.tic-tac-toe.mode.two-player",
};

const DIFFICULTY_KEYS: Record<Difficulty, TranslationKey> = {
  easy: "game.tic-tac-toe.difficulty.easy",
  medium: "game.tic-tac-toe.difficulty.medium",
  hard: "game.tic-tac-toe.difficulty.hard",
};

const LINE_KEYS: Record<string, TranslationKey> = {
  "0,1,2": "game.tic-tac-toe.line.top",
  "3,4,5": "game.tic-tac-toe.line.middleRow",
  "6,7,8": "game.tic-tac-toe.line.bottom",
  "0,3,6": "game.tic-tac-toe.line.left",
  "1,4,7": "game.tic-tac-toe.line.middleColumn",
  "2,5,8": "game.tic-tac-toe.line.right",
  "0,4,8": "game.tic-tac-toe.line.diagonal",
  "2,4,6": "game.tic-tac-toe.line.antiDiagonal",
};

interface Initial {
  state: GameState;
  timer: Timer;
  stats: TicTacToeStats;
}

function freshSeed(): number {
  return Math.floor(Math.random() * 0x100000000) >>> 0;
}

function nowMs(): number {
  return Date.now();
}

function loadInitial(): Initial {
  const saved = saveStore.load();
  const state = saved
    ? stateFromSave(saved)
    : newGame("computer", "medium", freshSeed());
  const stats = statsStore.load() ?? emptyStats();
  const timer = createTimer({ now: nowMs, elapsedMs: saved?.elapsedMs ?? 0 });
  return { state, timer, stats };
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export default function TicTacToeGame() {
  const { t } = useTranslation();
  const [initial] = useState(loadInitial);
  const [state, setState] = useState(initial.state);
  const [timer, setTimer] = useState(initial.timer);
  const [stats, setStats] = useState(initial.stats);
  const [visible, setVisible] = useState(
    () => document.visibilityState === "visible",
  );
  const [resetOpen, setResetOpen] = useState(false);

  const current = state.history.present();
  const isPlaying = current.status === "playing";
  const running = isPlaying && visible;
  const elapsedMs = useElapsedMs(timer, running);

  useEffect(() => {
    const onVisibilityChange = () => {
      setVisible(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  useEffect(() => {
    if (running) timer.start();
    else timer.pause();
  }, [timer, running]);

  useEffect(() => {
    if (current.status === "playing") {
      saveStore.save(serializeSave(state, timer.elapsedMs()));
    } else {
      saveStore.clear();
    }
    if (current.status !== "playing") return;

    const flush = () => {
      saveStore.save(serializeSave(state, timer.elapsedMs()));
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      saveStore.save(serializeSave(state, timer.elapsedMs()));
    };
  }, [state, timer, current.status]);

  const startGame = (next: GameState) => {
    setState(next);
    setTimer(createTimer({ now: nowMs }));
  };

  const handleCell = (index: number) => {
    if (current.status !== "playing" || current.board[index] !== null) return;
    const result = applyPlayerMove(state, index);
    setState(result.state);
    if (result.outcome !== null) {
      const next = recordOutcomeFor(stats, state.difficulty, result.outcome);
      statsStore.save(serializeStats(next));
      setStats(next);
    }
  };

  const handleUndo = () => {
    setState(undo(state).state);
  };

  const handleRedo = () => {
    setState(redo(state).state);
  };

  const handleNewGame = () => {
    startGame(newGame(state.mode, state.difficulty, freshSeed()));
  };

  const handleMode = (mode: Mode) => {
    if (mode === state.mode) return;
    startGame(setMode(state, mode, freshSeed()));
  };

  const handleDifficulty = (difficulty: Difficulty) => {
    if (difficulty === state.difficulty) return;
    startGame(setDifficulty(state, difficulty, freshSeed()));
  };

  const statusMessage = (() => {
    if (current.status === "draw") return t("game.tic-tac-toe.status.draw");
    if (current.status === "won" && current.winner && current.line) {
      const lineKey = LINE_KEYS[current.line.join(",")];
      const line = lineKey ? t(lineKey) : "";
      if (state.mode === "computer") {
        return current.winner === "X"
          ? t("game.tic-tac-toe.status.youWin", { line })
          : t("game.tic-tac-toe.status.computerWins", { line });
      }
      return current.winner === "X"
        ? t("game.tic-tac-toe.status.xWins", { line })
        : t("game.tic-tac-toe.status.oWins", { line });
    }
    if (state.mode === "computer") return t("game.tic-tac-toe.status.yourTurn");
    return current.turn === "X"
      ? t("game.tic-tac-toe.status.turnX")
      : t("game.tic-tac-toe.status.turnO");
  })();

  const cellLabel = (index: number, cell: Cell): string => {
    const stateLabel =
      cell === null
        ? t("game.tic-tac-toe.cell.empty")
        : cell === "X"
          ? t("game.tic-tac-toe.cell.x")
          : t("game.tic-tac-toe.cell.o");
    return t("game.tic-tac-toe.cell.label", {
      row: Math.floor(index / 3) + 1,
      column: (index % 3) + 1,
      state: stateLabel,
    });
  };

  const record = stats[state.difficulty];

  return (
    <div className="ttt">
      <div className="ttt-controls">
        <div className="ttt-control">
          <span className="ttt-control__label">
            {t("game.tic-tac-toe.mode.label")}
          </span>
          <div
            className="ttt-segmented"
            role="group"
            aria-label={t("game.tic-tac-toe.mode.label")}
          >
            {MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className="ttt-segment"
                aria-pressed={state.mode === mode}
                onClick={() => handleMode(mode)}
              >
                {t(MODE_KEYS[mode])}
              </button>
            ))}
          </div>
        </div>

        {state.mode === "computer" && (
          <div className="ttt-control">
            <span className="ttt-control__label">
              {t("game.tic-tac-toe.difficulty.label")}
            </span>
            <div
              className="ttt-segmented"
              role="group"
              aria-label={t("game.tic-tac-toe.difficulty.label")}
            >
              {DIFFICULTIES.map((difficulty) => (
                <button
                  key={difficulty}
                  type="button"
                  className="ttt-segment"
                  aria-pressed={state.difficulty === difficulty}
                  onClick={() => handleDifficulty(difficulty)}
                >
                  {t(DIFFICULTY_KEYS[difficulty])}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <p
        className={isPlaying ? "ttt-status" : "ttt-status ttt-status--done"}
        role="status"
      >
        {statusMessage}
      </p>

      <div
        className="ttt-board"
        role="group"
        aria-label={t("game.tic-tac-toe.board.label")}
      >
        {current.board.map((cell, index) => {
          const isWinning = current.line?.includes(index) ?? false;
          const isDisabled = cell !== null || !isPlaying;
          const classes = ["ttt-cell"];
          if (isWinning) classes.push("ttt-cell--win");
          return (
            <button
              key={index}
              type="button"
              className={classes.join(" ")}
              aria-label={cellLabel(index, cell)}
              aria-disabled={isDisabled || undefined}
              onClick={() => handleCell(index)}
            >
              {cell !== null && (
                <span
                  className={`ttt-mark ttt-mark--${cell === "X" ? "x" : "o"}`}
                >
                  {cell}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="ttt-info">
        <p className="ttt-timer">
          {t("game.tic-tac-toe.time", { time: formatElapsed(elapsedMs) })}
        </p>
        {state.mode === "computer" && (
          <div className="ttt-stats">
            <p className="ttt-stats__text">
              {t("game.tic-tac-toe.stats.record", {
                difficulty: t(DIFFICULTY_KEYS[state.difficulty]),
              })}
              {" · "}
              {t("game.tic-tac-toe.stats.summary", {
                wins: record.wins,
                losses: record.losses,
                draws: record.draws,
              })}
            </p>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => setResetOpen(true)}
            >
              {t("game.tic-tac-toe.stats.reset")}
            </button>
          </div>
        )}
      </div>

      <div className="ttt-actions">
        <button
          type="button"
          className="btn btn--secondary"
          disabled={!state.history.canUndo()}
          onClick={handleUndo}
        >
          {t("game.tic-tac-toe.actions.undo")}
        </button>
        <button
          type="button"
          className="btn btn--secondary"
          disabled={!state.history.canRedo()}
          onClick={handleRedo}
        >
          {t("game.tic-tac-toe.actions.redo")}
        </button>
        <button
          type="button"
          className="btn btn--primary"
          onClick={handleNewGame}
        >
          {t("game.tic-tac-toe.actions.newGame")}
        </button>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title={t("game.tic-tac-toe.stats.resetTitle")}
        body={t("game.tic-tac-toe.stats.resetBody")}
        confirmLabel={t("game.tic-tac-toe.stats.resetConfirm")}
        cancelLabel={t("game.tic-tac-toe.stats.resetCancel")}
        onConfirm={() => {
          statsStore.clear();
          setStats(emptyStats());
          setResetOpen(false);
        }}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}
