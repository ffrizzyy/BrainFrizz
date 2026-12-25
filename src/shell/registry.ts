import type { ComponentType } from "react";
import type { Language } from "../i18n";

export type GameCategory = "logic" | "cards" | "word" | "picture" | "classic";

export const GAME_CATEGORIES: readonly GameCategory[] = [
  "logic",
  "cards",
  "word",
  "picture",
  "classic",
];

export interface GameModule {
  default: ComponentType;
}

export interface GameEntry {
  id: string;
  category: GameCategory;
  titleKey: string;
  descriptionKey: string;
  load: () => Promise<GameModule>;
}

export type RegistryIssueCode =
  | "duplicate-id"
  | "invalid-id"
  | "invalid-category"
  | "missing-title-key"
  | "empty-title-key"
  | "missing-description-key"
  | "empty-description-key";

export interface RegistryIssue {
  code: RegistryIssueCode;
  gameId: string;
  language?: Language;
  key?: string;
}

const KEBAB_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const LANGUAGES: readonly Language[] = ["en", "id"];

export function isKebabId(value: string): boolean {
  return KEBAB_ID.test(value);
}

function checkCopy(
  gameId: string,
  kind: "title" | "description",
  key: unknown,
  dictionaries: Record<Language, Readonly<Record<string, unknown>>>,
): RegistryIssue[] {
  if (typeof key !== "string" || key === "") {
    return LANGUAGES.map((language) => ({
      code: `missing-${kind}-key` as RegistryIssueCode,
      gameId,
      language,
      key: String(key),
    }));
  }

  const issues: RegistryIssue[] = [];
  for (const language of LANGUAGES) {
    const value = dictionaries[language][key];
    if (typeof value !== "string") {
      issues.push({
        code: `missing-${kind}-key`,
        gameId,
        language,
        key,
      });
    } else if (value.trim() === "") {
      issues.push({
        code: `empty-${kind}-key`,
        gameId,
        language,
        key,
      });
    }
  }
  return issues;
}

export function validateRegistry(
  entries: readonly GameEntry[],
  en: Readonly<Record<string, string>>,
  id: Readonly<Record<string, string>>,
): RegistryIssue[] {
  const issues: RegistryIssue[] = [];
  const seen = new Set<string>();
  const dictionaries: Record<Language, Readonly<Record<string, unknown>>> = { en, id };

  for (const entry of entries) {
    if (!isKebabId(entry.id)) {
      issues.push({ code: "invalid-id", gameId: entry.id });
    } else if (seen.has(entry.id)) {
      issues.push({ code: "duplicate-id", gameId: entry.id });
    }
    seen.add(entry.id);

    if (!(GAME_CATEGORIES as readonly string[]).includes(entry.category)) {
      issues.push({ code: "invalid-category", gameId: entry.id });
    }

    issues.push(...checkCopy(entry.id, "title", entry.titleKey, dictionaries));
    issues.push(...checkCopy(entry.id, "description", entry.descriptionKey, dictionaries));
  }

  return issues;
}
