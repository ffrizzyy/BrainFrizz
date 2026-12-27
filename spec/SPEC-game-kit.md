# Spec: game-kit (BrainFrizz) — V1

Status: implemented

Module id: `game-kit` (see `spec/capability-map.md`). Implements the deferred
game-kit item in `spec/SPEC-platform-shell.md`.

## Objective
Shared, pure-TypeScript building blocks that every BrainFrizz game reuses, so
each new game only writes its own rules, board and copy:

| Piece | Purpose |
|---|---|
| Seeded PRNG | Deterministic randomness for computer players and generators |
| Daily seed | One stable seed per local calendar day |
| Undo/redo history | Snapshot stack with undo, redo and push-clears-redo |
| Elapsed timer | Accumulated play time with start/pause/reset and restore |
| Versioned per-game storage | Safe JSON persistence with injectable storage |
| Outcome stats | Win/loss/draw record with immutable updates and validation |

Success: `tic-tac-toe` ships on these pieces without touching the shell, and
later games (nonogram, card games) reuse them unchanged.

## Tech stack and structure
- TypeScript strict, no dependencies. `src/kit/` contains only pure modules:
  **no React import and no DOM access** (no `window`, `document`, direct
  `localStorage`). Everything is unit-testable in Vitest's node environment.
- The one browser adapter, `browserStorage()`, lives in `src/kit/storage.ts`
  and is the only place that reads `globalThis.localStorage`, inside
  `try/catch`; it returns `null` when storage is unavailable.
- Kit files are imported only by lazy game chunks (never by `src/shell/` or
  `src/main.tsx`), so they never count toward the 100 kB initial JS budget.
- React bindings do not belong in `src/kit/`. A small shared timer-display
  hook lives in `src/ui/` instead.

    src/kit/rng.ts        createRng, Rng
    src/kit/daily.ts      dayKey, dailySeed, dailyRng
    src/kit/history.ts    createHistory, History, HistorySnapshot
    src/kit/timer.ts      createTimer, Timer
    src/kit/storage.ts    StorageLike, browserStorage, createStoredValue
    src/kit/stats.ts      Outcome, OutcomeRecord, recordOutcome, parseOutcomeRecord
    src/ui/useElapsedMs.ts  React hook re-rendering once per second while running
    tests/game-kit.test.ts  unit tests for every module

## API contracts

### `rng.ts`
```ts
export interface Rng {
  next(): number;                       // [0, 1)
  int(maxExclusive: number): number;    // integer in [0, maxExclusive)
  pick<T>(items: readonly T[]): T;
}
export function createRng(seed: number | string): Rng;
```
- Mulberry32 generator; a string seed is reduced to a 32-bit state with
  FNV-1a. Same seed → same sequence; different seeds → unrelated sequences.
- `int` throws RangeError when `maxExclusive` is not an integer ≥ 1;
  `pick` throws RangeError on an empty array.

### `daily.ts`
```ts
export function dayKey(date: Date): string;    // local "YYYY-MM-DD"
export function dailySeed(date: Date): string; // `daily:${dayKey(date)}`
export function dailyRng(date: Date): Rng;
```
- Local calendar day (not UTC); `dailyRng(a)` and `dailyRng(b)` produce the
  same sequence for any two dates with the same `dayKey`.

### `history.ts`
```ts
export interface HistorySnapshot<T> {
  entries: readonly T[];
  index: number; // 0 <= index < entries.length
}
export interface History<T> {
  present(): T;
  canUndo(): boolean;
  canRedo(): boolean;
  push(value: T): void;   // drops the redo tail, appends, moves index to the end
  undo(): T | null;       // null when canUndo() is false
  redo(): T | null;       // null when canRedo() is false
  snapshot(): HistorySnapshot<T>; // copies entries; safe to persist
}
export function createHistory<T>(initial: T): History<T>;
export function createHistoryFrom<T>(snapshot: HistorySnapshot<T>): History<T>;
```
- `createHistoryFrom` trusts its caller for validation (the game's parser
  validates persisted snapshots before calling it); it throws RangeError when
  `entries` is empty or `index` is out of range.
- `snapshot()` and constructors copy the array so later pushes never mutate
  a previously returned snapshot.

### `timer.ts`
```ts
export interface TimerOptions {
  now: () => number;      // monotonic milliseconds
  elapsedMs?: number;     // accumulated time to resume from, default 0
  running?: boolean;      // start running immediately, default false
}
export interface Timer {
  start(): void;          // idempotent
  pause(): void;          // idempotent
  reset(): void;          // elapsed 0 and paused
  elapsedMs(): number;    // accumulated + current run
  isRunning(): boolean;
}
export function createTimer(options: TimerOptions): Timer;
```
- Time only advances while running. `elapsedMs` never decreases except on
  `reset()`. Negative `elapsedMs` option throws RangeError.

### `storage.ts`
```ts
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}
export function browserStorage(): StorageLike | null;

export interface StoredValueOptions<T> {
  key: string;                          // versioned: brainfrizz.<scope>.v1
  parse: (value: unknown) => T | null;  // shape validation; null = invalid
  storage: StorageLike | null;
}
export interface StoredValue<T> {
  load(): T | null;
  save(value: T): void;
  clear(): void;
}
export function createStoredValue<T>(options: StoredValueOptions<T>): StoredValue<T>;
```
- Values are stored as `JSON.stringify(value)`. The schema version lives in
  the key (`brainfrizz.<gameId>.<slice>.v1`), so a schema change means a new
  key; old data is ignored and never migrated in place.
- `load()` returns `null` when the key is missing, storage throws, the JSON
  is corrupt, or `parse` returns `null`.
- `save()` and `clear()` swallow storage errors (blocked, quota full); the
  game keeps working in memory and shows no error screen.
- `storage: null` makes every operation a safe no-op (`load` → `null`).
- The kit never reads or writes `brainfrizz.settings.v1`; settings reach
  games only through the shell's public API.

### `stats.ts`
```ts
export type Outcome = "win" | "loss" | "draw";
export interface OutcomeRecord {
  played: number;
  wins: number;
  losses: number;
  draws: number;
}
export function emptyOutcomeRecord(): OutcomeRecord;
export function recordOutcome(record: OutcomeRecord, outcome: Outcome): OutcomeRecord;
export function parseOutcomeRecord(value: unknown): OutcomeRecord | null;
```
- `recordOutcome` is immutable: returns a new record with `played + 1` and
  the matching bucket `+ 1`.
- `parseOutcomeRecord` accepts only plain objects whose four fields are
  non-negative safe integers; anything else → `null`.

### `src/ui/useElapsedMs.ts`
```ts
export function useElapsedMs(timer: Timer, running: boolean): number;
```
- Returns `timer.elapsedMs()` and re-renders once per second while
  `running` is true; clears its interval on pause or unmount. No timers run
  while paused.

## Commands
    pnpm check         # tsc --noEmit + vitest run + i18n:check
    pnpm test          # vitest run (includes tests/game-kit.test.ts)
    pnpm build         # entry JS stays ≤ 100 kB gzip; kit code lands in game chunks

## Code style
Pure named exports, no classes, no globals, no `any`. Side-effect-free
factories (`create*`). Time, randomness and storage are injected so tests run
deterministically in node.

```ts
const rng = createRng("seed");
const history = createHistory<Board>([null, null, null, null, null, null, null, null, null]);
history.push(next);
const timer = createTimer({ now: () => fakeNow, elapsedMs: savedElapsed, running: true });
const save = createStoredValue({ key: "brainfrizz.game.save.v1", parse, storage: browserStorage() });
```

## Testing strategy
Vitest, node environment, `tests/game-kit.test.ts`:
- rng: same seed → same sequence; string vs numeric seeds; `next()` in
  `[0, 1)`; `int` range and validation; `pick` validation.
- daily: `dayKey` local date formatting (including single-digit month/day);
  same day → same seed, adjacent days → different seed.
- history: push/undo/redo navigation, push clears redo, boundaries return
  null, snapshot copy isolation, `createHistoryFrom` round-trip and range
  errors.
- timer: fake clock accumulation across start/pause/resume, idempotent calls,
  reset, restore with `elapsedMs`/`running`, negative elapsed throws.
- storage: round-trip save/load, missing key, corrupt JSON, parse rejection,
  storage get/set/remove throwing, `storage: null` no-ops.
- stats: immutable updates for each outcome, `parseOutcomeRecord` accepts
  valid and rejects missing/negative/fractional/non-object values.

## Boundaries
- Always: `pnpm check` before commits; pure modules without React/DOM;
  injectable time, randomness and storage; versioned keys
  `brainfrizz.<scope>.v1`.
- Ask first: new dependencies; changes to any stored schema in this spec;
  reading anything from the settings key.
- Never: import React or DOM code into a kit module; touch
  `brainfrizz.settings.v1`; send anything off the device.

## Success criteria
- Every module above exists with the stated API and passing tests.
- `src/kit/` contains no React or DOM imports (`grep` shows zero
  `react`, `window`, `document`, `localStorage` references outside the
  `browserStorage()` adapter).
- Importing the kit never grows the initial JS budget: build report shows
  entry chunk unchanged apart from copy changes.
- `tic-tac-toe` uses rng, history, timer, storage, stats and the timer hook
  without duplicating any of this logic.

## Out of scope (deferred)
- Daily-challenge UI or scheduling (only the seed helpers ship now).
- Storage migration between key versions.
- Sound effects (the shell owns the confirmation blip; games decide later).
- Async/remote saves of any kind.

## Open questions
None blocking. Decisions to flag: local (not UTC) day boundaries for
`dayKey`; stats limited to win/loss/draw tallies.
