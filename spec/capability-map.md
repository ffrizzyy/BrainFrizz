# Capability Map: BrainFrizz, V1

Status: approved

## Objective
A web platform where people play logic puzzles, card games, crosswords,
jigsaws and tic-tac-toe in the browser,
built on the patterns already proven in Ayo Sudoku.

## Game names
Platform: BrainFrizz

| Module id | Display name |
|---|---|
| sudoku-port | Ayo Sudoku! |
| tic-tac-toe | Ayo Tic-Tac-Toe! |
| nonogram | Ayo Lukis! |
| calcudoku | Ayo Calcudoku! |
| kakuro | Ayo Kakuro! |
| slitherlink | Ayo Lingkar! |
| klondike | Ayo Klondike! |
| freecell | Ayo FreeCell! |
| spider | Ayo Spider! |
| jigsaw | Ayo Susun! |
| crossword | Ayo TTS! |

## Modules

| Module id | Responsibility | Depends on |
|---|---|---|
| platform-shell | Game catalog, routing, settings, EN/ID copy, PWA, theme | - |
| game-kit | Shared saves, undo/redo, timer, stats, daily seed, seeded PRNG | platform-shell |
| tic-tac-toe | Vs computer (3 levels) and two players on one device | game-kit |
| nonogram | Generator, uniqueness solver, board, hints | game-kit |
| calcudoku | KenKen-style puzzle under a generic name | game-kit |
| kakuro | Generator, uniqueness solver, board, hints | game-kit |
| slitherlink | Generator, uniqueness solver, edge-based board, hints | game-kit |
| card-kit | Deck, seeded shuffle, drag and tap moves, undo | game-kit |
| klondike | Draw 1 and draw 3 | card-kit |
| freecell | Numbered deals | card-kit |
| spider | 1, 2 and 4 suits | card-kit |
| jigsaw | Cut an image into pieces, drag and snap | game-kit |
| crossword | Player and puzzle file format, EN and ID puzzles | game-kit |
| sudoku-port | Move the existing Ayo Sudoku into the platform | game-kit |

Build order: platform-shell → game-kit → tic-tac-toe → nonogram → calcudoku →
kakuro → slitherlink → card-kit → klondike → freecell → spider → jigsaw →
crossword → sudoku-port

Tic-tac-toe goes first because it is small and tests the shared parts early.

Shipped: `platform-shell` (V1), `game-kit` and `tic-tac-toe` (V2), `nonogram`
(V4). All other modules are planned.

## Assumptions
1. New repository; Ayo Sudoku stays live and unchanged until `sudoku-port`.
2. Same stack: React 19, TypeScript (strict), Vite 7, plain CSS, Vitest, pnpm.
3. Static and local-first: no accounts, backend, ads or analytics.
4. English and Indonesian from the start.
5. Puzzle engines are pure TypeScript and every generated logic puzzle has one
   solution. This does not apply to card deals: some cannot be won.
6. Jigsaw uses images you own or that are licensed for reuse.
7. Crossword words and clues are written or checked by a person, per language.
8. Card games are solitaire only, with no betting.

## Boundaries
- Always: run `pnpm check` before commits; add UI text in both languages.
- Ask first: new dependencies, storage schema changes, anything needing a server.
- Never: send player data off the device; import React or DOM code into an engine.

## Out of Scope (Deferred)
Word search, tangram, Rubik's Cube, peg solitaire, Rush Hour, online multiplayer, accounts, leaderboards.

## Risks
Crossword content takes ongoing work: each language needs its own grids and clues.

Saved progress lives in the browser per web address. If Sudoku moves to a new
domain, players must export and import a backup, or it stays on its own domain.
