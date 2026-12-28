# Spec: platform-shell (BrainFrizz) — V1

Status: approved

## Objective
The frame every game plugs into. A player opens the site, finds a game, plays it,
and can install the site and use it offline. Adding a game later should not
require changing the shell's screens.

The platform name shown in the header, page titles and install manifest is
**BrainFrizz** (one word, no space). Game display names are listed in
`spec/capability-map.md`.

## Features and success criteria
| Feature | Done when |
|---|---|
| Catalog | Home lists every registered game, filtered by category (logic, cards, word, picture, classic) |
| Registry | A new game needs one folder, one registry entry (with descriptionKey) and its EN/ID copy |
| Routing | `#/`, `#/game/:id`, `#/settings`, `#/about`; unknown routes show Home; refresh keeps the route |
| Settings | Language, theme, high contrast, reduced motion and sound persist after reload; reset restores defaults |
| Loading | Each game's code loads only when opened, and a failed load shows a retry |
| Offline | After one visit, Home and previously opened games work offline |
| Accessibility | All shell screens work by keyboard and meet WCAG 2.2 AA |
| Size | Initial JavaScript is at most 100 kB gzipped |

The shell ships with one placeholder game (`demo`, title "Ayo Demo!") to prove
the registry works.

## Tech stack
React 19, TypeScript 5.9 strict, Vite 7, Vitest 3 (node environment only),
plain CSS with tokens, pnpm, Node 22.12+.

- Runtime dependencies: React and React DOM only.
- Dev dependencies: TypeScript, Vite, `@vitejs/plugin-react`, Vitest, type packages.
- No jsdom, no Testing Library, no router library (hand-rolled hash router),
  no i18n library, no linter or formatter in V1.
- Browser support: evergreen, last 2 major versions (Chrome, Edge, Firefox,
  Safari on macOS/iOS). ES2022 and modern CSS are assumed.

## Commands
    pnpm install
    pnpm dev          # http://localhost:5173 (service worker disabled)
    pnpm check        # tsc --noEmit + vitest run + i18n:check
    pnpm test         # vitest run
    pnpm i18n:check   # EN/ID dictionary key parity + no empty values
    pnpm build        # tsc --noEmit && vite build
    pnpm preview      # production build locally, service worker active

## Project structure
    spec/               capability map and module specs
    src/shell/          router, registry, Home, Settings, About, settings store, public.ts
    src/games/<id>/     Game.tsx (default export), styles.css; engine/ later (pure TS)
    src/kit/            shared game logic (module game-kit, later)
    src/ui/             shared components
    src/i18n/           en.ts, id.ts, t()
    src/styles/         tokens and base CSS
    src/assets/brand/   all seven folders from the logo pack
    src/assets/fonts/   self-hosted Outfit variable woff2
    public/             manifest, icons, favicon, service worker
    scripts/            i18n-check and other build-time scripts
    tests/              unit tests (Vitest, node)

The repo lives at the project root: this folder becomes a new git repository
(`git init`, branch `main`), the app is scaffolded at the root, specs stay in
`spec/`, and the logo pack is extracted into `src/assets/brand/` (all folders)
with the zip removed. A new GitHub repository named `BrainFrizz` is created as
soon as the scaffold passes `pnpm check` — only if `gh` is signed in and the
name is free (visibility is asked first); otherwise stop and report. After that,
major changes are committed and pushed as they land: a task may produce several
commits and pushes, each after `pnpm check` passes.

## Code style
Named exports, PascalCase components, camelCase functions, no hard-coded UI text.
Pure logic (route parsing, registry validation, settings store) lives in plain
modules without React or DOM imports, so Vitest can test it in node.

```ts
export interface GameEntry {
  id: string;              // kebab-case, used in the URL
  category: "logic" | "cards" | "word" | "picture" | "classic";
  titleKey: string;        // i18n key, shown on the card
  descriptionKey: string;  // i18n key, short description on the card
  load: () => Promise<{ default: React.ComponentType }>;
}
```

## Brand and design
- Quiet editorial look built on the BrainFrizz logo pack (V3 redesign,
  `spec/SPEC-ui-redesign.md`): monochrome paper/ink palettes — light page
  `#FAF9F6` paper / `#141416` ink, dark page `#101013` / `#F3F1EC` — with one
  pop of brand violet (`#7660E4` → `#5E49CC`; accent text `#4A38A8` light /
  `#BBA9FF` dark) reserved for primary CTAs, win highlight, focus ring and the
  tile hover cue. Hairline `--color-border` for structure, ink
  `--color-border-strong` for interactive control boundaries; radii 2/4/8 px;
  no shadows.
- Serif display stack (Georgia, Times New Roman, Iowan Old Style, Palatino
  Linotype, serif) for headings, tile titles, status lines and dialog titles;
  Outfit, self-hosted as one variable woff2 (weights 400–800, OFL licence,
  `font-display: swap`), for body and controls; system sans fallback. No
  external font requests.
- Logo variants per the pack README: `3-transparent-black` horizontal lockup on
  light backgrounds, `2-transparent-white` on dark, `4-violet` for accent
  contexts. Header uses the horizontal lockup SVG, scaling down on narrow
  screens so it fits beside the nav links.
- PWA app icons and favicons use the black variant everywhere
  (`5-app-icons/icon-black-192/512`, black favicon set, apple-touch-icon 180).
- All seven logo-pack folders are extracted into `src/assets/brand/`; the used
  icons and favicons are copied into `public/`; the zip is deleted.
- Theme tokens in `src/styles/`: light and dark paper/ink palettes, a boosted
  high-contrast variant of each, and tokens for spacing, type, radius, focus
  ring and motion durations.
- Ayo Sudoku is engineering reference only (hash routing, versioned storage,
  i18n parity) — not its visual look.

## Routing and navigation
- Hash routes: `#/` (Home), `#/game/:id`, `#/settings`, `#/about`.
- Unknown route or unknown game id renders Home and replaces the hash with `#/`.
- Refresh keeps the route (hash routing works on any static host).
- Route changes use a short fade (~150 ms), disabled when effective reduced
  motion is on. On route change: scroll to top, move focus to the new screen's
  main heading, and update `document.title` per screen in the selected language.
- Header: sticky paper bar with a bottom hairline. BrainFrizz horizontal lockup
  linking to Home (black lockup on light, white on dark), a square ink-outline
  theme toggle (sun/moon icon, localized aria-label) that writes the explicit
  opposite theme, plus tracked-caps Settings and About links (current page in
  ink with an underline). The header stays visible on every route, including
  game screens; the game area has a tracked-caps "Back to the catalog" link at
  the top. No footer. All other preference controls live on the Settings
  screen only.

## Catalog and Home
- Home masthead: tracked-caps kicker ("The catalog"), serif `h1` "BrainFrizz",
  muted tagline, closed by a hairline rule. The tagline appears on Home only.
- Category tabs: rectangular ink-outline tabs (All, Logic, Cards, Word, Picture,
  Classic) in one wrapping row, single-select, `aria-pressed` inside a labelled
  group. Inactive = transparent with a 1px ink outline + ink text, hover wash;
  active = ink fill + paper text. The filter resets to All when Home is left.
- Tile grid: `repeat(auto-fill, minmax(min(100%, 15rem), 1fr))` of tiles on
  `--color-surface` with a 1px hairline border and 2px radius. A live tile is
  one link to `#/game/:id` containing an emblem well (~4:3 hairline frame; a
  mini hairline tic-tac-toe board for tic-tac-toe, serif monogram fallback), an
  ink-outline tracked-caps category sticker, serif title, muted description and
  an always-visible tracked-caps "Play →" line that turns violet on hover/focus;
  the tile border turns ink on hover/focus.
- Ghost tiles for announced games live in the static list
  `src/games/upcoming.ts` (nonogram → logic, klondike → cards, crossword →
  word, jigsaw → picture) — not in the registry, not playable. Dashed hairline
  border, muted line-art emblem, "Soon" sticker; rendered as a non-interactive
  `<article>` (never a link/button, not focusable, never navigates).
- Home shows live games in registry order then ghost tiles in upcoming order,
  filtered by the active tab, so every category shows at least one tile; the
  Classic tab shows only the live tic-tac-toe tile. A localized "Nothing here
  yet" line covers the no-matches case.

## Registry
- Adding a game = one folder `src/games/<id>/` with a default-export
  `Game.tsx` (no required props) and its styles, one `GameEntry` in the registry,
  and its EN/ID copy (`game.<id>.*` keys in both dictionaries). No shell screen
  changes.
- Rules enforced by tests: unique kebab-case id equal to the folder name under
  `src/games/`, valid category, `titleKey` and `descriptionKey` present in both
  languages and non-empty.
- Placeholder game: id `demo`, category `logic`, title "Ayo Demo!" in both
  languages, with a localized placeholder description. Its lazy-loaded screen
  shows the title, a localized "placeholder game" line and a Back to catalog
  link. No game logic; replaced when the first real game lands.

## Loading and errors
- Each `load()` uses dynamic `import()`, so every game is a separate chunk loaded
  only when opened.
- While loading, show a localized "Loading…" message with a small spinner,
  announced via `role="status"`.
- On load failure, show a localized error panel with a Retry button (re-runs
  `load`) and a Back to catalog link. Retry is manual only — no automatic
  retry. A successful retry shows the game in place without leaving the route.

## Settings
- Controls: language (English / Bahasa Indonesia), theme (system/light/dark),
  high contrast (on/off), reduced motion (on/off), sound (on/off), plus a Reset
  to defaults button. All persist after reload.
- Language options are always labelled with their native names: "English" and
  "Bahasa Indonesia" (never translated into the current UI language).
- First-visit defaults (no stored value):
  - Language: scan `navigator.languages` in order; the first entry starting
    with `en` or `id` wins (e.g. `['id-ID','en']` → ID, `['en-GB','id']` → EN);
    English when neither appears.
  - Theme: light (system remains selectable, and the header toggle writes
    light/dark directly). High contrast: off. Sound: on.
  - Reduced motion: follows OS `prefers-reduced-motion: reduce`.
- An explicit user choice is stored and wins over the derived default.
- Effective reduced motion = stored setting on OR OS reduce. The app can turn
  reduction on when the OS does not ask, but never turns it off while the OS
  prefers reduced motion.
- Sound: the shell itself only plays a short synthesized confirmation blip
  (Web Audio, no asset file) when sound is switched on; games receive the
  boolean through the settings API.
- Reset to defaults: quiet underlined ghost button at the bottom of Settings;
  asks for confirmation first (paper dialog, ink border, serif question,
  ghost cancel + violet confirm). On confirm it clears the stored key and
  restores the first-visit defaults immediately.
- Storage: one versioned key `brainfrizz.settings.v1` holding a JSON object.
  Missing or invalid fields fall back to their defaults; corrupt JSON falls back
  to full defaults. If storage throws or is full, the app keeps working with
  in-memory settings — no crash, no error screen.
- Settings API for games: the shell exports `getSettings()`,
  `subscribeSettings(listener)` and the `useSettings()` React hook from its
  public boundary (`src/shell/public.ts`). Games and game-kit never touch the
  storage key directly.
- `<html lang>` reflects the selected language.

## i18n
- `src/i18n/en.ts` (source of truth) and `src/i18n/id.ts`, plain typed objects.
  The `Key` type is derived from `en.ts`, so a typo in `t("...")` fails typecheck.
- `t(key, params?)` supports `{name}` interpolation.
- `pnpm i18n:check` asserts EN and ID have exactly the same keys and no empty
  values; it runs as part of `pnpm check`.
- All copy for the shell and every game lives in these two dictionaries,
  namespaced (`shell.*`, `game.<id>.*`). Document titles, aria-labels and empty
  states count as UI text. "BrainFrizz" and the native language names are not
  translated.

## Offline and PWA
- `public/manifest.webmanifest`: name and short_name "BrainFrizz", display
  standalone, relative `start_url` and `scope` (`./`), black icons 192 and 512,
  theme color `#7660E4`, background color `#FAFAFC`, plain English description
  sentence (no tagline).
- Service worker: precaches the app shell (index.html, CSS, shell JS, icons,
  manifest, fonts) on install; runtime-caches each game's chunk and assets the
  first time it is opened. Navigation requests fall back to the cached shell.
  A new version installs in the background and takes over immediately
  (`skipWaiting` + `clients.claim`); the open page reloads once when that
  happens, so returning visitors get the new build on their first visit after
  a deploy (no update prompt).
- SW registration happens in production builds only (`pnpm preview` and the
  deployed site), never in `pnpm dev`.
- The precache list is generated at build time by a small custom Vite step —
  no new dependency. If planning finds a generator (e.g. vite-plugin-pwa) is a
  better fit, that is a new dependency and gets asked first.
- After one visit: Home, Settings, About and previously opened games work
  offline. Opening a never-loaded game offline shows the load-failure retry
  state.
- Hosting: Vercel, static build with relative paths so it stays host-neutral.
  Custom domain is deferred.

## Accessibility
- All shell screens work by keyboard alone, with visible focus indicators, a
  skip link to main content, header/nav/main landmarks and one `h1` per screen.
- Filter tabs form a labelled group; selected state is ink fill + paper text,
  never color alone.
- Settings use native form controls with visible labels.
- Text and UI components meet WCAG 2.2 AA contrast in light, dark and both
  high-contrast themes.
- High contrast mode: boosted tokens in the same palettes — near-black /
  near-white text, stronger borders, no subtle grays, thicker focus ring, brand
  violet kept in a contrast-checked shade.
- Touch targets are at least 24×24 CSS px (WCAG 2.5.8).
- Effective reduced motion disables shell transitions and animations; games read
  it through the settings API.
- Layout works at 360 px wide with no horizontal scrolling.

## Testing strategy
- Vitest, node environment, tests in `tests/`, covering pure modules only. UI and
  accessibility are verified by manual check in V1.
  - Router: hash → route for Home, game id, Settings, About; unknown paths,
    malformed hashes and unknown game ids → Home.
  - Registry: unique kebab-case ids matching folder names, valid categories,
    `titleKey` and `descriptionKey` present in both dictionaries, each `load()`
    resolves to a default-export component.
  - Upcoming ghost list: unique kebab-case ids, no collision with the live
    registry, known categories, every category covered by a live or upcoming
    tile, non-empty title/description copy in both dictionaries.
  - Settings store: first-visit defaults (language detection order cases, light
    theme, OS reduced motion), round-trip persistence, invalid per-field values
    → defaults, corrupt JSON → defaults, storage methods throwing → in-memory
    fallback, quota/full on write → keeps working, effective reduced-motion
    rule, reset restores derived defaults.
  - i18n parity via `pnpm i18n:check`, included in `pnpm check`.
- Manual check before release: keyboard only, 360 px wide, offline after
  `pnpm build` + `pnpm preview`, transition fade disabled under reduced motion,
  and size budget read from the build report (entry chunk plus statically
  imported shell code, excluding lazy game chunks, ≤ 100 kB gzipped).
- No linter/formatter: the quality gate is `tsc --noEmit` (strict) + Vitest +
  `i18n:check`.
- No coverage percentage; every bug fix gets a test.

## Boundaries
- Always: run `pnpm check` before commits; add UI text in both languages; use
  versioned storage keys (`brainfrizz.<scope>.v1`).
- Ask first: new dependencies (runtime or dev), changes to the `GameEntry`
  contract, changes to the settings storage key or schema, anything needing a
  server.
- Never: analytics, ads, accounts, third-party scripts or sending player data
  anywhere; importing React or DOM code into a game engine; hard-coded UI text.

## Out of Scope (Deferred)
- ~~Saves, undo/redo, timer and stats (module `game-kit`).~~ Shipped in V2
  (`spec/SPEC-game-kit.md`).
- ~~Real games; `demo` is replaced when the first real game lands.~~ Shipped
  in V2: `tic-tac-toe` ("Ayo Tic-Tac-Toe!", `spec/SPEC-tic-tac-toe.md`)
  replaced `demo`.
- Accounts, leaderboards, online multiplayer.
- PWA update prompt and in-app install button (SW takes over automatically and
  reloads the page once; browser install UI is enough for V1).
- Offline status banner.
- Custom domain (Vercel host agreed; relative paths keep it portable — decide
  before public release).
- Reusing Ayo Sudoku's visual look (new design chosen).
- Linter/formatter (quality gate is tsc strict + Vitest + i18n:check).
- Social/Open Graph share image and meta tags.

## Open questions
None — all decisions resolved during the spec review rounds.
