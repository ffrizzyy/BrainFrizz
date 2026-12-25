import type { TranslationKey } from "../i18n";
import { GAME_CATEGORIES, type GameCategory } from "./registry";

export type CategoryFilter = GameCategory | "all";

export const CATEGORY_FILTERS: readonly CategoryFilter[] = [
  "all",
  ...GAME_CATEGORIES,
];

export const CATEGORY_LABEL_KEYS: Record<GameCategory, TranslationKey> = {
  logic: "shell.category.logic",
  cards: "shell.category.cards",
  word: "shell.category.word",
  picture: "shell.category.picture",
  classic: "shell.category.classic",
};
