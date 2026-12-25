import type { GameEntry } from "../shell/registry";

export const games: readonly GameEntry[] = [
  {
    id: "demo",
    category: "logic",
    titleKey: "game.demo.title",
    descriptionKey: "game.demo.description",
    load: async () => import("./demo/Game"),
  },
];
