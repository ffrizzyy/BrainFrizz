# Spec: nonogram (BrainFrizz) — V1

Status: implemented

Module id: `nonogram`, display name "Ayo Lukis!" (both languages).
Second real game; first Logic tile. Promoted from the ghost list
(`src/games/upcoming.ts`) and the second consumer of `spec/SPEC-game-kit.md`.

## Objective
Solve nonogram (picture-logic) puzzles in BrainFrizz: a hidden pixel picture
is revealed by shading cells so every row and column matches its number
clues. The player opens the game, picks a size, shades and crosses out cells,
can ask for a hint or check progress, and sees the picture's name revealed on
solve. Progress, undo/redo, timer and records persist per the game-kit
contract. A seeded daily puzzle gives everyone the same 10×10 picture once
per local day. The shell stays unchanged except the registry, the home tile
emblem, the dictionaries and removing the nonogram ghost entry.

## Requirements chosen by the user (2026-12-29)
- Board sizes: **5×5 (Easy)**, **10×10 (Medium)**, **15×15 (Hard)**.
- Every puzzle is **line-solvable, no guessing**: exactly one solution, and
  reachable using row/column line deduction alone (no trial-and-error).
- Extras, all in V1: **named pixel pictures**, **Hint** button (reveals one
  cell that follows from the current line deductions, with the reason shown),
  **Check progress** button (flags whether shaded cells still match the
  solution), **Daily puzzle** (one seeded puzzle per day, same size for
  everyone, resets at local midnight).
- Post-ship additions (2026-12-29, user request): **drag painting**
  (paint like the first cell, right-drag crosses out, touch drag, one undo
  step per stroke) and **column clue numbers centered** over their columns
  (row clues stay vertically centered on their row, right-aligned against
  the board); see Input model and UI.

## Rules and game flow
- Grid: `n × n` cells, `n ∈ {5, 10, 15}`, row-major indices `0 … n²−1`. Each
  cell is `empty`, `filled` (shaded) or `marked` (crossed out with ×).
- Clues: for every row and every column, the run lengths of consecutive
  filled cells in the solution, in order (e.g. `3 1`). A line with no filled
  cells has clue `0`. Clues are computed from the picture; the player never
  sees the solution.
- Puzzle source: a curated catalogue of **named pixel pictures** per size
  (`engine/pictures.ts`, ASCII bitmaps). The "generator" is a seeded pick
  from that catalogue — no random bitmaps — which guarantees named pictures
  and line-solvability. Every catalogue picture must pass a unit test:
  non-empty, not full, exactly one solution, and solvable by line deduction
  only. Picture names are localized (`game.nonogram.picture.<id>`) and are
  hidden while playing; the name is revealed on solve.
- Catalogue minimums: 5×5 ≥ 12 pictures, 10×10 ≥ 10, 15×15 ≥ 6; ids
  kebab-case and unique across the catalogue; names non-empty in EN and ID.

### Modes and sizes
- **Mode**: `casual` | `daily` (rectangular ink-outline segmented control,
  `aria-pressed`).
- **Casual** (default): a size segmented control Easy · 5×5 / Medium · 10×10 /
  Hard · 15×15. A new casual puzzle picks a catalogue picture of the selected
  size using `createRng(freshSeed)` and avoids repeating the current picture
  when the size has more than one.
- **Daily**: always **10×10** (same size for everyone); the size control is
  hidden. The picture is `dailyPicture(date)`: pick from the 10×10 catalogue
  with the game-kit `dailyRng(date)` (seeded by the local day key
  `YYYY-MM-DD`), so everyone gets the same picture on the same local date and
  it rotates at local midnight. The day key is fixed when the daily puzzle
  starts: crossing midnight mid-game keeps the puzzle you started; returning
  after midnight loads the new day's puzzle.
- Fresh-visit defaults (no save): mode **casual**, size **medium (10×10)**.
- Changing mode or size starts a new puzzle immediately (the in-progress
  puzzle is discarded; records are kept), same as tic-tac-toe.
- **New puzzle** (casual only): new random picture of the current size,
  resets cells (marks included), timer, undo and redo history. Daily has no
  "New puzzle": one puzzle per day, no restart.

### Input model
- Active tool toggle: **Fill** (default) or **Cross out** (rectangular
  segmented control, `aria-pressed`).
  - Fill tool on a cell: `filled` → `empty`; otherwise → `filled`.
  - Cross-out tool on a cell: `marked` → `empty`; otherwise → `marked`.
  - (The other tool's state is simply replaced: cross-out on a filled cell
    marks it, fill on a marked cell fills it.)
- Pointer: primary press on a cell applies the active tool; right-button
  press applies Cross out without changing the selected tool (context menu
  suppressed).
  - Drag painting: after a press, dragging across cells paints the same
    outcome the press produced on its first cell (Fill on a `filled` cell
    erases, Fill otherwise fills; Cross out on a `marked` cell erases,
    Cross out otherwise marks) onto every cell the pointer passes; cells
    skipped along the same row or column are included. A right-button drag
    paints Cross out throughout. Works with mouse, touch and pen (`touch-
    action: none` on cells); a stroke ends on release, cancel or lost
    pointer capture.
  - A whole drag stroke is **one history entry** (one Undo step); a plain
    press-release is a one-cell stroke. Solving during a drag ends the
    stroke and locks the board as usual.
- Keyboard: the board is **one tab stop** (roving `tabindex`). Arrow keys
  move focus between cells (clamped at edges); `Home`/`End` move to the first
  and last cell of the row; `Enter`/`Space` apply the active tool. The tool,
  mode and size controls are ordinary buttons reachable by Tab.
- Every action is one history entry (cell change, drag stroke or hint
  reveal).

### Solve, lock and records
- After every change the engine checks `isSolved`: the set of `filled` cells
  equals the solution exactly (`marked` and `empty` both count as not
  filled). A solve is detected automatically — there is no "submit".
- On solve: the picture name is revealed, the status changes to the solved
  copy, filled cells switch to the accent fill (see UI), the timer pauses,
  the save is cleared, the records are updated once, and the board locks:
  cells keep `aria-disabled="true"` (activation does nothing), Hint, Check
  progress, Undo and Redo are disabled. A finished puzzle stays on screen
  until the player starts a new one or leaves; reopening later starts fresh.
- **Daily solved view**: if today's daily has been solved (in this session or
  earlier today), Daily mode shows the finished view instead of a playable
  board — today's 10×10 picture filled and locked, status
  `game.nonogram.status.dailySolved` with the picture name and the recorded
  time, no tool/size controls, actions hidden, Info row shows that time.
  The view is derived from the records + `dailyPicture(today)`, not from a
  save.

### Undo / redo
- One history entry per action (cell change, drag stroke or hint reveal);
  entry 0 is the all-empty grid. Undo/redo walk the grid snapshots (game-kit
  `History`).
- Any new action clears redo. Undo/redo never change the timer and never
  double-count records (records are written only at the solve transition;
  undo is disabled once solved). Undo/redo are disabled after solve.

### Hint (`hintFor(puzzle, grid)`)
- Pure deduction over the **clues and the player's current marks only** — the
  hint never reads the solution. Knowledge: `filled` → filled, `marked` →
  empty, `empty` → unknown.
- If every row and column already satisfies its clue, return `none` (nothing
  forced yet), so a solved or clue-complete board never receives a hint.
- Otherwise run line propagation (rows and columns, fixed point) over that
  knowledge, tracking the first forced transition on a currently `empty`
  cell as the reveal candidate:
  - if any line reaches zero consistent completions during propagation →
    contradiction feedback naming that line ("Row 4 can't be completed the
    way it's marked…"), nothing changes — a contradiction found anywhere in
    the propagation wins over revealing a candidate, since a move deduced on
    top of a broken board would mislead;
  - else, the reveal candidate → reveal it: set it to `filled` or `marked`
    accordingly, as an undoable history entry, and show the reason on the
    feedback line naming the line and its clue (e.g. "Row 4: the clue 3 1
    forces this square to be shaded.");
  - else → neutral "nothing forced yet" feedback, nothing changes.
- Order: rows top to bottom then columns left to right, iterating
  propagation passes. Hidden/disabled after solve.

### Check progress (`checkProgress(puzzle, grid)`)
- Counts `filled` cells that are not in the solution (wrongly shaded cells).
- Feedback on the feedback line: zero → "So far, so good…" copy; otherwise
  the count ("Squares that don't belong: 3."). It does not reveal which cells
  are wrong. `marked` cells are not checked. Available while playing;
  disabled after solve. A check does not alter the board or history.

### Timer
- Counts elapsed time while the puzzle is in progress and the tab is visible;
  pauses when the tab is hidden (`visibilitychange`) and on solve; resumes
  when visible again; resets on new puzzle; resumes from the saved elapsed
  time after reload. Displayed as `m:ss` with `tabular-nums`.

### Saves and resume
- Storage keys (game-kit `createStoredValue`):
  - Save: `brainfrizz.nonogram.save.v1`
  - Records: `brainfrizz.nonogram.stats.v1`
- The in-progress puzzle is saved on every state change and on `pagehide`
  (to flush elapsed time); cleared at solve. Save shape:
  ```ts
  type Size = 5 | 10 | 15;
  type CellMark = "empty" | "filled" | "marked";
  type Grid = readonly CellMark[];        // length size * size, row-major

  interface SavedGame {
    mode: "casual" | "daily";
    size: Size;                           // 10 in daily mode
    pictureId: string;                    // catalogue picture for that size
    dayKey: string | null;                // "YYYY-MM-DD" in daily mode, else null
    entries: readonly Grid[];             // history snapshots, entries[0] all "empty"
    index: number;                        // 0 <= index < entries.length
    elapsedMs: number;                    // timer value at save time
  }
  ```
- On mount the save is parsed and validated (mode, size ∈ {5,10,15};
  daily ⇒ size 10 and `dayKey` a `YYYY-MM-DD` string, casual ⇒ `dayKey`
  null; `pictureId` exists in that size's catalogue; every entry has length
  `size²` with valid `CellMark` values; first entry all-empty; index bounds;
  elapsedMs finite and ≥ 0). A daily save whose `dayKey` is not today's day
  key is ignored. Invalid, corrupt or stale data is ignored: the game starts
  fresh with defaults and overwrites the key on the next change.
- Records shape:
  ```ts
  interface SolveStats {
    solved: number;                // non-negative integer
    bestMs: number | null;         // null until the first solve
  }
  interface NonogramStats {
    easy: SolveStats;              // 5×5
    medium: SolveStats;            // 10×10
    hard: SolveStats;              // 15×15
    daily: { lastSolvedDay: string | null; lastMs: number | null };
  }
  ```
  Validation: `solved` non-negative integer; `bestMs` null or positive finite;
  `lastSolvedDay` null or `YYYY-MM-DD`; `lastMs` null or non-negative finite;
  `lastSolvedDay`/`lastMs` both null or both set.
- Recording: exactly at the solve transition. Casual solve of size S →
  `S.solved + 1`, `S.bestMs` lowered if first or faster. Daily solve →
  the same update to `medium` (the daily is a 10×10 solve) **and**
  `daily = { lastSolvedDay: puzzle day key, lastMs: elapsedMs }`.
- The game shows the record for the current size ("Medium — Solved 3 · Best
  1:32", Best shown as "—" until the first solve). A "Reset stats" underlined
  ghost button opens the shared `ConfirmDialog`; confirming clears the
  records key and zeroes the display (this also clears today's daily solved
  flag, making today's daily playable again). Records are never reset by
  changing mode/size or by a new puzzle.

## UI
Screen content, inside the shell's GameScreen frame (tracked-caps Back link +
serif `h1` "Ayo Lukis!" handled by the shell; quiet-editorial style per
`spec/SPEC-ui-redesign.md`):
1. **Controls**: tracked-caps kicker labels over rectangular ink-outline
   segmented buttons — Mode (Casual / Daily); in casual mode Size (Easy · 5×5
   / Medium · 10×10 / Hard · 15×15); Tool (Fill / Cross out). Pressed segment
   = ink fill + paper text, hover wash; `aria-pressed` inside labelled groups
   (`role="group"`).
2. **Status line**: serif ~1.375rem, `role="status"`, polite live region; ink
   while playing, `--color-accent-text` when solved. Playing copy, solved
   copy naming the picture and the time, daily-solved copy.
3. **Board**: crossword hairline grid — one CSS grid with a corner cell,
   column clues across the top (bottom-aligned stacks, each number centered
   horizontally over its column), row clues down the left (vertically
   centered on their row, right-aligned against the board), and `n × n`
   transparent cell buttons, square via `aspect-ratio: 1`, internal rules
   only (no outer box): 1px
   `--color-border` cell rules and 2px `--color-border-strong` group rules
   every 5 cells on 10×10 and 15×15 (5×5 uses ink rules like the tic-tac-toe
   board). Clues: Outfit 600, tabular numerals, ink; a clue whose line's
   filled runs already match it exactly dims to `--color-text-muted`
   (redundant visual cue only).
   - Cell states, never color-only: `empty` = transparent; `filled` = solid
     ink fill (`--color-text`); `marked` = centered "×" glyph in ink. Hover
     on an empty cell: wash background plus a faint hint glyph for the active
     tool (ink square or "×"); the hint glyph is hidden while a drag stroke
     is in progress (`data-dragging="true"` on the board). Solved: filled
     cells switch to a solid
     `--color-accent-text` fill so the picture reads in the accent.
   - Accessible names: board group `role="group"` labelled ("Puzzle board");
     every cell button named "Row r, column c: empty / shaded / crossed out"
     (localized), plus `aria-disabled="true"` when the board is locked; clue
     elements named "Row r clues: 3 1" / "Column c clues: 2"; the board is a
     single tab stop with roving tabindex and arrow-key movement (see Input
     model). Focus ring inset on cells so it stays inside the grid.
   - Sizing: board block is `min(100%, 34rem)` and must fit 360 px wide with
     no horizontal scroll for 15×15 (cells shrink, clue text drops to
     `--text-2xs`, clue stacks wrap within the gutter).
4. **Feedback line**: small sans line under the board with
   `role="status"` (polite) for the latest hint reason or progress-check
   result; cleared on the next board change, on new puzzle, on solve. Never
   updated in the same action as the status line.
5. **Info row**: tracked-caps micro-label with tabular numerals — timer and
   the record for the current size with the "Reset stats" underlined ghost
   text button. In the daily solved view only the recorded time is shown.
6. **Actions**: Undo, Redo, Hint, Check progress as ink-outline secondary
   buttons (global disabled style); "New puzzle" as the violet primary CTA
   (casual only). In the daily solved view the row is hidden.
- Reset stats dialog: paper surface, 1px ink border, serif question, ghost
  cancel + violet primary confirm.
- No animations beyond the existing 120 ms color transitions; global
  reduced-motion CSS applies. No game sounds in this version.
- All controls are native buttons in DOM order, usable by keyboard alone;
  visible focus comes from the shell's `:focus-visible` ring.
- Colors come only from theme tokens and must pass WCAG 2.2 AA contrast in
  light, dark and both high-contrast themes (text, clues, filled/marked
  cells, solved accent fill, disabled states, focus).
- Every UI string lives in `en.ts` / `id.ts` under `game.nonogram.*`,
  including the native-language title "Ayo Lukis!" in both.

### Copy deck (deadpan witty, EN + ID)
| Key | EN | ID |
|---|---|---|
| `game.nonogram.title` | Ayo Lukis! | Ayo Lukis! |
| `game.nonogram.description` | Shade the squares, reveal the picture. The numbers keep you honest. | Warnai kotaknya, singkap gambarnya. Angkanya bikin kamu jujur. |
| `game.nonogram.mode.label` | Mode | Mode |
| `game.nonogram.mode.casual` | Casual | Santai |
| `game.nonogram.mode.daily` | Daily | Harian |
| `game.nonogram.size.label` | Size | Ukuran |
| `game.nonogram.size.easy` | Easy · 5×5 | Mudah · 5×5 |
| `game.nonogram.size.medium` | Medium · 10×10 | Sedang · 10×10 |
| `game.nonogram.size.hard` | Hard · 15×15 | Sulit · 15×15 |
| `game.nonogram.tool.label` | Tool | Alat |
| `game.nonogram.tool.fill` | Fill | Warnai |
| `game.nonogram.tool.mark` | Cross out | Coret |
| `game.nonogram.status.playing` | Shade the squares that belong. The picture isn't telling. | Warnai kotak yang termasuk. Gambarnya tidak akan memberi tahu. |
| `game.nonogram.status.solved` | Solved: {picture}. Took you {time}. | Terpecahkan: {picture}. Waktumu {time}. |
| `game.nonogram.status.dailySolved` | Done for today: {picture}. Took you {time}. Come back tomorrow. | Selesai untuk hari ini: {picture}. Waktumu {time}. Kembali lagi besok. |
| `game.nonogram.hint.row.filled` | Row {line}: the clue {clue} forces this square to be shaded. | Baris {line}: petunjuk {clue} memaksa kotak ini diwarnai. |
| `game.nonogram.hint.row.empty` | Row {line}: the clue {clue} rules this square out — it gets an ×. | Baris {line}: petunjuk {clue} menyingkirkan kotak ini — beri ×. |
| `game.nonogram.hint.column.filled` | Column {line}: the clue {clue} forces this square to be shaded. | Kolom {line}: petunjuk {clue} memaksa kotak ini diwarnai. |
| `game.nonogram.hint.column.empty` | Column {line}: the clue {clue} rules this square out — it gets an ×. | Kolom {line}: petunjuk {clue} menyingkirkan kotak ini — beri ×. |
| `game.nonogram.hint.contradiction.row` | Row {line} can't be completed the way it's marked. Something there is wrong. | Baris {line} tidak bisa diselesaikan dengan tanda sekarang. Ada yang salah di situ. |
| `game.nonogram.hint.contradiction.column` | Column {line} can't be completed the way it's marked. Something there is wrong. | Kolom {line} tidak bisa diselesaikan dengan tanda sekarang. Ada yang salah di situ. |
| `game.nonogram.hint.none` | Nothing is forced yet. The numbers are keeping quiet. | Belum ada yang terpaksa. Angkanya masih diam. |
| `game.nonogram.check.ok` | So far, so good. Nothing shaded by mistake. | Sejauh ini aman. Tidak ada yang salah warnai. |
| `game.nonogram.check.wrong` | Squares that don't belong: {count}. | Kotak yang salah tempat: {count}. |
| `game.nonogram.actions.undo` | Undo | Urungkan |
| `game.nonogram.actions.redo` | Redo | Ulangi |
| `game.nonogram.actions.hint` | Hint | Petunjuk |
| `game.nonogram.actions.check` | Check progress | Cek progres |
| `game.nonogram.actions.newPuzzle` | New puzzle | Teka-teki baru |
| `game.nonogram.time` | Time {time} | Waktu {time} |
| `game.nonogram.record` | {size} — Solved {solved} · Best {best} | {size} — Selesai {solved} · Terbaik {best} |
| `game.nonogram.stats.reset` | Reset stats | Atur ulang statistik |
| `game.nonogram.stats.resetTitle` | Reset your stats? | Atur ulang statistik? |
| `game.nonogram.stats.resetBody` | Every solve, every best time, and today's daily — wiped. | Semua yang selesai, semua waktu terbaik, dan harian hari ini — dihapus. |
| `game.nonogram.stats.resetConfirm` | Reset | Atur ulang |
| `game.nonogram.stats.resetCancel` | Keep them | Biarkan |
| `game.nonogram.board.label` | Puzzle board | Papan teka-teki |
| `game.nonogram.clue.row` | Row {row} clues: {clues} | Petunjuk baris {row}: {clues} |
| `game.nonogram.clue.column` | Column {column} clues: {clues} | Petunjuk kolom {column}: {clues} |
| `game.nonogram.cell.label` | Row {row}, column {column}: {state} | Baris {row}, kolom {column}: {state} |
| `game.nonogram.cell.empty` | empty | kosong |
| `game.nonogram.cell.filled` | shaded | diwarnai |
| `game.nonogram.cell.marked` | crossed out | dicoret |
| `game.nonogram.picture.<id>` | per picture (e.g. "Cat") | per picture (e.g. "Kucing") |

`{clue}` is the clue's numbers joined by a space (e.g. "3 1"; "0" for an
empty line). Removed keys: `game.soon.nonogram.title`,
`game.soon.nonogram.description` (the live `game.nonogram.*` keys replace
them).

## Technical structure
    src/games/nonogram/
      Game.tsx                 default export; React UI and wiring only
      nonogram.css             game styles using theme tokens
      engine/nonogram.ts       pure engine: clues, line solver, uniqueness,
                               isSolved, checkProgress, hintFor, isLineSatisfied
      engine/pictures.ts       named pixel-picture catalogue (data + nameKey)
      state.ts                 pure state: newGame, applyCell, beginStroke,
                               continueStroke, strokePath, applyHint, undo,
                               redo, daily picture/day handling, recordSolve,
                               save/stats parse+serialize
    src/games/registry.ts      add nonogram entry (category "logic") after
                               tic-tac-toe; load: () => import("./nonogram/Game")
    src/games/upcoming.ts      remove the nonogram ghost entry
    src/shell/GameCard.tsx     live nonogram tile uses the existing nonogram
      + src/shell/home.css     line-art emblem drawn in ink (no longer ghost-only)
    src/i18n/en.ts, id.ts      remove game.soon.nonogram.*, add game.nonogram.*
    tests/registry.test.ts     ids assertion includes nonogram; nonogram is
                               logic and titled "Ayo Lukis!" in both languages
    tests/upcoming.test.ts     ghost list is klondike, crossword, jigsaw
    tests/nonogram-engine.test.ts   new
    tests/nonogram-state.test.ts    new

- `engine/` and `state.ts` are pure TypeScript: no React, no DOM, no storage
  access. `Game.tsx` owns React state, `browserStorage()`, the timer hook,
  `useTranslation()` and the visibility listener. The engine uses the
  game-kit `Rng`, `dailyRng` and (via state) `History`.
- Engine API (sketch):
  ```ts
  type Size = 5 | 10 | 15;
  type CellMark = "empty" | "filled" | "marked";
  type Grid = readonly CellMark[];
  type Knowledge = "unknown" | "filled" | "empty";
  type Clue = readonly number[];                 // [] or [0] for an empty line
  interface Puzzle { size: Size; clues: { rows: readonly Clue[]; columns: readonly Clue[] }; solution: readonly boolean[]; }

  cluesFor(solution: readonly boolean[], size: Size): { rows: Clue[]; columns: Clue[] }
  deduceLine(states: readonly Knowledge[], clue: Clue): Knowledge[] | null  // null = contradiction
  solveLineByLine(clues, size): boolean[] | null   // null = needs guessing / unsolvable
  countSolutions(clues, size, limit = 2): number
  puzzleFromPicture(picture: Picture): Puzzle
  pickPicture(size: Size, rng: Rng, avoidId?: string): Picture
  dailyPicture(date: Date): Picture               // 10×10, via kit dailyRng(date)
  hintFor(puzzle: Puzzle, grid: Grid):
    | { kind: "reveal"; index: number; state: "filled" | "marked"; line: { type: "row" | "column"; number: number; clue: Clue } }
    | { kind: "contradiction"; line: { type: "row" | "column"; number: number; clue: Clue } }
    | { kind: "none" }
  checkProgress(puzzle: Puzzle, grid: Grid): { wrong: number }
  isSolved(puzzle: Puzzle, grid: Grid): boolean
  isLineSatisfied(cells: readonly CellMark[], clue: Clue): boolean
  ```
- Line deduction: per line, dynamic programming over positions × clue blocks
  considering only cells not known to be `empty` (marked); a cell is forced
  when every consistent placement of the clue agrees on it. Propagation
  iterates all rows then columns until nothing changes.
- State API (pure): `newGame(mode, size, pictureId, dayKey)`, `applyCell`,
  `beginStroke(state, index, tool)`, `continueStroke(state, stroke, index)`,
  `strokePath(from, to, size)` (a stroke paints one outcome onto every cell
  it passes, folded into a single history entry; `strokePath` fills in the
  skipped cells of a straight row or column segment),
  `applyHint`, `undo`, `redo`, `setMode`, `setSize`, `newPuzzle`,
  `isSolvedState`, `recordSolve`, `restoreSave(save, todayKey)`,
  `parseSavedGame`, `serializeSave`, `parseStats`, `serializeStats`,
  `emptyStats`, returning the next state plus the record to write when a
  solve first happens. `Game.tsx` wiring writes save/stats and drives the
  timer.
- Shell changes are limited to: registry entry, removing the nonogram ghost
  from `upcoming.ts`, showing the nonogram emblem on the live tile (CSS
  ink color), and i18n keys. No other shell screen changes. Removing the
  nonogram ghost tile is explicitly part of this module (the ui-redesign
  "ask first" boundary is satisfied by approving this spec).
- No new dependencies. Bundle: engine, state, catalogue, kit imports and UI
  stay in the lazy nonogram chunk; entry chunk gzip stays ≤ 100 kB (small
  i18n deltas only).

## Repository and delivery (GitHub)
- Repository: **`ffrizzyy/BrainFrizz`** — https://github.com/ffrizzyy/BrainFrizz
  (public), cloned at the project root; remote `origin`,
  `https://github.com/ffrizzyy/BrainFrizz.git`, branch `main`. Work lands
  directly on `main` (solo repo; no feature branches, no pull requests).
- GitHub About metadata (the repo's right-hand sidebar, kept in sync with
  this spec):
  - **Description**: "Puzzles and games that run entirely in your browser.
    No accounts, no ads, no nonsense." (EN only — GitHub metadata is not
    translated; under GitHub's 350-character limit.)
  - **Website / homepage**: https://brainfrizz.vercel.app
  - **Topics**: `puzzle-games`, `browser-games`, `game-collection`,
    `sudoku`, `nonogram`, `tic-tac-toe`, `crossword`, `solitaire`,
    `jigsaw-puzzle`, `react`, `typescript`, `vite`, `pwa`, `local-first`,
    `offline-first` (lowercase; add a game's topic when its module ships; at
    most 20).
  - **Visibility**: Public. **Default branch**: `main`.
  - **Features**: Issues on; Wiki off (documentation lives in `spec/` and
    `tasks/`, not the GitHub wiki). Releases/Tags: none — Vercel deploys
    `main` directly. No README file; the specs and task list are the docs.
  - Applied and refreshed with
    `gh repo edit ffrizzyy/BrainFrizz --description "…" --homepage https://brainfrizz.vercel.app --add-topic …`
    whenever the metadata in this list changes; verified with
    `gh repo view ffrizzyy/BrainFrizz --json description,homepageUrl,repositoryTopics,visibility`.
- The spec lives at `spec/SPEC-nonogram.md` and is committed with the code.
  After ship its `Status:` becomes `implemented`, `spec/capability-map.md`
  adds `nonogram` to the shipped modules, and `tasks/todo.md` ticks the V4
  tasks.
- Commit and push cadence (same as V1–V3):
  - `pnpm check` (`tsc --noEmit` + `vitest run` + `i18n:check`) must pass
    before every commit.
  - Stage only the files relevant to the change (no `git add -A`); commit
    messages state the change ("feat: add nonogram engine…", "docs: fold
    nonogram spec…").
  - Commit and push as major changes land; a single task may produce several
    commits and pushes (`git push origin main`).
  - Minimum checkpoints, each ending in `pnpm check` green + commit + push:
    1. Engine, picture catalogue, state and their tests.
    2. Registry entry, upcoming-list change, home tile emblem, i18n copy,
       `Game.tsx` + CSS; build size check (entry JS gzip ≤ 100 kB).
    3. Browser verification fixes (dev + preview).
    4. QA against this spec and the spec fold — clean tree, everything
       pushed.
  - Never force-push `main` or rewrite published history; never commit
    `node_modules/`, `dist/`, secrets or `.env` files; `gh` is used read-only
    for repo/deployment status.
- Deployment: **Vercel** auto-deploys every push to `main` (static
  `pnpm build` output with relative paths; no deploy command, no CI workflow
  file). Live URL: https://brainfrizz.vercel.app. Deployment state is read
  from the GitHub Vercel status check on the pushed `main` commit (the `vercel`
  CLI is not on PATH): after the final push it is briefly `pending` and must
  turn `success` before the live check.
- Live check after the Vercel status check is `success`: load
  https://brainfrizz.vercel.app
  and confirm Home shows the live "Ayo Lukis!" tile (ghost list now klondike,
  crossword, jigsaw), the game opens and plays, a reload resumes, and the
  console is clean. Returning visitors still on an older service worker may
  briefly see the previous build before the SW swaps itself and reloads the
  page once (see the shell spec's update model); a stale view is cleared by
  unregistering the service worker, deleting caches and reloading with cache
  ignored — it is not a defect.
- Wrap-up: working tree clean, local `main` equals `origin/main`
  (`git status`, `git log origin/main..HEAD` empty), Vercel status check
  `success`, live check passed; report the repo URL
  (https://github.com/ffrizzyy/BrainFrizz) and the live URL
  (https://brainfrizz.vercel.app).

## Testing strategy
Vitest, node environment:
- `tests/nonogram-engine.test.ts`: clue computation (rows/columns, empty
  lines → `0`/`[]`, full lines); `deduceLine` forced cells (e.g. length 5
  clue 3 forces the center; full line; `1 1 1` on length 5; already-known
  cells; contradiction returns null); `solveLineByLine` on a puzzle that
  needs row/column alternation and on one that needs guessing (null);
  `countSolutions` unique vs multiple; `puzzleFromPicture`; catalogue
  validation for every picture (id kebab + unique, bitmap matches size,
  non-empty, not full, unique solution, line-solvable, names present and
  non-empty in EN and ID, per-size minimum counts); `pickPicture`
  determinism and `avoidId`; `dailyPicture` same date → same picture,
  window of dates covers the catalogue, day boundary at local midnight;
  `hintFor` (reveals forced filled and forced empty with the right line and
  clue, skips cells already known, respects player marks, contradiction on
  wrong marks, never consults the solution — verified with a grid that is
  wrong but consistent, `none` case); `checkProgress` counts only wrong
  filled cells, ignores marks; `isSolved` exact match; `isLineSatisfied`.
- `tests/nonogram-state.test.ts`: defaults (casual, medium); tool
  transitions for cell states (fill/mark/clear/overwrite); drag strokes
  (paint-like-first-cell outcomes incl. erase, cross-out, a whole stroke as
  one history entry, undo/redo of the stroke, redo cleared on stroke start,
  cells already carrying the outcome ignored, solve mid-stroke reported once
  and locked afterwards, out-of-range indices); `strokePath` (row/column
  segments both directions, diagonals, same cell, no previous cell);
  undo/redo, redo cleared by new action; hint applied as an undoable entry;
  solve detection
  → record once (casual: size record; daily: medium + daily day/time) and
  save cleared; best-time update logic; new puzzle avoids the same picture
  and resets timer/history; setMode/setSize start fresh; daily mode: today's
  picture, stale-day save rejected, daily-solved view state; `recordSolve`
  purity; `parseSavedGame` accepts valid saves and rejects malformed ones
  (bad mode/size, daily with non-10 size or missing dayKey, casual with a
  dayKey, unknown pictureId, wrong grid length, bad cell values, non-empty
  first entry, index bounds, negative/non-finite elapsedMs); `parseStats`
  validation incl. daily pair consistency; serialize/parse round-trip.
- `tests/registry.test.ts` and `tests/upcoming.test.ts` updated as above.
- Manual browser checks before release: play a 5×5, a 10×10 and a 15×15
  casual puzzle to solve; hint reveals (filled and crossed) with reasons;
  check progress both outcomes; picture name revealed only on solve; solve
  clears the save and records stats once; reload mid-game resumes cells,
  history, timer, mode and size; daily: solve, reload → daily-solved view,
  switching to casual works, fake yesterday's `lastSolvedDay` restores
  today's daily; reset-stats dialog; right-click marks without switching
  tool; drag-paint a run of cells with mouse and with touch (one undo step,
  drag starting on a filled cell erases, right-drag crosses out, a drag
  that completes the picture locks the board); column clue numbers centered
  over their columns; keyboard-only play (tab stops, arrows, Enter/Space,
  tool switch);
  360 px layout for 15×15 with no horizontal scroll; light/dark/high-contrast
  contrast audit (clues, filled, marked, solved accent fill, disabled);
  offline play after one open; SW runtime cache gains only the nonogram
  chunk; no console errors; entry JS gzip ≤ 100 kB.

## Boundaries
- Always: `pnpm check` before commits; EN + ID copy for every string; pure
  engine/state modules without React or DOM; versioned storage keys
  (`brainfrizz.nonogram.save.v1`, `brainfrizz.nonogram.stats.v1`); every
  catalogue picture proven unique and line-solvable by tests; hints derived
  from clues + current marks only; AA contrast in all four theme
  combinations; states conveyed by more than color.
- Ask first: new dependencies; changes to `GameEntry`; changes to the save
  or stats schema in this spec; adding or removing other ghost tiles;
  anything needing a server.
- Never: analytics, accounts, ads, third-party scripts or sending player
  data anywhere; React/DOM imports in engine or state; hard-coded UI text;
  touching `brainfrizz.settings.v1` or other games' keys; hints peeking at
  the solution; force-pushing `main` or rewriting published history;
  committing `node_modules/`, `dist/`, secrets or `.env` files.

## Success criteria
- Home lists "Ayo Lukis!" as a live Logic tile (emblem, "Play →", link to
  `#/game/nonogram`); the ghost list is klondike, crossword, jigsaw; every
  category tab still shows at least one tile.
- 5×5, 10×10 and 15×15 casual puzzles and the 10×10 daily puzzle are
  playable by keyboard, mouse and touch (tap, right-click and drag-paint,
  one undo step per stroke, clues centered over their column / row); every
  catalogue puzzle has exactly
  one solution and is solvable by line deduction alone (enforced by tests).
- Hint reveals one cell with its reason; Check progress reports matching /
  wrong fills; the picture's name is revealed on solve; the daily rotates
  at local midnight and is the same for everyone on a given local date.
- Save/resume, undo/redo, timer, per-size records, daily records and reset
  stats work; solve clears the save and records once; offline play works
  after one open and the SW caches the nonogram chunk lazily.
- `pnpm check` green; entry JS gzip ≤ 100 kB; 360 px no horizontal scroll
  (including 15×15); AA contrast in all four theme combinations; zero
  console errors.
- Delivered to GitHub: `pnpm check` green before every commit; commits
  pushed to `origin main` (`main` == `origin/main`, clean tree); Vercel
  status check `success` for the final commit; https://brainfrizz.vercel.app
  serves the live "Ayo Lukis!" tile and game with a clean console;
  `spec/SPEC-nonogram.md` marked `implemented` and `spec/capability-map.md`
  lists `nonogram` as shipped.

## Out of scope (deferred)
- Larger sizes (20×20, 25×25), non-square or rectangular boards.
- Multi-color nonograms (color clues) and triangle/diagonal cells.
- Importing or authoring custom puzzles; sharing pictures.
- Extra tools such as "no-guess assist" auto-crossing or auto-completing
  finished lines.
- Hint usage tracking in stats or hint-limited scoring.
- Daily streaks, a daily calendar or an archive of past dailies.
- Game sounds; picture-pack theming.
- Persisting mode/size after a finished puzzle and reload (a fresh visit
  starts from the defaults).

## Open questions
None blocking. Decisions to flag for review:
- Daily puzzle is fixed at 10×10 and its solves count toward Medium's
  records; "Reset stats" also clears today's daily completion (today's
  daily becomes playable again).
- Default for a fresh visit: casual, medium (10×10), consistent with
  tic-tac-toe's default difficulty of medium.
- Hint reveals forced-filled cells as shaded and forced-empty cells as
  crossed out (×); a contradiction is reported instead of revealing a cell.
- Undo/redo are disabled once the puzzle is solved; daily has no restart.
- Live tile order on Home follows registry order: tic-tac-toe, then nonogram.
- Registry entry appended after tic-tac-toe; the picture roster and names
  are settled during implementation, with per-size minimums enforced by
  tests.
