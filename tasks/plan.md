# Implementation Plan: platform-shell (BrainFrizz) — V1

Spec: `spec/SPEC-platform-shell.md` (approved)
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
