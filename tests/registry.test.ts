import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { t } from "../src/i18n";
import { en as realEn } from "../src/i18n/en";
import { id as realId } from "../src/i18n/id";
import { games } from "../src/games/registry";
import {
  GAME_CATEGORIES,
  validateRegistry,
  type GameCategory,
  type GameEntry,
} from "../src/shell/registry";

const en = {
  "game.demo.title": "Ayo Demo!",
  "game.demo.description": "A small demo puzzle.",
  "game.blank.title": "   ",
  "game.blank.description": "",
};

const id = {
  "game.demo.title": "Ayo Demo!",
  "game.demo.description": "Teka-teki demo kecil.",
  "game.blank.title": "   ",
  "game.blank.description": "",
};

function entry(overrides: Partial<GameEntry> = {}): GameEntry {
  return {
    id: "demo",
    category: "logic",
    titleKey: "game.demo.title",
    descriptionKey: "game.demo.description",
    load: async () => ({ default: () => null }),
    ...overrides,
  };
}

describe("GAME_CATEGORIES", () => {
  it("lists the five categories in display order", () => {
    expect(GAME_CATEGORIES).toEqual(["logic", "cards", "word", "picture", "classic"]);
  });
});

describe("validateRegistry", () => {
  it("accepts a valid registry", () => {
    expect(validateRegistry([entry()], en, id)).toEqual([]);
  });

  it("accepts an empty registry", () => {
    expect(validateRegistry([], en, id)).toEqual([]);
  });

  it("flags duplicate ids", () => {
    const issues = validateRegistry([entry(), entry()], en, id);
    expect(issues).toEqual([{ code: "duplicate-id", gameId: "demo" }]);
  });

  it("flags ids that are not kebab-case", () => {
    for (const bad of ["Demo", "tic_tac_toe", "-demo", "demo-", "de mo", "demo--x", ""]) {
      const issues = validateRegistry([entry({ id: bad })], en, id);
      expect(issues, bad).toContainEqual({ code: "invalid-id", gameId: bad });
    }
  });

  it("flags unknown categories", () => {
    const issues = validateRegistry(
      [entry({ category: "puzzle" as GameCategory })],
      en,
      id,
    );
    expect(issues).toEqual([{ code: "invalid-category", gameId: "demo" }]);
  });

  it("flags title keys missing from either dictionary", () => {
    const issues = validateRegistry(
      [entry({ titleKey: "game.demo.missing" })],
      en,
      id,
    );
    expect(issues).toEqual([
      { code: "missing-title-key", gameId: "demo", language: "en", key: "game.demo.missing" },
      { code: "missing-title-key", gameId: "demo", language: "id", key: "game.demo.missing" },
    ]);
  });

  it("flags description keys missing from either dictionary", () => {
    const issues = validateRegistry(
      [entry()],
      { ...en, "game.demo.description": undefined as unknown as string },
      id,
    );
    expect(issues).toEqual([
      { code: "missing-description-key", gameId: "demo", language: "en", key: "game.demo.description" },
    ]);
  });

  it("flags empty or whitespace-only title values", () => {
    const issues = validateRegistry(
      [entry({ titleKey: "game.blank.title" })],
      en,
      id,
    );
    expect(issues).toEqual([
      { code: "empty-title-key", gameId: "demo", language: "en", key: "game.blank.title" },
      { code: "empty-title-key", gameId: "demo", language: "id", key: "game.blank.title" },
    ]);
  });

  it("flags empty description values", () => {
    const issues = validateRegistry(
      [entry({ descriptionKey: "game.blank.description" })],
      en,
      id,
    );
    expect(issues).toEqual([
      { code: "empty-description-key", gameId: "demo", language: "en", key: "game.blank.description" },
      { code: "empty-description-key", gameId: "demo", language: "id", key: "game.blank.description" },
    ]);
  });

  it("flags an empty title key as missing", () => {
    const issues = validateRegistry([entry({ titleKey: "" })], en, id);
    expect(issues.map((issue) => issue.code)).toEqual([
      "missing-title-key",
      "missing-title-key",
    ]);
  });

  it("collects every problem across entries", () => {
    const issues = validateRegistry(
      [
        entry(),
        entry(),
        entry({ id: "Bad_Id" }),
        entry({ id: "x", category: "puzzle" as GameCategory, titleKey: "nope", descriptionKey: "game.blank.description" }),
      ],
      en,
      id,
    );
    expect(issues.map((issue) => `${issue.gameId}:${issue.code}`)).toEqual([
      "demo:duplicate-id",
      "Bad_Id:invalid-id",
      "x:invalid-category",
      "x:missing-title-key",
      "x:missing-title-key",
      "x:empty-description-key",
      "x:empty-description-key",
    ]);
  });
});

describe("real game registry", () => {
  it("passes validation against both dictionaries", () => {
    expect(validateRegistry(games, realEn, realId)).toEqual([]);
  });

  it("keeps one folder per game under src/games", () => {
    const gamesDir = fileURLToPath(new URL("../src/games", import.meta.url));
    const folders = readdirSync(gamesDir, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(games.map((game) => game.id).sort()).toEqual(folders);
  });

  it("registers tic-tac-toe first and nonogram as a logic game titled Ayo Lukis!", () => {
    expect(games.map((game) => game.id)).toEqual(["tic-tac-toe", "nonogram"]);
    const ticTacToe = games.find((entry) => entry.id === "tic-tac-toe");
    expect(ticTacToe?.category).toBe("classic");
    expect(t("en", "game.tic-tac-toe.title")).toBe("Ayo Tic-Tac-Toe!");
    expect(t("id", "game.tic-tac-toe.title")).toBe("Ayo Tic-Tac-Toe!");
    const nonogram = games.find((entry) => entry.id === "nonogram");
    expect(nonogram?.category).toBe("logic");
    expect(t("en", "game.nonogram.title")).toBe("Ayo Lukis!");
    expect(t("id", "game.nonogram.title")).toBe("Ayo Lukis!");
  });

  it("lazy-loads a default-exported component for every game", async () => {
    for (const game of games) {
      const mod = await game.load();
      expect(typeof mod.default, game.id).toBe("function");
    }
  });
});
