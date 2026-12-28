# Spec: tic-tac-toe (BrainFrizz) — V1

Status: implemented

Module id: `tic-tac-toe`, display name "Ayo Tic-Tac-Toe!" (both languages).
First real game; replaces the `demo` placeholder and is the first consumer of
`spec/SPEC-game-kit.md`.

## Objective
Play a classic 3×3 tic-tac-toe game in BrainFrizz:
- **Vs computer** with three difficulties (easy, medium, hard).
- **Two players on one device** (pass and play).

Progress, undo/redo, timer and win/loss/draw record persist per the game-kit
contract. A player opens the game, plays, closes the tab, comes back and
continues the in-progress game. The shell stays unchanged except the registry,
the dictionaries and removing `demo`.

## Rules and game flow
- Board: 9 cells, row-major indices 0–8. Marks `X` and `O`. `X` always moves
  first.
- Vs computer: the player is always `X`; the computer is `O` and replies
  **immediately** in the same turn (no thinking delay, no async states).
- Two players: turns alternate `X`, `O`, `X`, …
- Game ends when a line of three exists (status "won", winning line
  highlighted and named in the status text) or the board is full (status
  "draw").
- After a game ends: board stays visible and locked; "New game" resets the
  board, timer, undo history and redo history, keeping the current mode and
  difficulty.
- Changing mode or difficulty starts a new game immediately (the in-progress
  game is discarded; stats are kept).
- Defaults for a fresh game with no save: mode **computer**, difficulty
  **medium**.

### Undo / redo
- Vs computer: each history entry is a full round — the player's move plus
  the computer's immediate reply (or the terminal position if the player's
  move ended the game). Undo returns the board to the player's previous turn;
  redo replays the round.
- Two players: each history entry is one move.
- Any new move clears redo. Undo and redo are available after the game ends
  and reopen play; the timer resumes when the reopened position is in play.
- Undo/redo never change the timer and never double-count stats (see Stats).

### Timer
- Counts elapsed time while the game is in progress and the tab is visible;
  pauses on game end and on `visibilitychange` to hidden; resumes when the
  tab is visible again; resets on new game; resumes from the saved elapsed
  time after reload. Displayed as `m:ss`.

### Saves and resume
- Storage keys (game-kit `createStoredValue`):
  - Save: `brainfrizz.tic-tac-toe.save.v1`
  - Stats: `brainfrizz.tic-tac-toe.stats.v1`
- The in-progress game is saved on every state change (move, undo, redo,
  mode/difficulty change, new game) and on `pagehide` (to flush elapsed time).
  It is removed the moment a game ends: a finished board stays on screen
  until the player leaves or starts a new game; reopening later starts fresh.
- Save shape:
  ```ts
  interface SavedGame {
    mode: "computer" | "two-player";
    difficulty: "easy" | "medium" | "hard";
    seed: number;                        // 32-bit, chosen at new game
    statsRecorded: boolean;
    entries: readonly GameSnapshot[];    // history entries, non-empty
    index: number;                       // 0 <= index < entries.length
    elapsedMs: number;                   // timer value at save time
  }
  interface GameSnapshot {
    board: readonly (null | "X" | "O")[]; // length 9
    turn: "X" | "O";
    status: "playing" | "won" | "draw";
    winner: null | "X" | "O";             // set only when status "won"
    line: null | readonly [number, number, number]; // set only when "won"
  }
  ```
- On mount the save is parsed and validated (structure, cell values, status
  /winner/line consistency with the board, index bounds, non-negative finite
  elapsedMs). Invalid or corrupt data is ignored: the game starts fresh with
  defaults and overwrites the key on the next change.
- The save includes `seed` so computer moves are fully determined by the saved
  state: each computer move seeds `createRng` from the save seed and the
  current board. Easy and medium therefore vary between games but replay
  identically after a resume.

### Computer player (`chooseComputerMove(board, difficulty, rng)`)
- **Easy**: uniformly random legal move.
- **Medium**: take an immediate winning move; else block the player's
  immediate win; else random legal move.
- **Hard**: perfect play (minimax) — never loses; prefers winning sooner and
  losing later; picks among equally optimal moves using `rng`, so games vary
  while remaining perfect.

### Stats
- Stored shape:
  ```ts
  interface TicTacToeStats {
    easy: OutcomeRecord;
    medium: OutcomeRecord;
    hard: OutcomeRecord;
  }
  ```
  (`OutcomeRecord` from game-kit; player is `X`: win = player wins, loss =
  computer wins, draw = draw.) Only vs-computer games are recorded;
  two-player games are not counted.
- Recorded exactly once per game at the moment it ends, guarded by
  `statsRecorded`; undoing a finished game and reaching another finish again
  in the same game never records twice. A new game resets the guard.
- The game screen shows the record for the selected computer difficulty
  ("Wins n · Losses n · Draws n"). A "Reset stats" button opens the shared
  `ConfirmDialog`; confirming clears the key and zeroes the display. Stats
  are never reset by changing mode/difficulty or by a new game.

## UI
Screen content, inside the shell's GameScreen frame (tracked-caps Back link +
serif `h1` title handled by the shell; quiet-editorial restyle in
`spec/SPEC-ui-redesign.md`):
1. **Controls**: tracked-caps kicker labels over rectangular ink-outline
   segmented buttons — mode switch (Vs computer / 2 players) and, in computer
   mode, difficulty switch (Easy / Medium / Hard). Pressed segment = ink fill +
   paper text, hover wash; `aria-pressed` inside labelled groups
   (`role="group"`).
2. **Status line**: serif ~1.375rem, `role="status"`, polite live region
   updating on every change; ink while playing, `--color-accent-text` when the
   game is finished (win or draw). Deadpan copy covers: player's turn (`X`),
   two-player turns (`X` / `O`), player wins, computer wins, `X` wins, `O`
   wins, draw.
3. **Board**: crossword hairline grid — a 3×3 CSS grid of 9 transparent
   buttons with only internal 1px ink rules (no outer box, square cells via
   `aspect-ratio: 1`). Marks are serif 700, `clamp(2.5rem, 14vw, 4.25rem)`; X
   and O are both ink. Empty-cell hover: wash background + faint ink "·" hint.
   Each cell shows its mark and has an accessible name ("Row 1, column 2:
   empty / X / O", localized). Filled cells and cells after game end use
   `aria-disabled="true"` (not `disabled`) so keyboard focus never drops after
   a move; activating them does nothing. Winning cells get a
   `--color-accent-soft` wash, mark in `--color-accent-text` and a 2px accent
   inset rule, in addition to the status text naming the winner.
4. **Info row**: tracked-caps micro-label with tabular numerals — timer and, in
   computer mode, stats for the current difficulty with a "Reset stats"
   underlined ghost text button.
5. **Actions**: Undo/Redo as ink-outline secondary buttons with the global
   muted-hairline disabled style; "New round" as the violet primary CTA.
- Reset dialog: paper surface, 1px ink border, serif question, ghost cancel +
   violet primary confirm.

- No animations; existing global reduced-motion CSS handles transitions. No
  game sounds in this version.
- All controls are native buttons in DOM order, usable by keyboard alone
  (Tab, Enter/Space); visible focus comes from the shell's `:focus-visible`
  ring (inset on board cells so it stays inside the grid).
- Colors come only from theme tokens (X and O marks, winning highlight,
  disabled states) and must pass WCAG 2.2 AA contrast in light, dark and both
  high-contrast themes. Layout works at 360 px with no horizontal scrolling:
  board fits (`min(100%, 22rem)`, square cells, marks scale with the cell),
  controls wrap.
- Every UI string (title, description, labels, status, aria-labels, dialog,
  timer, stats) lives in `en.ts` / `id.ts` under `game.tic-tac-toe.*`,
  including the native-language title "Ayo Tic-Tac-Toe!" in both.

## Technical structure
    src/games/tic-tac-toe/
      Game.tsx              default export; React UI and wiring only
      tic-tac-toe.css       game styles using theme tokens
      engine/tic-tac-toe.ts pure rules, winner detection, chooseComputerMove
      state.ts              pure game state: newGame, makeMove, undo, redo,
                            outcome recording step, save/stats parse+serialize
    src/games/demo/         deleted (placeholder replaced)
    src/games/registry.ts   demo entry replaced by tic-tac-toe (category "classic")
    src/i18n/en.ts, id.ts   remove game.demo.*, add game.tic-tac-toe.*

- `engine/` and `state.ts` are pure TypeScript: no React, no DOM, no storage
  access. `Game.tsx` owns React state, `browserStorage()`, the timer hook,
  `useSettings()` (for language/effective settings) and the visibility
  listener.
- Engine API:
  ```ts
  type Mark = "X" | "O";
  type Cell = Mark | null;
  type Board = readonly Cell[]; // length 9
  type Difficulty = "easy" | "medium" | "hard";
  type Mode = "computer" | "two-player";
  type ComputerDifficulty = Difficulty;

  createEmptyBoard(): Board
  applyMove(board: Board, index: number, mark: Mark): Board // throws RangeError if illegal
  winnerOf(board: Board): { player: Mark; line: readonly [number, number, number] } | null
  isFull(board: Board): boolean
  legalMoves(board: Board): number[]
  chooseComputerMove(board: Board, difficulty: Difficulty, rng: Rng): number // throws if board full
  ```
- State API (pure): `newGame(mode, difficulty, seed)`, `applyPlayerMove`,
  `undo`, `redo`, `setMode`, `setDifficulty`, returning the next state plus
  the outcome to record when a game first ends; `parseSavedGame`,
  `serializeSave`, `parseStats`, `serializeStats`. The `Game.tsx` wiring
  writes save/stats and drives the timer. Computer replies happen inside
  `applyPlayerMove` so a round is one pure transition.
- No new dependencies. Registry test updated: the demo-specific assertion
  becomes the tic-tac-toe one (`id` `tic-tac-toe`, category `classic`, title
  "Ayo Tic-Tac-Toe!" in both languages); `game.demo.*` keys and the
  `src/games/demo/` folder are removed.
- Bundle: engine, state, kit imports and UI stay in the lazy tic-tac-toe
  chunk; the entry chunk gzip stays ≤ 100 kB (only small i18n copy changes,
  minus the removed demo keys).

## Testing strategy
Vitest, node environment:
- `tests/tic-tac-toe-engine.test.ts`: `applyMove` immutability and illegal
  moves, all 8 winning lines and non-winning boards, draw/full detection,
  `legalMoves`; easy randomness with seeded rng, medium takes wins/blocks/
  falls back to random, hard never loses (exhaustive search over every
  possible sequence of player moves with hard as `O`), hard takes immediate
  win, hard blocks, hard-vs-hard from empty ends in a draw, `rng` determinism
  (same seed → same move), full-board throw.
- `tests/tic-tac-toe-state.test.ts`: defaults for a fresh game; make-move
  flow in computer mode (immediate reply, round-level history) and
  two-player mode; undo/redo rules, redo cleared by new move, undo after
  finish reopens and status clears; outcome recorded exactly once with
  undo/redo replay; new game resets timer/guard but keeps mode/difficulty;
  setMode/setDifficulty start new games; `parseSavedGame` accepts valid saves
  and rejects malformed ones (wrong board length, bad cells, index bounds,
  inconsistent winner/line/status, negative or non-finite elapsedMs, bad
  seed); `parseStats` validation; serialize/parse round-trip.
- Existing `tests/registry.test.ts` still passes after replacing demo.
- Manual browser checks before release: play both modes and all three
  difficulties; keyboard-only play; reload mid-game resumes board, history,
  timer and mode/difficulty; finishing clears the save and records stats
  once; reset-stats dialog; 360 px layout; light/dark/high-contrast contrast
  of marks, winning highlight and disabled states; offline play after one
  open; SW runtime cache gains only the tic-tac-toe chunk; no console
  errors; entry JS gzip ≤ 100 kB.

## Boundaries
- Always: `pnpm check` before commits; EN + ID copy for every string; pure
  engine/state modules without React or DOM; versioned storage keys
  (`brainfrizz.tic-tac-toe.save.v1`, `brainfrizz.tic-tac-toe.stats.v1`).
- Ask first: new dependencies; changes to `GameEntry`; changes to the save or
  stats schema in this spec; anything needing a server.
- Never: analytics, accounts, ads, third-party scripts or sending player data
  anywhere; React/DOM imports in engine or state; hard-coded UI text;
  touching `brainfrizz.settings.v1`.

## Success criteria
- Home lists "Ayo Tic-Tac-Toe!" in the Classic category; `demo` is gone
  (folder, registry entry, i18n keys, registry test assertion).
- Both modes and all three difficulties are playable by keyboard and mouse,
  with correct status announcements, undo/redo, timer, stats, reset-stats
  confirmation, save/resume across reload and offline play after one open.
- Hard never loses; medium wins/blocks when it can; easy is random.
- `pnpm check` green; entry JS gzip ≤ 100 kB; 360 px no horizontal scroll;
  AA contrast in all four theme combinations; zero console errors.

## Out of scope (deferred)
- Larger boards (4×4), Gomoku or other variants.
- Online multiplayer or accounts.
- Game sounds and AI "thinking" delay/animation.
- Persisting mode/difficulty after a finished game and reload (a fresh visit
  starts from the defaults).
- Daily-challenge mode built on `dailySeed`.

## Open questions
None blocking. Decisions to flag for review: default mode computer /
difficulty medium; stats tracked only vs computer (per difficulty); timer
pauses when the tab is hidden and on game end; computer replies immediately.
