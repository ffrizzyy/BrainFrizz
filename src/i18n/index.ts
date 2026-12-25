import { en, type Key } from "./en";
import { id } from "./id";

export type Language = "en" | "id";
export type TranslationKey = Key;
export type TranslationParams = Record<string, string | number>;

type Dictionary = Readonly<Record<Key, string>>;

const dictionaries: Record<Language, Dictionary> = { en, id };

export function t(
  language: Language,
  key: Key,
  params?: TranslationParams,
): string {
  const template = dictionaries[language][key];
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    return value === undefined ? match : String(value);
  });
}

export type { Key };
