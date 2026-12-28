import { describe, expect, it } from "vitest";
import { t } from "../src/i18n";
import { games } from "../src/games/registry";
import { upcoming } from "../src/games/upcoming";
import {
  GAME_CATEGORIES,
  isKebabId,
  type GameCategory,
} from "../src/shell/registry";

describe("upcoming ghost list", () => {
  it("lists the announced games in display order with their categories", () => {
    expect(upcoming.map((entry) => [entry.id, entry.category])).toEqual([
      ["nonogram", "logic"],
      ["klondike", "cards"],
      ["crossword", "word"],
      ["jigsaw", "picture"],
    ]);
  });

  it("uses unique kebab-case ids", () => {
    const seen = new Set<string>();
    for (const entry of upcoming) {
      expect(isKebabId(entry.id), entry.id).toBe(true);
      expect(seen.has(entry.id), entry.id).toBe(false);
      seen.add(entry.id);
    }
  });

  it("does not collide with ids in the live registry", () => {
    const live = new Set(games.map((game) => game.id));
    for (const entry of upcoming) {
      expect(live.has(entry.id), entry.id).toBe(false);
    }
  });

  it("uses known categories", () => {
    for (const entry of upcoming) {
      expect(GAME_CATEGORIES, entry.id).toContain(entry.category);
    }
  });

  it("covers every category with a live or upcoming tile", () => {
    const covered = new Set<GameCategory>([
      ...games.map((game) => game.category),
      ...upcoming.map((entry) => entry.category),
    ]);
    for (const category of GAME_CATEGORIES) {
      expect(covered.has(category), category).toBe(true);
    }
  });

  it("has non-empty title and description copy in both languages", () => {
    for (const entry of upcoming) {
      for (const key of [entry.titleKey, entry.descriptionKey]) {
        for (const language of ["en", "id"] as const) {
          expect(t(language, key).trim(), `${language}:${key}`).not.toBe("");
        }
      }
    }
  });
});
