# Implementation Plans: BrainFrizz

- **V1 — platform-shell** (shipped): `spec/SPEC-platform-shell.md` (approved) → sections 1–7 below.
- **V2 — game-kit + tic-tac-toe**: `spec/SPEC-game-kit.md`, `spec/SPEC-tic-tac-toe.md` (approved) → "V2 Plan" at the end.

Tasks: `tasks/todo.md`

## 1. Approach
Build the shell as pure core modules (i18n, settings store, router, registry) covered by
node-only Vitest tests, wrap them in a thin React 19 UI with plain-CSS tokens, then add
the PWA layer (manifest + hand-written service worker with a build-time precache list).
No router/i18n/DOM-test libraries; runtime deps stay React + React DOM only.

Git cadence: the scaffold is pushed to a new GitHub repo `BrainFrizz` right after it
builds (task 3). After that, every major change is committed and pushed once `pnpm
check` passes — several commits and pushes inside one task are allowed.

## 2. Components

| Component | Files | Responsibility |
|---|---|---|
| Brand & font assets | `src/assets/brand/**`, `src/assets/fonts/**`, `public/` icons | Logo pack extracted (7 folders), zip deleted; black icons/favicons in `public/`; self-hosted Outfit variable woff2 + OFL.txt |
| Scaffold | `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/vite-env.d.ts`, `src/main.tsx` | pnpm project, React 19 + Vite 7 + TS 5.9 strict, Vitest 3 node config, `base: './'`, `__APP_VERSION__` define, scripts |
| Repo | git + GitHub | `git init -b main`, GitHub repo `BrainFrizz` (ask visibility; only if `gh` signed in and name free), incremental commit + push after each major change |
| Tokens & base CSS | `src/styles/tokens.css`, `src/styles/base.css` | Light `#FAFAFC` / dark `#121218` / boosted high-contrast tokens; violet accent scale; `@font-face` Outfit 400–800; focus ring; skip link; fade; reduced-motion kill switch |
| i18n core | `src/i18n/en.ts`, `id.ts`, `index.ts`, `tests/i18n.test.ts` | Typed flat dictionaries, `Key` from `en.ts`, `t(lang, key, params)` with `{name}`; parity test |
| Settings store | `src/shell/settings/store.ts`, `tests/settings.test.ts` | Pure defaults/detection/validation/persistence/in-memory fallback/derived state |
| Router | `src/shell/router.ts`, `tests/router.test.ts` | `parseHash(hash) → Route`; unknown → home |
| Registry | `src/shell/registry.ts`, `src/games/registry.ts`, `tests/registry.test.ts` | `GameEntry` contract, `validateRegistry`, `games` array (registry order = catalog order) |
| Demo game | `src/games/demo/Game.tsx`, `demo.css` | "Ayo Demo!" placeholder UI (content only, no heading/chrome) |
| Settings React layer | `src/shell/settings/instance.ts`, `SettingsProvider.tsx`, `blip.ts`, `src/shell/useTranslation.ts`, `src/shell/public.ts` | Store singleton, context/hook, `<html>` side effects, Web Audio blip, public API |
| App frame | `src/shell/App.tsx`, `Header.tsx`, `shell.css` | Skip link, header with logo lockup + nav, keyed fade container, route switch, focus/title/scroll management |
| Home screen | `src/shell/HomeScreen.tsx`, `CategoryChips.tsx`, `GameCard.tsx`, `home.css` | h1 + tagline, chips filter, monogram cards, empty-category state |
| Game screen | `src/shell/GameScreen.tsx`, `game-screen.css`, `src/ui/Spinner.tsx` | Back link, shell-owned h1, loading status, error panel + manual retry, renders `entry.load()` component |
| Settings screen | `src/shell/SettingsScreen.tsx`, `settings.css`, `src/ui/ConfirmDialog.tsx` | 5 controls, OS-reduced-motion disabled hint, sound blip, reset with confirmation |
| About screen | `src/shell/AboutScreen.tsx`, `about.css` | Description, privacy line, version, logo/font credits |
| PWA | `public/manifest.webmanifest`, `index.html`, `scripts/vite-plugin-sw.ts`, `scripts/sw-template.js`, `vite.config.ts`, `src/main.tsx` | Manifest, favicon links, build-time `sw.js` with precache list, prod-only registration |
| Tests | `tests/i18n.test.ts`, `router.test.ts`, `settings.test.ts`, `registry.test.ts` | Node-only unit tests |

`src/kit/` is not created in V1 (module `game-kit` comes later).

## 3. Key contracts and data flow

### GameEntry
```ts
export interface GameEntry {
  id: string;              // kebab-case, equals folder name under src/games/
  category: "logic" | "cards" | "word" | "picture" | "classic";
  titleKey: string;        // i18n key
  descriptionKey: string;  // i18n key
  load: () => Promise<{ default: React.ComponentType }>;
}
```
- Screen ownership: the shell's `GameScreen` renders the Back link, the screen `h1`
  (localized game title) and loading/error chrome. `Game.tsx` renders only the game
  UI — no `h1`, no shell chrome. This guarantees one `h1` per screen and gives the
  route-change focus effect a stable target while the chunk loads.
- `validateRegistry(entries, en, id)` is pure (unique kebab id, valid category,
  non-empty `titleKey`/`descriptionKey` in both dicts). The test additionally checks
  folder-name match via `fs.readdirSync('src/games')` and resolves every `load()` to a
  default-export component.

### Settings
- Stored schema (`brainfrizz.settings.v1`): `{ language, theme, highContrast, reducedMotion, sound }`.
- Pure store (`store.ts`) takes injected `storage` (Storage-like or null) and `env`
  (`languages`, `prefersReducedMotion`), so everything runs in node tests.
- Derived state: resolved theme (`system` → matchMedia), `effectiveReducedMotion =
  stored || OS`. Store exposes `get()`, `update(patch)`, `reset()`, `subscribe(fn)`.
- `SettingsProvider` creates the singleton from browser env, subscribes, and applies to
  `<html>`: `lang`, `data-theme` (light|dark), `data-contrast="high"` when on,
  `data-reduced-motion="true"` when effective. CSS keys off these attributes (plus a
  `prefers-reduced-motion` media fallback).
- When the OS prefers reduced motion, the Settings toggle is shown checked + disabled
  with a helper line (effective state); stored value is preserved.
- `useSettings()` → `{ settings, effective, update, reset }`; `getSettings()` /
  `subscribeSettings()` for non-React consumers; all exported from `src/shell/public.ts`
  together with `useTranslation()`.
- Sound: synthesized Web Audio blip (~80 ms oscillator + gain envelope, no asset,
  try/catch) only when toggling sound OFF → ON.
- Reset: native `<dialog>` confirm; on confirm removes the storage key and recomputes
  derived defaults immediately.
- Storage failures (throwing methods / quota) are swallowed; store keeps working in
  memory and reports nothing to the user.

### Router & navigation
- `parseHash` strips `#`, matches `/`, `/game/:id` (id `[a-z0-9-]+`), `/settings`,
  `/about`; everything else → `{ name: "home" }`.
- `App` replaces the hash with `#/` when the parsed route is unknown or `game` id is
  not in the registry. `useRoute` subscribes to `hashchange`.
- On route change (effect keyed by route): scroll to top, focus the screen `h1`
  (`tabIndex={-1}`), set `document.title` from localized keys. Screen wrapper is keyed
  so the ~150 ms fade replays per navigation and remounts screens (Home filter resets).
- Header stays on all routes: horizontal lockup image (light: `3-transparent-black`,
  dark: `2-transparent-white`), nav links to `#/settings` and `#/about` with
  `aria-current="page"`.

### i18n
- `en.ts` is the source of truth (`as const`); `id.ts` is `Record<Key, string>`, so
  missing/extra keys fail typecheck. Runtime parity test catches empty values and any
  drift. `t(lang, key, params)` is pure; `useTranslation()` binds it to the settings
  language. All copy is namespaced `shell.*` / `game.<id>.*`.
- Tagline, demo description and credits copy are drafted in EN + ID during the
  implementation tasks (editable in one place each).

### Offline / PWA
- `vite.config.ts`: `base: './'`; custom plugin (apply: `build`) in
  `scripts/vite-plugin-sw.ts`.
- Plugin `generateBundle`: find the entry chunk, BFS its static `imports` (excluding
  `dynamicImports`) → shell chunks; union `chunk.viteMetadata.importedCss` and
  `importedAssets`; add `index.html` and public files (`manifest.webmanifest`, icons,
  favicons). Lazy game chunks are deliberately excluded. Emit `sw.js` from
  `scripts/sw-template.js` with `__VERSION__` (short hash of the list) and
  `__PRECACHE__`.
- SW runtime: install → `cache.addAll(precache)`; activate → delete caches with other
  versions; fetch (same-origin GET only) → cache-first across shell + runtime caches,
  miss → network then store in runtime cache, offline navigation → cached
  `index.html`. No `skipWaiting`, so a new version activates after old clients close.
- Registration: in `main.tsx` only when `import.meta.env.PROD && 'serviceWorker' in navigator`,
  `register('./sw.js')` after `load`.
- `public/manifest.webmanifest`: BrainFrizz, standalone, relative `start_url`/`scope`,
  black 192/512 icons, `theme_color #7660E4`, `background_color #FAFAFC`, plain English
  description.

## 4. Implementation order and parallelization

| Wave | Tasks | Notes |
|---|---|---|
| 1 (sequential bootstrap) | 1 assets/font → 2 scaffold → 3 git repo + first push → 4 tokens/base CSS | T4 can run alongside T5–T8 once scaffold exists |
| 2 (parallel pure modules, TDD) | 5 i18n, 6 settings store, 7 router, 8 registry core | Independent of each other; each is pure + tested in node; commit + push after T8 (CP1) |
| 3 (UI, sequential) | 9 demo game + registry wiring → 10 settings React layer → 11 Home → 12 Game screen → 13 Settings screen → 14 About → 15 App frame + Header | Screens 11–14 are standalone components; 15 assembles them and enables real browser verification; commit + push after T15 (CP2) |
| 4 | 16 PWA | Needs the finished app + build for precache verification; commit + push after (CP3) |
| 5 | 17 QA → 18 final wrap-up | 17 verifies against the spec; 18 confirms clean tree, everything pushed, reports URL |

Tasks 4, 5, 6, 7, 8 can be built in any order within their wave; everything else is
sequential as listed.

### Commit and push cadence
- After any task (or mid-task milestone) that lands a major change: run `pnpm check`,
  stage only the relevant files, commit with a clear message, push. A single task may
  produce several commits and pushes.
- Minimum checkpoints: task 3 (repo bootstrap), task 8 (core logic), task 15 (UI),
  task 16 (PWA), task 17 (QA fixes), task 18 (final verification).

## 5. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Outfit woff2 download unavailable | Fetch via Google Fonts CSS API (`wght@400..800`, latin subset) or google/fonts repo; if network fails, keep system-sans fallback, flag it and continue |
| SW precache list wrong (hashed names, game chunks leaking in) | Build-time analysis from Rollup bundle metadata; inspect `dist/sw.js` content; offline test in `pnpm preview` |
| Offline verification in a real browser | Use browser tooling if available, otherwise document exact manual steps and report what was not verified |
| Vitest 3 + Vite 7 compatibility | Pin `vitest ^3.2`; if incompatible, stop and ask (no silent upgrade to Vitest 4) |
| Dynamic `import()` of `Game.tsx` (CSS import) in node tests | Vitest stubs CSS by default; if not, configure `css: false` |
| React 19 types / plugin-react major mismatch | Use latest stable majors (`@vitejs/plugin-react` 5.x, Vite 7.x, TS 5.9) |
| `gh` not signed in / repo name taken / visibility unknown | Check `gh auth status` and name availability; ask public vs private before creating; on failure stop with the local commit ready |
| AA contrast in light/dark/high-contrast | Compute contrast ratios for used token pairs during QA and adjust tokens |
| `localStorage` blocked (private mode / quota) | Store constructor and all writes wrapped; in-memory fallback covered by tests |

## 6. Verification checkpoints

- **CP0 — Repo bootstrap (task 3):** GitHub repo `BrainFrizz` created, `origin` set,
  first commit pushed (or local commit reported if `gh` is blocked).
- **CP1 — Core logic (after tasks 5–8):** `pnpm check` green — `tsc --noEmit`, all unit
  tests, `i18n:check` parity; commit + push.
- **CP2 — UI (after task 15):** `pnpm dev` in a browser — all four routes; unknown
  route → Home; catalog filter + empty state; `#/game/demo` lazy-loads; loading state
  and failed-load retry (simulate by blocking the chunk/offline); settings survive
  reload; theme, high contrast, reduced motion and `lang` attributes switch; reset
  confirmation; sound blip; sound toggle; keyboard tab order; 360 px layout;
  commit + push.
- **CP3 — PWA (after task 16):** `pnpm build` + `pnpm preview` — `dist/sw.js` lists
  shell files and not the demo chunk; SW registered; reload works offline; demo works
  offline after one visit; never-opened (locked) chunk fails with retry UI offline;
  initial JS gzip from build output ≤ 100 kB; commit + push.
- **CP4 — QA & delivery (tasks 17–18):** `pnpm check` green after any QA fixes;
  working tree clean; all commits pushed; repo URL reported.

## 7. Out of scope for this plan
Everything in the spec's Out of Scope list (game-kit, real games, accounts,
leaderboards, PWA update prompt/install button, offline banner, custom domain,
OG/social meta, linter).

---

# V2 Plan: game-kit + tic-tac-toe

Specs: `spec/SPEC-game-kit.md` (approved), `spec/SPEC-tic-tac-toe.md` (approved)
Tasks: `tasks/todo.md` (Tasks 19–28)

## 1. Approach
Pure-first TDD: build the six `game-kit` modules, then the tic-tac-toe engine and
state module, all covered by node-only Vitest tests. Then swap the registry/i18n
copy (`demo` removed) and build the React UI that wires engine, state, kit, timer
hook and storage together. Finally verify in the browser (dev + preview), run QA
against both specs and wrap up. No shell component changes, no new dependencies;
kit and game code land only in the lazy tic-tac-toe chunk.

## 2. Components

| Component | Files | Responsibility |
|---|---|---|
| PRNG + daily seed | `src/kit/rng.ts`, `src/kit/daily.ts` | Mulberry32 + FNV-1a string seeds; `next`/`int`/`pick`; local `dayKey`/`dailySeed`/`dailyRng` |
| History + timer | `src/kit/history.ts`, `src/kit/timer.ts` | Snapshot stack (push clears redo, copy isolation); injectable-now elapsed timer with restore |
| Storage + stats | `src/kit/storage.ts`, `src/kit/stats.ts` | `StorageLike`, `browserStorage()` (only localStorage read), `createStoredValue` (versioned keys, safe parse/write); `OutcomeRecord`, `recordOutcome`, `parseOutcomeRecord` |
| Timer hook | `src/ui/useElapsedMs.ts` | Re-renders once per second while running; clears interval on pause/unmount |
| Tic-tac-toe engine | `src/games/tic-tac-toe/engine/tic-tac-toe.ts` | Immutable board ops, `winnerOf`, `isFull`, `legalMoves`, `chooseComputerMove` (easy/medium/hard minimax) |
| Tic-tac-toe state | `src/games/tic-tac-toe/state.ts` | Pure transitions (`newGame`, `applyPlayerMove`, `undo`, `redo`, `setMode`, `setDifficulty`), single-record guard, save/stats parse + serialize |
| Tic-tac-toe UI | `src/games/tic-tac-toe/Game.tsx`, `tic-tac-toe.css` | React wiring: controls, status, board, info, actions, reset-stats `ConfirmDialog`, timer/visibility/save effects |
| Registry + copy | `src/games/registry.ts`, `src/i18n/en.ts`, `id.ts` | `demo` → `tic-tac-toe` (category classic); `game.demo.*` removed; `game.tic-tac-toe.*` in EN + ID |
| Tests | `tests/game-kit.test.ts`, `tests/tic-tac-toe-engine.test.ts`, `tests/tic-tac-toe-state.test.ts`, `tests/registry.test.ts` | Node unit tests; registry demo assertion replaced by tic-tac-toe |

## 3. Key contracts and data flow
- Kit APIs and engine/state contracts are exactly as written in the two specs.
  `src/kit/` has no React/DOM except the guarded `browserStorage()` adapter;
  `engine/` and `state.ts` import neither React nor DOM nor storage globals.
- Save (`brainfrizz.tic-tac-toe.save.v1`): `{ mode, difficulty, seed, statsRecorded,
  entries, index, elapsedMs }`; stats (`brainfrizz.tic-tac-toe.stats.v1`):
  `{ easy, medium, hard }` `OutcomeRecord`s. Version lives in the key.
- Computer replies happen inside `applyPlayerMove`, so a vs-computer round
  (player move + reply, or the terminal position) is one pure transition and one
  history entry. Undo/redo therefore step per round in computer mode and per move
  in two-player mode. Each computer move seeds `createRng` from the saved `seed`
  plus the current board, so a resume replays identically.
- `Game.tsx` lifecycle:
  - Initial state is built synchronously in a `useState` initializer from the
    loaded save (invalid → defaults computer/medium). No restore effect, so
    StrictMode's double-mount cannot clobber the save.
  - Event handlers compute the next state with the pure state functions from the
    current render state, then set it. When the transition returns an outcome and
    `statsRecorded` is false, the handler persists stats immediately (handlers
    are not double-invoked by StrictMode; state updaters stay pure).
  - A save effect writes the save while `status === "playing"` (with current
    `timer.elapsedMs()`) and clears it when the game ends. `pagehide` flushes a
    final save with the latest elapsed time.
  - Timer: `createTimer` started/paused by effects keyed on status and document
    visibility; `useElapsedMs(timer, running)` drives the `m:ss` display.
  - Reset stats: shared `ConfirmDialog` → clear stats key + zero the display.
- i18n keys (EN + ID): `game.tic-tac-toe.title` ("Ayo Tic-Tac-Toe!" both) and
  `description`, plus `mode.*`, `difficulty.*`, `status.*`, `board.label`,
  `cell.label.*`, `time`, `stats.*` (labels + reset dialog), `actions.*`.

## 4. Implementation order

| Wave | Tasks | Notes |
|---|---|---|
| 1 (TDD, pure) | 19 rng + daily → 20 history + timer → 21 storage + stats + timer hook | Independent; all tests in `tests/game-kit.test.ts` |
| 2 (TDD, pure) | 22 engine → 23 state | State depends on engine + kit |
| 3 | 24 registry + i18n + demo removal | CP-V2-1: `pnpm check` green → commit + push |
| 4 | 25 Game.tsx + CSS | Typecheck + build, gzip check; commit + push |
| 5 | 26 browser verification (dev + preview) | CP-V2-2 UI, CP-V2-3 offline/size; commit + push fixes |
| 6 | 27 QA against both specs → 28 wrap-up | CP-V2-4: fold specs, clean tree, pushed, live check |

## 5. Risks and mitigations

| Risk | Mitigation |
|---|---|
| StrictMode double effects clobber save or double-count stats | Initial state from save in `useState` initializer; stats recorded in handlers guarded by `statsRecorded`; updaters pure |
| Minimax exhaustive test too slow | Memoize position evaluation; exhaustive "hard O never loses" run over reachable states; keep suite well under a few seconds |
| Contrast of marks / winning highlight in 4 theme combos | Use tokens only (`--color-accent-text`, `--color-text`, `--color-accent-soft`); measure ratios in QA as in V1 |
| Entry chunk growth from i18n copy | Keys are small and `game.demo.*` is removed; verify entry gzip stays ≤ 100 kB |
| SW precache accidentally includes game chunk | Plugin BFS follows static imports only; verify `dist/sw.js` and runtime cache in preview |
| Focus lost after a move | Cells use `aria-disabled` (stay focusable) and no-op when filled or finished |
| Timer drift on resume / hidden tab | Saved `elapsedMs` restored into `createTimer`; pause on hidden/finished; `pagehide` flush |

## 6. Verification checkpoints
- **CP-V2-1 — Core logic (after task 24):** `pnpm check` green (kit, engine, state,
  registry, i18n tests); commit + push.
- **CP-V2-2 — UI (after tasks 25–26, `pnpm dev`):** both modes and all three
  difficulties by keyboard; status live region; undo/redo; timer; stats + reset
  dialog; reload resumes board/history/timer/mode/difficulty; finish clears save
  and records stats once; undo after win reopens; 360 px no h-scroll; AA contrast
  in four theme combos; zero console errors.
- **CP-V2-3 — Offline and size (build + `pnpm preview`):** `dist/sw.js` excludes
  the tic-tac-toe chunk; runtime cache gains it after first open; offline play
  and reload resume work; entry JS gzip ≤ 100 kB.
- **CP-V2-4 — QA and delivery (tasks 27–28):** QA against both specs; specs folded
  (status implemented, deferred lists updated); `pnpm check` green; tree clean;
  pushed; Vercel production deployment Ready and live URL serves the game.

## 7. Out of scope for this plan
As in `spec/SPEC-tic-tac-toe.md`: larger boards/variants, online play, game
sounds, AI thinking delay, persisting mode/difficulty after a finished game,
daily-challenge UI, storage migrations.

---

# V3 Plan — Quiet Editorial Redesign

Spec: `spec/SPEC-ui-redesign.md` (delta). Touches tokens, base CSS, header,
home, game shell, tic-tac-toe, settings, about, and copy. No engine/state/kit
logic changes except the settings default theme (`light`).

## 1. Waves

| Wave | Tasks | Notes |
|---|---|---|
| 1 | 29 tokens + base CSS → 30 light default + header theme toggle | CP-V3-1: `pnpm check` green → commit + push |
| 2 | 31 copy deck EN/ID + upcoming ghost list + test → 32 home redesign | CP-V3-2: `pnpm check` green → commit + push |
| 3 | 33 game shell + dialog + settings + about CSS → 34 tic-tac-toe restyle | CP-V3-3: `pnpm check && pnpm build`, gzip check; commit + push |
| 4 | 35 browser verification (dev + preview) | contrast, keyboard, 360 px, themes, offline; fix + push |
| 5 | 36 fold specs + wrap-up | CP-V3-4: specs folded, tree clean, pushed, live check |

## 2. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Hairline borders fail 3:1 non-text contrast for controls | Interactive outlines (tabs, segments, secondary buttons, live-tile hover) use `--color-border-strong` (ink); hairlines only for structure |
| Serif system stack differences across OSes | Georgia is on Windows/macOS; Times New Roman and generic `serif` fall back; no metrics-dependent layout |
| Settings default change breaks V1 tests | Update `tests/settings.test.ts` expectations for `theme: "light"` and system-theme resolution tests |
| Ghost tiles read as clickable | Not links/buttons, not focusable, dashed border, muted, "Soon" sticker |
| Copy edits drift between EN and ID | i18n parity test + interpolation test run in `pnpm check` |
| Entry budget grows | Only strings + tiny components added; removed demo leftovers already gone; verify gzip ≤ 100 kB |

## 3. Verification checkpoints
- **CP-V3-1 (tasks 29–30):** new tokens/base styles, light default, header
  toggle; `pnpm check` green; commit + push.
- **CP-V3-2 (tasks 31–32):** copy deck + ghost tiles on home; `pnpm check`
  green; commit + push.
- **CP-V3-3 (tasks 33–34):** game shell, dialog, settings, about, tic-tac-toe
  restyled; build gzip ≤ 100 kB; commit + push.
- **CP-V3-4 (tasks 35–36):** browser pass (light default, dark toggle, 4
  contrast combos AA, keyboard, 360 px, zero console errors, preview/offline),
  specs folded, tree clean, pushed, Vercel Ready + live check.

---

# V4 Plan — Nonogram ("Ayo Lukis!")

Spec: `spec/SPEC-nonogram.md`. New module `src/games/nonogram/` (engine,
picture catalogue, state, UI), registered in `src/games/registry.ts`;
removes the nonogram ghost from `src/games/upcoming.ts`; live home tile
emblem in `GameCard.tsx`; `game.nonogram.*` copy EN + ID; new
`tests/nonogram-engine.test.ts` and `tests/nonogram-state.test.ts`; updates
to `tests/registry.test.ts` and `tests/upcoming.test.ts`.

## 1. Waves

| Wave | Tasks | Notes |
|---|---|---|
| 1 (pure engine, TDD) | 37 engine core → 38 picture catalogue + picture names → 39 state module | CP-V4-1: focused nonogram tests green (`tests/nonogram-engine.test.ts`, `tests/nonogram-state.test.ts`, `tsc --noEmit`). No commit: `tests/registry.test.ts` asserts one folder per game under `src/games`, so the `src/games/nonogram` folder cannot be on `main` before the registry entry lands in task 41 |
| 2 (copy + UI + promotion) | 40 copy deck EN/ID → 41 Game.tsx + CSS + registry/upcoming promotion → 42 live home tile emblem | CP-V4-2: `pnpm check && pnpm build`, gzip ≤ 100 kB; commit + push |
| 3 (verification) | 43 browser verification (dev + preview) | hints, check, daily, keyboard, 360 px, contrast, offline; fix + push |
| 4 | 44 QA + fold specs + wrap-up | CP-V4-4: specs folded, tree clean, pushed, Vercel success, live check |

## 2. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Solver bug lets a non-unique or guess-only picture into the catalogue | Unit tests for `deduceLine`, `solveLineByLine`, `countSolutions` on known puzzles; the catalogue test runs uniqueness + line-solvability over every picture inside `pnpm check` |
| Hint leaks the solution or gives useless output | `hintFor` runs only on clues + player marks; tests include a wrong-but-consistent grid and a contradiction grid; it never reads `puzzle.solution` |
| 15×15 board overflows 360 px or becomes unreadable | Board block `min(100%, 34rem)`, grid `auto repeat(n, 1fr)` with clue gutter, cells `aspect-ratio: 1`, clue text drops to `--text-2xs`; 360 px check in browser |
| 225-cell keyboard grid becomes a tab trap | Roving tabindex (one tab stop) + arrow keys; mode/size/tool controls are ordinary buttons |
| Daily determinism and midnight rollover | Picture derived from kit `dailyRng(date)` (local `dayKey`); day key fixed at puzzle start; stale daily saves ignored; tests over a date window |
| Save size grows with history on 15×15 | Full-grid snapshots (~225 chars each) are small for localStorage; parse validates length and bounds |
| Registry test asserts a single game id; upcoming test asserts 4 ghosts; ghost covering Logic collides with the live game | Registry entry, upcoming removal and both test updates land together in the promotion commit |
| Entry chunk budget | All new code sits in the lazy nonogram chunk; only strings enter the entry; verify gzip ≤ 100 kB |

## 3. Verification checkpoints
- **CP-V4-1 (tasks 37–39):** engine, catalogue, state; focused nonogram
  tests + `tsc --noEmit` green. Tasks 37–41 land in one commit at CP-V4-2
  because the registry folder-consistency test couples the new folder to the
  registry entry.
- **CP-V4-2 (tasks 40–42):** copy, UI, promotion, emblem; `pnpm check &&
  pnpm build`, entry gzip ≤ 100 kB; commit + push.
- **CP-V4-3 (task 43):** browser pass dev + preview (sizes to solve, hint
  reasons, check progress, daily + stale-day, reload resume, right-click,
  keyboard-only, 360 px 15×15, contrast in 4 combos, offline, SW cache
  gains only the nonogram chunk, zero console errors); fixes pushed.
- **CP-V4-4 (task 44):** QA against the spec; `SPEC-nonogram.md`
  `Status: implemented`; `capability-map.md` shipped list adds `nonogram`;
  tasks ticked; tree clean, `main` == `origin/main`; Vercel status check
  `success`; live check on https://brainfrizz.vercel.app.
