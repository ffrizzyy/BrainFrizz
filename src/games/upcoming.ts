import type { TranslationKey } from "../i18n";
import type { GameCategory } from "../shell/registry";

export interface UpcomingEntry {
  id: string;
  category: GameCategory;
  titleKey: TranslationKey;
  descriptionKey: TranslationKey;
}

export const upcoming: readonly UpcomingEntry[] = [
  {
    id: "nonogram",
    category: "logic",
    titleKey: "game.soon.nonogram.title",
    descriptionKey: "game.soon.nonogram.description",
  },
  {
    id: "klondike",
    category: "cards",
    titleKey: "game.soon.klondike.title",
    descriptionKey: "game.soon.klondike.description",
  },
  {
    id: "crossword",
    category: "word",
    titleKey: "game.soon.crossword.title",
    descriptionKey: "game.soon.crossword.description",
  },
  {
    id: "jigsaw",
    category: "picture",
    titleKey: "game.soon.jigsaw.title",
    descriptionKey: "game.soon.jigsaw.description",
  },
];
