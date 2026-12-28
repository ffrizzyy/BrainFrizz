import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import type { TranslationKey } from "../../i18n";
import { dayKey as dayKeyOf } from "../../kit/daily";
import { createRng } from "../../kit/rng";
import { browserStorage, createStoredValue } from "../../kit/storage";
import { createTimer, type Timer } from "../../kit/timer";
import { useTranslation } from "../../shell/public";
import { ConfirmDialog } from "../../ui/ConfirmDialog";
import { useElapsedMs } from "../../ui/useElapsedMs";
import {
  checkProgress,
  isLineSatisfied,
  type CellMark,
  type Grid,
  type HintResult,
  type Size,
} from "./engine/nonogram";
import {
  SAVE_KEY,
  STATS_KEY,
  applyCell,
  applyHint,
  emptyStats,
  isSolvedState,
  newCasualGame,
  newDailyGame,
  newPuzzle,
  parseSavedGame,
  parseStats,
  pictureFor,
  puzzleFor,
  recordSolve,
  redo,
  restoreSave,
  serializeSave,
  serializeStats,
  setMode,
  setSize,
  undo,
  type GameState,
  type Mode,
  type NonogramStats,
  type SavedGame,
  type Tool,
} from "./state";
import "./nonogram.css";

const saveStore = createStoredValue<SavedGame>({
  key: SAVE_KEY,
  parse: parseSavedGame,
  storage: browserStorage(),
});

const statsStore = createStoredValue<NonogramStats>({
  key: STATS_KEY,
  parse: parseStats,
  storage: browserStorage(),
});

const MODES: readonly Mode[] = ["casual", "daily"];
const SIZES: readonly Size[] = [5, 10, 15];
const TOOLS: readonly Tool[] = ["fill", "mark"];

const MODE_KEYS: Record<Mode, TranslationKey> = {
  casual: "game.nonogram.mode.casual",
  daily: "game.nonogram.mode.daily",
};

const SIZE_KEYS: Record<Size, TranslationKey> = {
  5: "game.nonogram.size.easy",
  10: "game.nonogram.size.medium",
  15: "game.nonogram.size.hard",
};

const TOOL_KEYS: Record<Tool, TranslationKey> = {
  fill: "game.nonogram.tool.fill",
  mark: "game.nonogram.tool.mark",
};

const CELL_STATE_KEYS: Record<CellMark, TranslationKey> = {
  empty: "game.nonogram.cell.empty",
  filled: "game.nonogram.cell.filled",
  marked: "game.nonogram.cell.marked",
};

interface Initial {
  state: GameState;
  timer: Timer;
  stats: NonogramStats;
  today: Date;
}

function freshSeed(): number {
  return Math.floor(Math.random() * 0x100000000) >>> 0;
}

function nowMs(): number {
  return Date.now();
}

function loadInitial(): Initial {
  const today = new Date();
  const saved = saveStore.load();
  const restored = saved ? restoreSave(saved, dayKeyOf(today)) : null;
  const state = restored ?? newCasualGame(10, createRng(freshSeed()));
  const stats = statsStore.load() ?? emptyStats();
  const timer = createTimer({
    now: nowMs,
    elapsedMs: restored && saved ? saved.elapsedMs : 0,
  });
  return { state, timer, stats, today };
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function statsFor(stats: NonogramStats, size: Size): NonogramStats["easy"] {
  if (size === 5) return stats.easy;
  if (size === 10) return stats.medium;
  return stats.hard;
}

function rowCells(grid: Grid, size: Size, row: number): CellMark[] {
  return grid.slice(row * size, row * size + size);
}

function columnCells(grid: Grid, size: Size, column: number): CellMark[] {
  const cells: CellMark[] = [];
  for (let row = 0; row < size; row++) {
    cells.push(grid[row * size + column]!);
  }
  return cells;
}

function solutionGrid(puzzle: ReturnType<typeof puzzleFor>): Grid {
  return puzzle.solution.map((filled) => (filled ? "filled" : "empty"));
}

function cellClasses(size: Size, index: number): string {
  const row = Math.floor(index / size);
  const col = index % size;
  const classes = ["ng-cell"];
  if (size === 5) {
    if (col < size - 1) classes.push("ng-cell--ink-right");
    if (row < size - 1) classes.push("ng-cell--ink-bottom");
  } else {
    if (col < size - 1) {
      classes.push((col + 1) % 5 === 0 ? "ng-cell--group-right" : "ng-cell--rule-right");
    }
    if (row < size - 1) {
      classes.push((row + 1) % 5 === 0 ? "ng-cell--group-bottom" : "ng-cell--rule-bottom");
    }
  }
  return classes.join(" ");
}

function MarkGlyph() {
  return (
    <svg className="ng-mark" viewBox="0 0 10 10" aria-hidden="true" focusable="false">
      <path
        d="M1.75 1.75 8.25 8.25M8.25 1.75 1.75 8.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default function NonogramGame() {
  const { t } = useTranslation();
  const [initial] = useState(loadInitial);
  const [state, setState] = useState(initial.state);
  const [timer, setTimer] = useState(initial.timer);
  const [stats, setStats] = useState(initial.stats);
  const [today, setToday] = useState(initial.today);
  const [tool, setTool] = useState<Tool>("fill");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [solvedMs, setSolvedMs] = useState<number | null>(null);
  const [focusIndex, setFocusIndex] = useState(0);
  const [resetOpen, setResetOpen] = useState(false);
  const [visible, setVisible] = useState(
    () => document.visibilityState === "visible",
  );
  const boardRef = useRef<HTMLDivElement>(null);

  const todayKey = dayKeyOf(today);
  const { size } = state;
  const puzzle = puzzleFor(state);
  const picture = pictureFor(state);
  const boardSolved = isSolvedState(state);
  const dailySolved =
    state.mode === "daily" &&
    stats.daily.lastSolvedDay === todayKey &&
    stats.daily.lastMs !== null;
  const solved = boardSolved || dailySolved;
  const grid: Grid =
    dailySolved && !boardSolved ? solutionGrid(puzzle) : state.history.present();
  const running = !solved && visible;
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
    if (!visible) return;
    const now = new Date();
    const key = dayKeyOf(now);
    if (key === todayKey) return;
    setToday(now);
    if (state.mode === "daily" && state.dayKey !== key) {
      setState(newDailyGame(now));
      setTimer(createTimer({ now: nowMs }));
      setSolvedMs(null);
      setFeedback(null);
      setFocusIndex(0);
    }
  }, [visible, state.mode, state.dayKey, todayKey]);

  useEffect(() => {
    if (solved) {
      saveStore.clear();
      return;
    }
    saveStore.save(serializeSave(state, timer.elapsedMs()));
    const flush = () => {
      saveStore.save(serializeSave(state, timer.elapsedMs()));
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      saveStore.save(serializeSave(state, timer.elapsedMs()));
    };
  }, [state, timer, solved]);

  const startGame = (next: GameState) => {
    setState(next);
    setTimer(createTimer({ now: nowMs }));
    setSolvedMs(null);
    setFeedback(null);
    setFocusIndex(0);
  };

  const finishSolve = (next: GameState) => {
    timer.pause();
    const ms = timer.elapsedMs();
    setSolvedMs(ms);
    const nextStats = recordSolve(
      stats,
      next.size,
      ms,
      next.mode === "daily" ? next.dayKey : null,
    );
    statsStore.save(serializeStats(nextStats));
    setStats(nextStats);
  };

  const handleCell = (index: number, forcedTool?: Tool) => {
    if (solved) return;
    const result = applyCell(state, index, forcedTool ?? tool);
    setState(result.state);
    setFeedback(null);
    if (result.justSolved) finishSolve(result.state);
  };

  const handleContextMenu = (event: MouseEvent<HTMLButtonElement>, index: number) => {
    event.preventDefault();
    handleCell(index, "mark");
  };

  const handleUndo = () => {
    if (solved) return;
    setState(undo(state));
    setFeedback(null);
  };

  const handleRedo = () => {
    if (solved) return;
    setState(redo(state));
    setFeedback(null);
  };

  const describeHint = (hint: HintResult): string => {
    if (hint.kind === "none") return t("game.nonogram.hint.none");
    const clue = hint.line.clue.join(" ");
    if (hint.kind === "contradiction") {
      return t(
        hint.line.type === "row"
          ? "game.nonogram.hint.contradiction.row"
          : "game.nonogram.hint.contradiction.column",
        { line: hint.line.number },
      );
    }
    if (hint.line.type === "row") {
      return t(
        hint.state === "filled"
          ? "game.nonogram.hint.row.filled"
          : "game.nonogram.hint.row.empty",
        { line: hint.line.number, clue },
      );
    }
    return t(
      hint.state === "filled"
        ? "game.nonogram.hint.column.filled"
        : "game.nonogram.hint.column.empty",
      { line: hint.line.number, clue },
    );
  };

  const handleHint = () => {
    if (solved) return;
    const result = applyHint(state);
    if (result.hint.kind === "reveal") setState(result.state);
    if (result.justSolved) {
      setFeedback(null);
      finishSolve(result.state);
    } else {
      setFeedback(describeHint(result.hint));
    }
  };

  const handleCheck = () => {
    if (solved) return;
    const { wrong } = checkProgress(puzzle, state.history.present());
    setFeedback(
      wrong === 0
        ? t("game.nonogram.check.ok")
        : t("game.nonogram.check.wrong", { count: wrong }),
    );
  };

  const handleNewPuzzle = () => {
    if (state.mode === "daily") return;
    startGame(newPuzzle(state, createRng(freshSeed())));
  };

  const handleMode = (mode: Mode) => {
    if (mode === state.mode) return;
    const now = new Date();
    setToday(now);
    startGame(setMode(state, mode, createRng(freshSeed()), now));
  };

  const handleSize = (nextSize: Size) => {
    if (state.mode === "daily" || nextSize === state.size) return;
    startGame(setSize(state, nextSize, createRng(freshSeed())));
  };

  const moveFocus = (index: number) => {
    setFocusIndex(index);
    boardRef.current
      ?.querySelector<HTMLButtonElement>(`[data-cell="${index}"]`)
      ?.focus();
  };

  const handleCellKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const row = Math.floor(index / size);
    const col = index % size;
    let next: number;
    switch (event.key) {
      case "ArrowUp":
        next = row > 0 ? index - size : index;
        break;
      case "ArrowDown":
        next = row < size - 1 ? index + size : index;
        break;
      case "ArrowLeft":
        next = col > 0 ? index - 1 : index;
        break;
      case "ArrowRight":
        next = col < size - 1 ? index + 1 : index;
        break;
      case "Home":
        next = row * size;
        break;
      case "End":
        next = row * size + size - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    moveFocus(next);
  };

  const pictureName = t(picture.nameKey);
  const dailyTime = stats.daily.lastMs ?? 0;

  const statusMessage = (() => {
    if (dailySolved) {
      return t("game.nonogram.status.dailySolved", {
        picture: pictureName,
        time: formatElapsed(dailyTime),
      });
    }
    if (boardSolved) {
      return t("game.nonogram.status.solved", {
        picture: pictureName,
        time: formatElapsed(solvedMs ?? elapsedMs),
      });
    }
    return t("game.nonogram.status.playing");
  })();

  const record = statsFor(stats, size);
  const recordText = t("game.nonogram.record", {
    size: t(SIZE_KEYS[size]),
    solved: record.solved,
    best: record.bestMs === null ? "—" : formatElapsed(record.bestMs),
  });

  const cellLabel = (index: number, cell: CellMark): string =>
    t("game.nonogram.cell.label", {
      row: Math.floor(index / size) + 1,
      column: (index % size) + 1,
      state: t(CELL_STATE_KEYS[cell]),
    });

  const clueClass = (kind: "row" | "column", satisfied: boolean): string =>
    [
      "ng-clue",
      kind === "row" ? "ng-clue--row" : "ng-clue--col",
      satisfied ? "ng-clue--done" : null,
    ]
      .filter(Boolean)
      .join(" ");

  return (
    <div className="ng">
      <div className="ng-controls">
        <div className="ng-control">
          <span className="ng-control__label">
            {t("game.nonogram.mode.label")}
          </span>
          <div
            className="ng-segmented"
            role="group"
            aria-label={t("game.nonogram.mode.label")}
          >
            {MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className="ng-segment"
                aria-pressed={state.mode === mode}
                onClick={() => handleMode(mode)}
              >
                {t(MODE_KEYS[mode])}
              </button>
            ))}
          </div>
        </div>

        {state.mode === "casual" && (
          <div className="ng-control">
            <span className="ng-control__label">
              {t("game.nonogram.size.label")}
            </span>
            <div
              className="ng-segmented"
              role="group"
              aria-label={t("game.nonogram.size.label")}
            >
              {SIZES.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="ng-segment"
                  aria-pressed={state.size === option}
                  onClick={() => handleSize(option)}
                >
                  {t(SIZE_KEYS[option])}
                </button>
              ))}
            </div>
          </div>
        )}

        {!dailySolved && (
          <div className="ng-control">
            <span className="ng-control__label">
              {t("game.nonogram.tool.label")}
            </span>
            <div
              className="ng-segmented"
              role="group"
              aria-label={t("game.nonogram.tool.label")}
            >
              {TOOLS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="ng-segment"
                  aria-pressed={tool === option}
                  onClick={() => setTool(option)}
                >
                  {t(TOOL_KEYS[option])}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <p
        className={solved ? "ng-status ng-status--done" : "ng-status"}
        role="status"
      >
        {statusMessage}
      </p>

      <div
        ref={boardRef}
        className="ng-board"
        data-size={size}
        data-solved={solved ? "true" : undefined}
        style={{ "--ng-n": size } as CSSProperties}
        role="group"
        aria-label={t("game.nonogram.board.label")}
      >
        <div className="ng-corner" aria-hidden="true" />
        {puzzle.clues.columns.map((clue, col) => {
          const satisfied = isLineSatisfied(columnCells(grid, size, col), clue);
          return (
            <div key={`col-${col}`} className={clueClass("column", satisfied)}>
              <span className="sr-only">
                {t("game.nonogram.clue.column", {
                  column: col + 1,
                  clues: clue.join(" "),
                })}
              </span>
              {clue.map((number, i) => (
                <span key={i} aria-hidden="true">
                  {number}
                </span>
              ))}
            </div>
          );
        })}
        {Array.from({ length: size }, (_, row) => {
          const rowClue = puzzle.clues.rows[row]!;
          const rowDone = isLineSatisfied(rowCells(grid, size, row), rowClue);
          return (
            <Fragment key={`row-${row}`}>
              <div className={clueClass("row", rowDone)}>
                <span className="sr-only">
                  {t("game.nonogram.clue.row", {
                    row: row + 1,
                    clues: rowClue.join(" "),
                  })}
                </span>
                {rowClue.map((number, i) => (
                  <span key={i} aria-hidden="true">
                    {number}
                  </span>
                ))}
              </div>
              {Array.from({ length: size }, (_, col) => {
                const index = row * size + col;
                const cell = grid[index]!;
                return (
                  <button
                    key={index}
                    type="button"
                    data-cell={index}
                    data-state={cell}
                    className={cellClasses(size, index)}
                    aria-label={cellLabel(index, cell)}
                    aria-disabled={solved || undefined}
                    tabIndex={index === focusIndex ? 0 : -1}
                    onClick={() => handleCell(index)}
                    onContextMenu={(event) => handleContextMenu(event, index)}
                    onKeyDown={(event) => handleCellKeyDown(event, index)}
                    onFocus={() => setFocusIndex(index)}
                  >
                    {cell === "marked" && <MarkGlyph />}
                    {cell === "empty" && !solved && (
                      <span className="ng-cell__hover" aria-hidden="true">
                        {tool === "fill" ? (
                          <span className="ng-cell__hover-fill" />
                        ) : (
                          <MarkGlyph />
                        )}
                      </span>
                    )}
                  </button>
                );
              })}
            </Fragment>
          );
        })}
      </div>

      <p className="ng-feedback" role="status">
        {feedback ?? ""}
      </p>

      <div className="ng-info">
        {dailySolved ? (
          <p className="ng-timer">
            {t("game.nonogram.time", { time: formatElapsed(dailyTime) })}
          </p>
        ) : (
          <p className="ng-timer">
            {t("game.nonogram.time", { time: formatElapsed(elapsedMs) })}
          </p>
        )}
        <div className="ng-stats">
          {!dailySolved && <p className="ng-stats__text">{recordText}</p>}
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setResetOpen(true)}
          >
            {t("game.nonogram.stats.reset")}
          </button>
        </div>
      </div>

      {!dailySolved && (
        <div className="ng-actions">
          <button
            type="button"
            className="btn btn--secondary"
            disabled={solved || !state.history.canUndo()}
            onClick={handleUndo}
          >
            {t("game.nonogram.actions.undo")}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={solved || !state.history.canRedo()}
            onClick={handleRedo}
          >
            {t("game.nonogram.actions.redo")}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={solved}
            onClick={handleHint}
          >
            {t("game.nonogram.actions.hint")}
          </button>
          <button
            type="button"
            className="btn btn--secondary"
            disabled={solved}
            onClick={handleCheck}
          >
            {t("game.nonogram.actions.check")}
          </button>
          {state.mode === "casual" && (
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleNewPuzzle}
            >
              {t("game.nonogram.actions.newPuzzle")}
            </button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        title={t("game.nonogram.stats.resetTitle")}
        body={t("game.nonogram.stats.resetBody")}
        confirmLabel={t("game.nonogram.stats.resetConfirm")}
        cancelLabel={t("game.nonogram.stats.resetCancel")}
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
