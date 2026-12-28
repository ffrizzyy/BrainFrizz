# Spec Delta: Quiet Editorial Redesign

Status: implemented

## Objective
Replace the generic pill-and-box UI (Outfit everywhere, violet controls, boxed
cells, monogram cards) with a quiet editorial look: monochrome paper-and-ink
surfaces, serif headlines, hairline rules, exactly one hue (brand violet) used
sparingly, tile-card home, crossword-hairline board, and deadpan-witty copy in
EN + ID. Covers every screen: header, home, game shell, tic-tac-toe, settings,
about. All V1/V2 behavior, persistence, accessibility, PWA and budgets stay
unchanged.

Direction chosen by the user (2026-12-29): style *quiet editorial*; palette
*monochrome + one pop* with the pop = **brand violet**; headlines in a
**serif** system stack; tic-tac-toe board as a **crossword hairline grid**;
home shows **ghost tiles for announced games**; copy tone *deadpan witty*;
home tiles as a **tile-card grid** with category tabs.

## Current behavior
- `spec/SPEC-platform-shell.md` tokens: light `#FAFAFC` / dark `#121218`,
  Outfit only, pill category chips, cards = monogram tile + title + category +
  description, violet used broadly for controls.
- `spec/SPEC-tic-tac-toe.md`: boxed 3×3 cell buttons, pill segmented controls,
  boxed status line, copy like "Your turn — place an X."

## New behavior

### Tokens (`src/styles/tokens.css`)
Monochrome surfaces, one hue (violet) reserved for accent only.

| Token | Light | Dark |
|---|---|---|
| `--color-bg` | `#FAF9F6` paper | `#101013` ink |
| `--color-surface` | `#FFFFFF` | `#17171B` |
| `--color-surface-muted` | `#F1F0EA` wash | `#202027` |
| `--color-text` | `#141416` | `#F3F1EC` |
| `--color-text-muted` | `#57575F` | `#A7A5B3` |
| `--color-border` | `#E3E1D9` hairline | `#2B2B33` |
| `--color-border-strong` | `#141416` ink rule | `#F3F1EC` |
| `--color-accent` | `#7660E4` | `#7660E4` |
| `--color-accent-end` | `#5E49CC` | `#5E49CC` |
| `--color-accent-text` | `#4A38A8` | `#BBA9FF` |
| `--color-on-accent` | `#FFFFFF` | `#FFFFFF` |
| `--color-accent-soft` | `#EFEAFE` | `#2A2560` |
| `--color-accent-soft-text` | `#2E1F86` | `#EDE8FF` |
| `--color-focus` | `#4A38A8` | `#BBA9FF` |

- High-contrast variants: pure black/white surfaces, heavier ink rules,
  3px focus, no shadows (same philosophy as today).
- Shadows removed: depth comes from hairline rules and ink borders.
- Shape: `--radius-sm: 2px`, `--radius-md: 4px`, `--radius-lg: 8px`;
  no pills anywhere.
- Motion unchanged: 120 ms color/border transitions, reduce-motion rules
  untouched.
- Type scale adds `--text-2xs: 0.6875rem` for micro-labels and stickers.

### Theme default and toggle (approved addition)
- Default theme is **light** (was `system`): `defaultSettings` returns
  `theme: "light"`; `tests/settings.test.ts` updated for the new default.
- `system` stays selectable in Settings; light and dark remain explicit.
- Header gains a compact theme toggle: a square hairline key with a sun/moon
  icon and localized `aria-label` ("Switch to dark theme" / "Switch to light
  theme") that writes the explicit opposite of the effective theme.

### Typography
- `--font-display: Georgia, "Times New Roman", "Iowan Old Style", "Palatino Linotype", serif;`
  (system stack — no new asset, offline-safe).
- `--font-sans: "Outfit", …` stays for body, buttons, labels, numbers.
- Page h1 + tile titles: display serif 700, tight leading, slight negative
  tracking. Body: Outfit 400. Micro-labels/kickers/tags/overlines: Outfit 600,
  uppercase, `letter-spacing: 0.08em`, `--text-xs` or smaller. Timer/stats:
  Outfit with `font-variant-numeric: tabular-nums`.

### Header
- Sticky paper bar with 1px hairline bottom rule (ink when active page).
- Logo lockup slightly smaller (2.25rem tall).
- Nav links: tracked uppercase Outfit 600; current page = ink text + 2px ink
  underline + `aria-current="page"` (unchanged semantics). Hover = wash.

### Home
- Masthead: kicker (`shell.home.kicker`, tracked caps) above serif h1
  "BrainFrizz", tagline below in muted sans.
- Category tabs: rectangular tabs in one row (All, Logic, Cards, Word,
  Picture, Classic): inactive = transparent with a 1px ink outline + ink
  text, hover wash; active = **ink fill + paper text** (`aria-pressed`),
  so selection is never color-only. (Ink outline, not hairline, keeps the
  control boundary at ≥ 3:1 non-text contrast against the page.)
- Tile grid: `repeat(auto-fill, minmax(15rem, 1fr))`, 2px-radius tiles with
  1px hairline border on `--color-surface`, generous padding.
  - Tile content: emblem well (hairline inner frame, ~4:3) holding a small
    grayscale/serif emblem — for tic-tac-toe a mini hairline board with tiny
    X/O glyphs; category sticker (tracked caps, hairline border); serif
    title; muted sans description; an always-visible "Play →" line for live
    tiles (never hover-only).
  - Hover/focus on live tiles: border turns ink, "Play →" gets violet accent.
  - Whole tile is a link to `#/game/:id` (unchanged).
- Ghost tiles ("coming soon"): dashed hairline border, muted/grayscale
  emblem, "Soon" sticker, NOT a link/button, not focusable, never navigates.
  Data lives in a new static `src/games/upcoming.ts` (not in the registry):
  - nonogram → logic → "Ayo Lukis!"
  - klondike → cards → "Ayo Klondike!"
  - crossword → word → "Ayo TTS!"
  - jigsaw → picture → "Ayo Susun!"
  Order on home: live games (registry order) then ghosts (upcoming order),
  filtered by the active tab, so every category shows something. Classic
  shows only the live tic-tac-toe tile. The `shell.home.empty` line remains
  for the impossible no-matches case.

### Game shell
- Back link: tracked caps "← Back to the catalog".
- h1 serif. Loading (spinner + `role="status"`) and error panel inherit the
  new tokens; Retry is an ink primary button, Back link quiet.

### Tic-tac-toe
- Controls: tracked caps kickers (Opponent / Difficulty) over rectangular
  hairline segmented buttons; active = ink fill + paper text (`aria-pressed`);
  hover wash. Difficulty group hidden in two-player (unchanged).
- Status line: serif ~1.375rem, `role="status"`; playing = ink; win/draw =
  `--color-accent-text`.
- Board: crossword hairline grid — 3×3 transparent buttons with only internal
  1px hairline rules (no outer box), square cells via `aspect-ratio: 1`.
  Marks: serif 700, `clamp(2.5rem, 14vw, 4.25rem)`; X and O both ink.
  Empty-cell hover: wash background + faint ink "·" hint. Filled/finished
  cells keep `aria-disabled="true"` (never `disabled`, focus never drops).
  Winning cells: `--color-accent-soft` wash, marks in `--color-accent-text`,
  plus a 2px accent rule on the line's edge.
- Info line: tracked caps micro-label — "Time 0:42", "Record (Medium) — Wins
  0 · Losses 0 · Draws 0"; "Reset stats" is an underlined text button.
- Actions: "New round" = violet primary CTA; Undo/Redo = hairline outline
  buttons with muted hairline disabled state.
- ConfirmDialog (used here and in settings): paper surface, 1px hairline ink
  border, serif question, primary confirm + quiet cancel.

### Settings & About
- Same tokens and type scale: serif section headings, hairline dividers in
  place of card borders, native radios/toggles kept (restyled to ink/violet
  focus ring), quiet text-button reset.

### Copy deck (deadpan witty, EN + ID)
All strings live in `src/i18n/en.ts` / `id.ts`; nothing hard-coded.

| Key | EN | ID |
|---|---|---|
| `shell.tagline` | Puzzles. Games. No nonsense. | Teka-teki. Game. Tanpa basa-basi. |
| `shell.home.kicker` *(new)* | The catalog | Katalog |
| `shell.filter.label` | Browse by category | Telusuri kategori |
| `shell.home.empty` | Nothing here yet. Give it time. | Belum ada apa-apa di sini. Tunggu saja. |
| `shell.comingSoon` *(new)* | Soon | Segera |
| `shell.play` *(new)* | Play → | Main → |
| `shell.theme.toDark` *(new)* | Switch to dark theme | Ganti ke tema gelap |
| `shell.theme.toLight` *(new)* | Switch to light theme | Ganti ke tema terang |
| `shell.backToCatalog` | Back to the catalog | Kembali ke katalog |
| `shell.loadError.title` | That game didn't load. | Game itu gagal dimuat. |
| `shell.loadError.body` | Blame the connection, then try again. | Salahkan koneksinya, lalu coba lagi. |
| `shell.retry` | Try again | Coba lagi |
| `shell.settings.reducedMotionHint` | Your device asked for less motion, so it stays on. | Perangkatmu meminta gerakan dikurangi, jadi ini tetap menyala. |
| `shell.settings.soundHint` | Plays a tiny blip when you switch it on. Nothing more. | Membunyikan bip kecil saat dinyalakan. Tidak lebih. |
| `shell.settings.resetConfirmBody` | Language, theme, the lot. Back to defaults. | Bahasa, tema, semuanya. Kembali ke bawaan. |
| `shell.about.description` | BrainFrizz is a pile of puzzles and games that runs entirely in your browser. | BrainFrizz adalah tumpukan teka-teki dan game yang berjalan sepenuhnya di browser kamu. |
| `shell.about.privacy` | No accounts. No ads. No tracking. Your progress stays in this browser, where it belongs. | Tanpa akun. Tanpa iklan. Tanpa pelacakan. Progres kamu tetap di browser ini, tempat yang semestinya. |
| `game.soon.nonogram.title` *(new)* | Ayo Lukis! | Ayo Lukis! |
| `game.soon.nonogram.description` *(new)* | Nonogram — shade the squares, reveal the picture. | Nonogram — warnai kotaknya, singkap gambarnya. |
| `game.soon.klondike.title` *(new)* | Ayo Klondike! | Ayo Klondike! |
| `game.soon.klondike.description` *(new)* | The solitaire classic, draw 1 or draw 3. | Solitaire klasik, ambil 1 atau 3 kartu. |
| `game.soon.crossword.title` *(new)* | Ayo TTS! | Ayo TTS! |
| `game.soon.crossword.description` *(new)* | Crosswords, with clues written by an actual person. | Teka-teki silang, dengan petunjuk yang ditulis manusia sungguhan. |
| `game.soon.jigsaw.title` *(new)* | Ayo Susun! | Ayo Susun! |
| `game.soon.jigsaw.description` *(new)* | Cut a picture into pieces and snap it back together. | Potong gambar jadi kepingan, lalu susun lagi. |
| `game.tic-tac-toe.description` | Three in a row wins. Play the bot. Or a friend next to you. | Tiga sejajar menang. Lawan bot. Atau teman di sebelahmu. |
| `game.tic-tac-toe.status.yourTurn` | Your turn. X goes first — it always does. | Giliranmu. X jalan duluan — selalu begitu. |
| `game.tic-tac-toe.status.youWin` | You win with the {line}. That went well. | Kamu menang lewat {line}. Lumayan juga. |
| `game.tic-tac-toe.status.computerWins` | The computer wins with the {line}. It's fine. Totally fine. | Komputer menang lewat {line}. Tidak apa-apa. Sungguh, tidak apa-apa. |
| `game.tic-tac-toe.status.xWins` | Player X wins with the {line}. Well played. | Pemain X menang lewat {line}. Bagus. |
| `game.tic-tac-toe.status.oWins` | Player O wins with the {line}. Well played. | Pemain O menang lewat {line}. Bagus. |
| `game.tic-tac-toe.status.draw` | A draw. Nobody wins, nobody loses — very diplomatic. | Seri. Tidak ada yang menang, tidak ada yang kalah — sangat diplomatis. |
| `game.tic-tac-toe.stats.resetBody` | Every win, loss and draw — all difficulties — back to zero. | Semua menang, kalah, dan seri — semua tingkat — kembali ke nol. |
| `game.tic-tac-toe.actions.newGame` | New round | Ronde baru |

Unchanged keys keep their current text (nav, categories, theme names, line
names, cell labels, turn X/O, difficulty names, timer, credits, version).

## Testing
- Existing suites stay green (`pnpm check`: 155 tests, tsc strict, i18n
  parity/interpolation).
- New `tests/upcoming.test.ts`: unique kebab ids, known categories, ids do
  not collide with the live registry, title/description keys exist and are
  non-empty in both dictionaries.
- Browser verification: light + dark + both high-contrast combos at AA
  contrast for text, active tabs, disabled states, win highlight and focus
  ring; keyboard pass on tabs, tiles, board cells; 360 px no horizontal
  scroll; settings + about + dialog visuals; offline preview smoke.

## Success criteria
- Every screen (header, home, game shell, tic-tac-toe, settings, about)
  renders with the new tokens/typography; no pill chips, no outer-box board,
  no monogram card remains.
- Exactly one hue in the UI: violet appears only through the accent tokens
  and the logo mark; surfaces/borders/text are monochrome.
- Home lists the live tic-tac-toe tile plus four ghost tiles; each category
  tab shows at least one tile; ghost tiles are unreachable by keyboard and
  never navigate.
- Copy deck above is in `en.ts` and `id.ts` with parity; no hard-coded UI
  strings; `pnpm check` green; entry JS ≤ 100 kB gzip; zero console errors.
- Specs folded after ship: `SPEC-platform-shell.md` and
  `SPEC-tic-tac-toe.md` token/typography/copy sections updated; this delta
  marked `Status: implemented`.

## Boundaries (delta)
- Always: AA contrast in all four theme/contrast combinations; active and
  disabled states conveyed by more than color; `pnpm check` before commits;
  EN + ID copy for every new or changed string.
- Ask first: adding or removing a ghost tile; introducing a second accent
  hue; changing the board interaction model.
- Never: network/webfont dependencies (Georgia is a system stack);
  hover-only affordances for essential actions; making ghost tiles links.

## Out of scope (deferred)
- Motion choreography beyond the existing 120 ms color transitions.
- Making ghost games playable (that is their own module specs).
- Logo changes (lockup art stays; only sizing/placement in the header).

## Open questions
None blocking. Flagged decisions: Georgia system stack as display face;
ghost tiles live in static `src/games/upcoming.ts` rather than the registry;
Classic tab has no ghost tile.
