import type { GameEntry } from "../shell/registry";

export const games: readonly GameEntry[] = [
  {
    id: "tic-tac-toe",
    category: "classic",
    titleKey: "game.tic-tac-toe.title",
    descriptionKey: "game.tic-tac-toe.description",
    load: async () => import("./tic-tac-toe/Game"),
  },
];
