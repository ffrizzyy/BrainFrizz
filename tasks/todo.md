# Tasks: BrainFrizz

- **V1 — platform-shell** (shipped): `spec/SPEC-platform-shell.md` · Tasks 1–18
- **V2 — game-kit + tic-tac-toe** (shipped): `spec/SPEC-game-kit.md`, `spec/SPEC-tic-tac-toe.md` · Tasks 19–28

Plan: `tasks/plan.md`

Order is dependency-ordered. Tasks 4–8 may run in any order once task 2 is done.

**Commit & push cadence:** after any task (or mid-task milestone) that lands a major
change, once `pnpm check` passes — stage only the relevant files, commit with a clear
message, push. A single task may produce several commits and pushes. Minimum
checkpoints: V1 after tasks 3, 8, 15, 16, 17, 18; V2 after tasks 24, 25, 26, 27, 28.

- [x] Task 1: Extract brand assets and font
  - Acceptance: all 7 logo-pack folders under `src/assets/brand/`; zip deleted; black app icons (`icon-192.png`, `icon-512.png`), apple-touch-icon, favicon set in `public/`; Outfit variable woff2 + OFL.txt in `src/assets/fonts/` (valid woff2, or fallback flagged).
  - Verify: file listing + size/header check; zip absent from project root.
  - Files: `src/assets/brand/**`, `src/assets/fonts/**`, `public/**`, `BrainFrizz-logo-pack.zip` (removed)

- [x] Task 2: Scaffold pnpm + React 19 + Vite 7 + TS strict + Vitest 3
  - Acceptance: `pnpm install` succeeds; scripts `dev`, `build`, `preview`, `test`, `i18n:check`, `check` defined; strict tsconfig; `vite.config.ts` has react plugin, `base: './'`, `__APP_VERSION__` define, node test env; placeholder app builds; `.gitignore` excludes `node_modules`, `dist`.
  - Verify: `pnpm install && pnpm build`.
  - Files: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/vite-env.d.ts`, `src/main.tsx`

- [x] Task 3: Git repo bootstrap and first push
  - Acceptance: `git init -b main`; `gh auth status` ok and `BrainFrizz` name free; visibility (public/private) asked via tappable question; GitHub repo `BrainFrizz` created, `origin` set; spec, tasks, assets and scaffold committed and pushed. If `gh` is blocked or the name is taken, commit locally and stop + report.
  - Verify: `git status` clean, `git log --oneline`, `gh repo view BrainFrizz`.
  - Files: git metadata (no source changes)

- [x] Task 4: Design tokens and base CSS
  - Acceptance: light `#FAFAFC` / dark `#121218` palettes; boosted high-contrast variant keeping violet; violet accent scale; `@font-face` Outfit variable 400–800; focus-visible ring; skip link; `screen-fade` animation (~150 ms) with reduced-motion kill switch keyed on `[data-reduced-motion="true"]` + media query; sr-only utility; tap-target defaults.
  - Verify: `pnpm build` passes; attribute-driven theme switch spot-checked in CP2.
  - Files: `src/styles/tokens.css`, `src/styles/base.css`

- [x] Task 5: i18n core (TDD)
  - Acceptance: `en.ts` source of truth (`as const`), `id.ts` typed `Record<Key, string>`, `t(lang, key, params)` with `{name}` interpolation; `tests/i18n.test.ts` checks parity, no empty values, interpolation; `pnpm i18n:check` runs the parity test via Vitest; removing a key from `id.ts` fails typecheck.
  - Verify: `pnpm i18n:check`, `pnpm test tests/i18n.test.ts`, `tsc --noEmit`.
  - Files: `src/i18n/en.ts`, `src/i18n/id.ts`, `src/i18n/index.ts`, `tests/i18n.test.ts`, `package.json`

- [x] Task 6: Settings store (TDD)
  - Acceptance: pure store with injected storage + env covering: language detection order (`['id-ID','en']`→id, `['en-GB','id']`→en, fallback en), first-visit defaults, round-trip persistence, invalid per-field values → default, corrupt JSON → defaults, throwing storage → in-memory fallback, quota on write → keeps working, `effectiveReducedMotion = stored || OS`, reset restores derived defaults.
  - Verify: `pnpm test tests/settings.test.ts`.
  - Files: `src/shell/settings/store.ts`, `tests/settings.test.ts`

- [x] Task 7: Hash router (TDD)
  - Acceptance: `parseHash` maps `''`/`#`/`#/` → home, `#/game/:id` (kebab id) → game, `#/settings`, `#/about`; unknown paths, malformed hashes, bad ids → home.
  - Verify: `pnpm test tests/router.test.ts`.
  - Files: `src/shell/router.ts`, `tests/router.test.ts`

- [x] Task 8: Registry core (TDD)
  - Acceptance: `GameEntry` interface with `descriptionKey`; category union; `validateRegistry(entries, en, id)` flags duplicate ids, non-kebab ids, bad categories, missing/empty title/description keys.
  - Verify: `pnpm test tests/registry.test.ts`; then CP1: `pnpm check` green → commit + push.
  - Files: `src/shell/registry.ts`, `tests/registry.test.ts`

- [x] Task 9: Demo game ("Ayo Demo!") and real registry
  - Acceptance: `src/games/demo/Game.tsx` renders placeholder content only (no h1/chrome); `src/games/registry.ts` holds `[demo]` entry (id `demo`, category `logic`, title "Ayo Demo!" in EN+ID, localized description); registry test checks real entries: folder-name match, keys in both dicts, `load()` resolves a default-export component.
  - Verify: `pnpm test tests/registry.test.ts`, `tsc --noEmit`.
  - Files: `src/games/demo/Game.tsx`, `src/games/demo/demo.css`, `src/games/registry.ts`, `src/i18n/en.ts`, `src/i18n/id.ts`, `tests/registry.test.ts`

- [x] Task 10: Settings React layer and public API
  - Acceptance: singleton store from browser env (`localStorage`, `navigator.languages`, `matchMedia`); `SettingsProvider` applies `lang`, `data-theme`, `data-contrast`, `data-reduced-motion` to `<html>` and reacts to OS changes; `useSettings()` → `{ settings, effective, update, reset }`; Web Audio blip on sound OFF→ON; `useTranslation()`; `src/shell/public.ts` exports `getSettings`, `subscribeSettings`, `useSettings`, `useTranslation`; `main.tsx` mounts provider + styles.
  - Verify: `pnpm check` (tsc + existing tests) passes.
  - Files: `src/shell/settings/instance.ts`, `src/shell/settings/SettingsProvider.tsx`, `src/shell/settings/blip.ts`, `src/shell/useTranslation.ts`, `src/shell/public.ts`, `src/main.tsx`

- [x] Task 11: Home screen
  - Acceptance: h1 "BrainFrizz" + one-line localized tagline; chips All + 5 categories always shown, single-select, labelled group, selection not by color alone; cards = monogram tile + title + category label + description, whole card links to `#/game/:id`, registry order; empty category shows localized message; filter state resets on unmount; responsive at 360 px.
  - Verify: `tsc --noEmit`; browser check in CP2.
  - Files: `src/shell/HomeScreen.tsx`, `src/shell/CategoryChips.tsx`, `src/shell/GameCard.tsx`, `src/shell/home.css`, `src/i18n/en.ts`, `src/i18n/id.ts`

- [x] Task 12: Game screen
  - Acceptance: Back link + shell-owned h1 (localized game title); loading state = spinner + localized "Loading…" in `role="status"`; failure = localized error panel with manual Retry (re-runs `load`) + Back link; loaded component rendered in place; retry success shows game without route change; lazy `entry.load()` with cancellation on unmount.
  - Verify: `tsc --noEmit`; browser check in CP2 (incl. simulated chunk failure).
  - Files: `src/shell/GameScreen.tsx`, `src/shell/game-screen.css`, `src/ui/Spinner.tsx`, `src/i18n/en.ts`, `src/i18n/id.ts`

- [x] Task 13: Settings screen
  - Acceptance: Language radios (native labels "English", "Bahasa Indonesia"), Theme radios (system/light/dark), toggles for high contrast / reduced motion / sound; OS-reduced-motion shows toggle checked+disabled with helper line; toggling sound ON plays blip; Reset to defaults button opens confirm `<dialog>` (cancel does nothing, confirm clears key + restores derived defaults); native controls with visible labels.
  - Verify: `tsc --noEmit`; browser check in CP2.
  - Files: `src/shell/SettingsScreen.tsx`, `src/shell/settings.css`, `src/ui/ConfirmDialog.tsx`, `src/i18n/en.ts`, `src/i18n/id.ts`

- [x] Task 14: About screen
  - Acceptance: localized description, local-first/privacy line, version from `__APP_VERSION__`, credits for logo and Outfit font; one h1.
  - Verify: `tsc --noEmit`; version matches `package.json` in CP2.
  - Files: `src/shell/AboutScreen.tsx`, `src/shell/about.css`, `src/i18n/en.ts`, `src/i18n/id.ts`

- [x] Task 15: App frame, Header and routing effects
  - Acceptance: skip link, Header (theme-aware horizontal lockup linking Home, Settings + About links with `aria-current`), `main` with keyed fade wrapper; route switch renders Home/Game/Settings/About; unknown route or unknown game id replaces hash with `#/`; on route change scroll top + focus h1 + localized `document.title`; game route keeps header + Back link.
  - Verify: `pnpm check` + CP2 browser pass (all routes, focus/title, keyboard, 360 px, settings persistence, theme/contrast/reduced-motion/lang attributes, reset dialog, blip); then commit + push.
  - Files: `src/shell/App.tsx`, `src/shell/Header.tsx`, `src/shell/shell.css`, `src/i18n/en.ts`, `src/i18n/id.ts`, `src/main.tsx`

- [x] Task 16: PWA — manifest, favicons, service worker
  - Acceptance: `public/manifest.webmanifest` (BrainFrizz, standalone, relative start/scope, black 192/512 icons, `#7660E4`/`#FAFAFC`, English description); favicon/apple-touch links in `index.html`; Vite plugin emits `dist/sw.js` with precache list = index.html + shell chunks/css/assets + public icons/manifest (no demo chunk); SW cache-first shell + runtime-cached games + offline navigation fallback, old caches cleaned, no `skipWaiting`; registration prod-only; `theme-color` meta present.
  - Verify: CP3 — `pnpm build`, inspect `dist/sw.js`, `pnpm preview`: SW active, offline reload works, demo cached after open, unopened game offline shows retry; then commit + push.
  - Files: `public/manifest.webmanifest`, `index.html`, `scripts/vite-plugin-sw.ts`, `scripts/sw-template.js`, `vite.config.ts`, `src/main.tsx`

- [x] Task 17: QA pass against spec
  - Acceptance: `pnpm check` green; initial JS gz (entry + static imports, excl. game chunks) ≤ 100 kB from build output; keyboard-only pass; 360 px no horizontal scroll; AA contrast spot-check for light/dark/high-contrast token pairs; offline flows; reduced-motion fade disabled; no hard-coded UI strings; defects fixed.
  - Verify: CP2 + CP3 checklists run end-to-end; report results; commit + push any fixes.
  - Files: any defect fixes in touched files

- [x] Task 18: Final wrap-up
  - Acceptance: `pnpm check` green; `git status` clean; local `main` equals `origin/main`; report repo URL and checkpoint results.
  - Verify: `git status`, `git log origin/main..HEAD` empty, `gh repo view BrainFrizz --json url`.
  - Files: none expected

## V2 — game-kit + tic-tac-toe

- [x] Task 19: game-kit — seeded PRNG and daily seed (TDD)
  - Acceptance: `src/kit/rng.ts` (`createRng(seed: number | string)`, mulberry32, FNV-1a string seeds, `next()` in [0,1), `int`/`pick` with RangeError checks); `src/kit/daily.ts` (`dayKey` local `YYYY-MM-DD`, `dailySeed`, `dailyRng`); `tests/game-kit.test.ts` covers determinism, sequence variety, ranges and same-day/next-day seeds.
  - Verify: `pnpm test tests/game-kit.test.ts`.
  - Files: `src/kit/rng.ts`, `src/kit/daily.ts`, `tests/game-kit.test.ts`

- [x] Task 20: game-kit — undo/redo history and elapsed timer (TDD)
  - Acceptance: `src/kit/history.ts` (`createHistory`, `createHistoryFrom`, `push` clears redo, `undo`/`redo` return null at bounds, `snapshot()` copies entries, range errors on empty/out-of-range restore); `src/kit/timer.ts` (`createTimer` with injected `now`, `start`/`pause`/`reset`/`elapsedMs`/`isRunning`, restore via `elapsedMs`/`running`, negative elapsed throws); tests added.
  - Verify: `pnpm test tests/game-kit.test.ts`.
  - Files: `src/kit/history.ts`, `src/kit/timer.ts`, `tests/game-kit.test.ts`

- [x] Task 21: game-kit — versioned storage, stats, timer display hook
  - Acceptance: `src/kit/storage.ts` (`StorageLike`, `browserStorage()` as the only localStorage access in guarded try/catch, `createStoredValue` with JSON round-trip, parse rejection, corrupt/missing/throwing → null, save/clear swallow errors, `storage: null` no-ops); `src/kit/stats.ts` (`Outcome`, `OutcomeRecord`, `emptyOutcomeRecord`, immutable `recordOutcome`, `parseOutcomeRecord`); `src/ui/useElapsedMs.ts` hook; tests for storage + stats; timer hook typechecks.
  - Verify: `pnpm test tests/game-kit.test.ts && tsc --noEmit`.
  - Files: `src/kit/storage.ts`, `src/kit/stats.ts`, `src/ui/useElapsedMs.ts`, `tests/game-kit.test.ts`

- [x] Task 22: tic-tac-toe rules and computer player engine (TDD)
  - Acceptance: `src/games/tic-tac-toe/engine/tic-tac-toe.ts` pure TS: immutable `applyMove` (RangeError on illegal), `winnerOf` (all 8 lines), `isFull`, `legalMoves`, `chooseComputerMove` (easy uniform random, medium win/block/random, hard minimax perfect with rng tie-break, throws on full board); `tests/tic-tac-toe-engine.test.ts`: lines, draws, seeded determinism, easy/medium behavior, exhaustive “hard as O never loses”, hard takes wins/blocks, hard-vs-hard draw.
  - Verify: `pnpm test tests/tic-tac-toe-engine.test.ts`.
  - Files: `src/games/tic-tac-toe/engine/tic-tac-toe.ts`, `tests/tic-tac-toe-engine.test.ts`

- [x] Task 23: tic-tac-toe state, save and stats module (TDD)
  - Acceptance: `src/games/tic-tac-toe/state.ts` pure: `newGame(mode, difficulty, seed)`, `applyPlayerMove` (player move + immediate computer reply as one round, returns outcome on finish), `undo`, `redo`, `setMode`, `setDifficulty`; round-level history in computer mode, per-move in two-player; redo cleared on move; undo after finish reopens; `statsRecorded` records exactly once; new game resets history/elapsed/guard and keeps mode/difficulty; `parseSavedGame`/`serializeSave`/`parseStats`/`serializeStats` with strict validation; tests per spec.
  - Verify: `pnpm test tests/tic-tac-toe-state.test.ts`.
  - Files: `src/games/tic-tac-toe/state.ts`, `tests/tic-tac-toe-state.test.ts`

- [x] Task 24: Registry entry, EN/ID copy, remove demo
  - Acceptance: `src/games/registry.ts` holds the `tic-tac-toe` entry (category `classic`, lazy `import("./tic-tac-toe/Game")`); `src/games/demo/` deleted; `game.demo.*` keys removed from both dictionaries; all `game.tic-tac-toe.*` keys added in EN + ID (title “Ayo Tic-Tac-Toe!” in both); registry test demo assertion replaced with tic-tac-toe; CP-V2-1: `pnpm check` green → commit + push.
  - Verify: `pnpm check`, `pnpm test tests/registry.test.ts tests/i18n.test.ts`.
  - Files: `src/games/registry.ts`, `src/games/demo/**` (removed), `src/i18n/en.ts`, `src/i18n/id.ts`, `tests/registry.test.ts`

- [x] Task 25: Tic-tac-toe screen (Game.tsx + CSS)
  - Acceptance: `Game.tsx` wires engine/state/kit: initial state from save synchronously in `useState` initializer; handlers compute pure transitions, record stats once, save/clear save; save effect while playing; `pagehide` flush; timer start/pause on visibility and finished state; segmented mode/difficulty controls (`aria-pressed`), `role="status"` line, labelled 3×3 button grid with localized cell aria-labels and `aria-disabled` (focus never drops), winning highlight, timer + stats + reset-stats `ConfirmDialog`, Undo/Redo/New game disabled states; tokens-only CSS; fits 360 px; no animations; entry JS gzip ≤ 100 kB; commit + push.
  - Verify: `pnpm check && pnpm build` (read gzip from build output); browser checks in task 26.
  - Files: `src/games/tic-tac-toe/Game.tsx`, `src/games/tic-tac-toe/tic-tac-toe.css`

- [x] Task 26: Browser verification (dev + preview) — CP-V2-2 / CP-V2-3
  - Acceptance: dev: play both modes + three difficulties keyboard-only; status announcements; undo/redo; timer; stats record + reset dialog; reload resumes board/history/timer/mode/difficulty; finish clears save and records stats once; undo after win reopens; 360 px no horizontal scroll; AA contrast in light/dark/high-contrast; zero console errors. Preview/build: `dist/sw.js` excludes the tic-tac-toe chunk; runtime cache gains it after open; offline play + reload resume; entry JS gzip ≤ 100 kB. Defects fixed, commit + push.
  - Verify: browser-use checks + build/preview inspection; report results.
  - Files: any fixes in game/kit files

- [x] Task 27: QA pass against both specs
  - Acceptance: every Success criterion in `SPEC-game-kit.md` and `SPEC-tic-tac-toe.md` checked; grep confirms no React/DOM in `src/kit/` logic (outside `browserStorage`) and none in `engine/`/`state.ts`; no hard-coded UI strings; defects fixed with tests; `pnpm check` green; commit + push.
  - Verify: QA checklist run; results reported.
  - Files: any defect fixes and tests

- [x] Task 28: Final wrap-up
  - Acceptance: specs folded (`Status: implemented` on both V2 specs; shell spec deferred list updated; capability map notes shipped modules); `pnpm check` green; `git status` clean; local `main` equals `origin/main`; Vercel production deployment for the latest push is Ready and the live URL serves the game.
  - Verify: `git status`, `git log origin/main..HEAD` empty, `curl`/`vercel ls`, live browser check; report repo URL, live URL and CP-V2 results.
  - Files: `spec/SPEC-game-kit.md`, `spec/SPEC-tic-tac-toe.md`, `spec/SPEC-platform-shell.md`, `spec/capability-map.md`, `tasks/todo.md`

## V3 — quiet editorial redesign

- [x] Task 29: Editorial tokens and base styles
  - Acceptance: `src/styles/tokens.css` carries the paper/ink monochrome palettes (light/dark + both high-contrast variants), `--font-display` serif stack, `--text-2xs`, 2/4/8 px radii, no shadow tokens; `src/styles/base.css` sets serif `h1/h2` + `.screen-title`, `.kicker` micro-label utility, ink-outline secondary buttons, violet primary, underlined ghost button, global `.btn:disabled`, border-based skip-link; `index.html` theme-color `#FAF9F6`.
  - Verify: `pnpm check`; grep shows no `--shadow-card`, `--radius-pill` references left.
  - Files: `src/styles/tokens.css`, `src/styles/base.css`, `index.html`

- [x] Task 30: Light default theme and header theme toggle — CP-V3-1
  - Acceptance: `defaultSettings` returns `theme: "light"`; `tests/settings.test.ts` updated (default light, system-theme resolution, reset, no-op, env notifications); Header renders a square hairline toggle button with sun/moon icon and localized `aria-label` (`shell.theme.toDark`/`shell.theme.toLight`) writing the explicit opposite theme; header restyled (paper bar, hairline rule, tracked-caps nav, ink+underline current page, smaller logo).
  - Verify: `pnpm check` green → commit + push.
  - Files: `src/shell/settings/store.ts`, `tests/settings.test.ts`, `src/shell/Header.tsx`, `src/shell/shell.css`, `src/i18n/en.ts`, `src/i18n/id.ts`

- [x] Task 31: Deadpan copy deck EN/ID and upcoming ghost list
  - Acceptance: all copy-deck strings from `spec/SPEC-ui-redesign.md` in `en.ts` + `id.ts` (incl. new keys `shell.home.kicker`, `shell.comingSoon`, `shell.play`, `shell.theme.toDark`, `shell.theme.toLight`, `game.soon.*`); `src/games/upcoming.ts` lists nonogram/logic, klondike/cards, crossword/word, jigsaw/picture with typed `TranslationKey`s; new `tests/upcoming.test.ts` (unique kebab ids, no registry collision, valid categories, every category covered by live or upcoming, copy present in both dictionaries).
  - Verify: `pnpm test tests/i18n.test.ts tests/upcoming.test.ts tests/registry.test.ts`.
  - Files: `src/i18n/en.ts`, `src/i18n/id.ts`, `src/games/upcoming.ts`, `tests/upcoming.test.ts`

- [x] Task 32: Home screen redesign — CP-V3-2
  - Acceptance: masthead (kicker, serif h1, tagline, hairline rule); `CategoryTabs` rectangular ink-outline tabs with ink-fill pressed state (replaces pill chips); `GameCard` tile (emblem well with mini tic-tac-toe board for tic-tac-toe, ink-outline category sticker, serif title, description, always-visible localized "Play →" afforded in violet on hover/focus); `GhostCard` (dashed border, muted, "Soon" sticker, not a link/button, not focusable); filter shows live + upcoming per category; responsive 360 px.
  - Verify: `pnpm check` green → commit + push.
  - Files: `src/shell/HomeScreen.tsx`, `src/shell/CategoryTabs.tsx` (replaces `CategoryChips.tsx`), `src/shell/GameCard.tsx`, `src/shell/home.css`

- [x] Task 33: Game shell, dialog, settings and about restyle
  - Acceptance: back link tracked caps ink; error panel ink border, serif title, violet retry; spinner ink/violet; confirm dialog paper + ink hairline, serif title, no shadow, dark backdrop; settings groups as hairline-ruled sections with serif legends; about lead serif, version kicker, credits as ruled list (no cards).
  - Verify: `pnpm check`.
  - Files: `src/shell/game-screen.css`, `src/shell/settings.css`, `src/shell/about.css`

- [x] Task 34: Tic-tac-toe editorial restyle — CP-V3-3
  - Acceptance: crossword hairline board (internal ink rules only, no outer box, serif X/O glyphs, hover wash + dot hint on empty cells, `aria-disabled` kept, winning cells accent-soft + 2 px accent ring + accent marks); rectangular ink-outline segmented controls (pressed = ink fill); serif status line with accent modifier when finished; tracked-caps info line; ghost reset-stats button; violet "New round" primary; Undo/Redo outline buttons with global disabled style; `pnpm build` entry gzip ≤ 100 kB.
  - Verify: `pnpm check && pnpm build`; commit + push.
  - Files: `src/games/tic-tac-toe/Game.tsx`, `src/games/tic-tac-toe/tic-tac-toe.css`

- [x] Task 35: Browser verification (dev + preview)
  - Acceptance: light default on first visit; header toggle switches light↔dark and persists; settings theme radios agree; home tiles/tabs/ghost tiles (ghosts not focusable, never navigate); tic-tac-toe full flow, win highlight, hover hint, keyboard; settings/about/dialog views; AA contrast measured in light, dark, light-high, dark-high; 360 px no horizontal scroll; zero console errors; preview: SW precache excludes game chunk, offline smoke; defects fixed.
  - Verify: browser-use checks + build/preview inspection; report results.
  - Files: any fixes.

- [x] Task 36: Fold specs and wrap up — CP-V3-4
  - Acceptance: `SPEC-ui-redesign.md` `Status: implemented`; `SPEC-platform-shell.md` tokens/typography/cards/theme-default/header sections updated; `SPEC-tic-tac-toe.md` board/status/copy sections updated; capability map unaffected; tasks ticked; `pnpm check` green; `git status` clean; local `main` equals `origin/main`; Vercel production deployment Ready and live URL shows the redesign.
  - Verify: `git status`, `git log origin/main..HEAD`, `gh api …/status`, live browser check; report repo URL, live URL, checkpoint results.
  - Files: `spec/SPEC-ui-redesign.md`, `spec/SPEC-platform-shell.md`, `spec/SPEC-tic-tac-toe.md`, `tasks/todo.md`

## V4 — nonogram ("Ayo Lukis!")

Spec: `spec/SPEC-nonogram.md`. Plan: `tasks/plan.md` § V4. Checkpoints
CP-V4-1…4; `pnpm check` green before every commit; commit + push as major
changes land.

- [ ] Task 37: Nonogram engine core (clues, line solver, uniqueness, hint, progress)
  - Acceptance: `src/games/nonogram/engine/nonogram.ts` exports types (`Size`, `CellMark`, `Grid`, `Knowledge`, `Clue`, `Picture`, `Puzzle`, `HintResult`) and pure functions `cluesFor` (rows/columns; empty line clue `[0]`), `deduceLine` (line DP, forced cells, `null` on contradiction), `solveLineByLine`, `countSolutions(clues, size, limit = 2)`, `puzzleFromPicture`, `pickPicture(size, rng, avoidId?)`, `dailyPicture(date)` (10×10 via kit `dailyRng`), `hintFor` (reveal forced filled/marked on an unknown cell with line+clue reason; contradiction; none; never reads the solution), `checkProgress` (wrong filled count, ignores marks), `isSolved` (filled set equals solution), `isLineSatisfied`; no React/DOM imports.
  - Verify: `pnpm test tests/nonogram-engine.test.ts` (line deduction cases, propagation needing row/column alternation, guessing puzzle → `null`, unique vs multiple solutions, `pickPicture` determinism + `avoidId`, `dailyPicture` determinism/day boundary, hint cases incl. wrong-but-consistent grid and contradiction, checkProgress, isSolved, isLineSatisfied).
  - Files: `src/games/nonogram/engine/nonogram.ts`, `tests/nonogram-engine.test.ts`

- [ ] Task 38: Named picture catalogue and picture names (EN + ID)
  - Acceptance: `src/games/nonogram/engine/pictures.ts` exports `PICTURES`, `picturesForSize(size)`, `pictureById(size, id)`; ≥ 12 pictures at 5×5, ≥ 10 at 10×10, ≥ 6 at 15×15; kebab unique ids; ASCII bitmaps matching the declared size; every picture non-empty, not full, unique solution, line-solvable; names under `game.nonogram.picture.<id>` in both dictionaries, non-empty and distinct per size; catalogue tests in `tests/nonogram-engine.test.ts`.
  - Verify: `pnpm test tests/nonogram-engine.test.ts tests/i18n.test.ts`.
  - Files: `src/games/nonogram/engine/pictures.ts`, `tests/nonogram-engine.test.ts`, `src/i18n/en.ts`, `src/i18n/id.ts`

- [ ] Task 39: Nonogram state module — CP-V4-1
  - Acceptance: pure `src/games/nonogram/state.ts`: `SAVE_KEY`, `STATS_KEY`, `newGame(mode, size, pictureId, dayKey)`, `applyCell(state, index, tool)` (fill/mark toggle/overwrite semantics), `applyHint(state)` (undoable reveal entry), `undo`, `redo`, `setMode`, `setSize`, `newPuzzle` (avoids same picture), `isSolvedState`, `recordSolve(stats, size, elapsedMs, dailyDayKey | null)` (daily also updates `medium` and sets `daily.lastSolvedDay/lastMs`), `emptyStats`, `parseStats`, `serializeStats`, `parseSavedGame`, `serializeSave`, `restoreSave(save, todayKey)` (daily save with stale day key → `null`); transitions return the solved outcome once.
  - Verify: `pnpm test tests/nonogram-state.test.ts`; then `pnpm check` green → commit + push (CP-V4-1).
  - Files: `src/games/nonogram/state.ts`, `tests/nonogram-state.test.ts`

- [ ] Task 40: Nonogram copy deck EN + ID
  - Acceptance: every `game.nonogram.*` key from the spec copy deck in `en.ts` + `id.ts` (title "Ayo Lukis!" both; picture keys already added in task 38); `game.soon.nonogram.title` and `game.soon.nonogram.description` removed from both; i18n parity and interpolation green.
  - Verify: `pnpm test tests/i18n.test.ts tests/upcoming.test.ts` (upcoming test updated in task 41; i18n alone first).
  - Files: `src/i18n/en.ts`, `src/i18n/id.ts`

- [ ] Task 41: Nonogram screen, registry promotion and ghost removal — CP-V4-2
  - Acceptance: `src/games/nonogram/Game.tsx` (default export, React state + `browserStorage()` stores + timer + visibility + `useTranslation()` wiring): mode (Casual/Daily) + size (casual only) + tool (Fill/Cross out) segmented controls; serif status line (`role="status"`, accent when solved) with playing/solved/daily-solved copy; board grid with clue headers (row right-aligned, column bottom-aligned, satisfied clues dim), roving-tabindex cells (arrows/Home/End, Enter/Space), right-click = Cross out without switching tool, ink fill / × mark / hover glyph, locked solved board with accent fill and `aria-disabled`; feedback line (`role="status"`) for hint reasons and check results; info row (timer, size record, Reset stats ghost button); actions Undo/Redo/Hint/Check progress (disabled states) + violet "New puzzle" (casual only); daily-solved view derived from records + today's picture; save on change + `pagehide` flush, clear on solve, stats recorded once; `ConfirmDialog` reset; tokens-only CSS fitting 360 px for 15×15; `nonogram.css`. `src/games/registry.ts` adds nonogram (logic, after tic-tac-toe, lazy import); `src/games/upcoming.ts` drops nonogram; `tests/registry.test.ts` ids `["tic-tac-toe", "nonogram"]` + nonogram logic / "Ayo Lukis!" both; `tests/upcoming.test.ts` 3 ghosts (klondike, crossword, jigsaw).
  - Verify: `pnpm check && pnpm build`; entry gzip ≤ 100 kB; commit + push.
  - Files: `src/games/nonogram/Game.tsx`, `src/games/nonogram/nonogram.css`, `src/games/registry.ts`, `src/games/upcoming.ts`, `tests/registry.test.ts`, `tests/upcoming.test.ts`

- [ ] Task 42: Live nonogram tile emblem on Home
  - Acceptance: live nonogram tile renders the existing nonogram line-art emblem drawn in ink (not muted/monogram); ghost tiles keep muted emblems for klondike/crossword/jigsaw; home CSS additions only.
  - Verify: `pnpm check && pnpm build`; commit + push.
  - Files: `src/shell/GameCard.tsx`, `src/shell/home.css`

- [ ] Task 43: Browser verification (dev + preview) — CP-V4-3
  - Acceptance: dev: solve a 5×5, a 10×10 and a 15×15 casual puzzle; hint reveals shaded and crossed cells with correct reasons, contradiction feedback on wrong marks; check progress both outcomes; picture name revealed only on solve; solve clears save and records stats once; reload mid-game resumes cells, history, timer, mode, size; daily: solve → daily-solved view survives reload, switching to casual works, fake yesterday's `lastSolvedDay` restores today's daily; reset dialog; right-click marks without switching tool; keyboard-only play; 360 px 15×15 no horizontal scroll; AA contrast in light/dark/light-high/dark-high; zero console errors. Preview: SW precache excludes the nonogram chunk, runtime cache gains it after open, offline play + reload resume. Defects fixed with tests.
  - Verify: browser-use checks + build/preview inspection; commit + push fixes.
  - Files: defect fixes and tests

- [ ] Task 44: QA against spec, fold specs and wrap up — CP-V4-4
  - Acceptance: every Success criterion in `spec/SPEC-nonogram.md` checked; grep confirms no React/DOM in `engine/` or `state.ts`; no hard-coded UI strings; `spec/SPEC-nonogram.md` `Status: implemented`; `spec/capability-map.md` shipped list adds `nonogram`; `tasks/todo.md` ticked; `pnpm check` green; clean tree, `main` == `origin/main`, Vercel status check `success`, live URL shows the live "Ayo Lukis!" tile and game.
  - Verify: `git status`, `git log origin/main..HEAD`, `gh api …/commits/main/status`, live browser check; report repo URL, live URL and CP-V4 results.
  - Files: `spec/SPEC-nonogram.md`, `spec/capability-map.md`, `tasks/todo.md`
