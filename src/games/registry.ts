import type { GameEntry } from "../shell/registry";

export const games: readonly GameEntry[] = [
  {
    id: "tic-tac-toe",
    category: "classic",
    titleKey: "game.tic-tac-toe.title",
    descriptionKey: "game.tic-tac-toe.description",
    load: async () => import("./tic-tac-toe/Game"),
  },
  {
    id: "nonogram",
    category: "logic",
    titleKey: "game.nonogram.title",
    descriptionKey: "game.nonogram.description",
    load: async () => import("./nonogram/Game"),
  },
];
