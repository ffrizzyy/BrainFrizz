import { useCallback, useMemo } from "react";
import {
  t as translate,
  type Language,
  type TranslationKey,
  type TranslationParams,
} from "../i18n";
import { useSettings } from "./settings/SettingsProvider";

export interface UseTranslationResult {
  t: (key: TranslationKey, params?: TranslationParams) => string;
  language: Language;
}

export function useTranslation(): UseTranslationResult {
  const { settings } = useSettings();
  const language = settings.language;

  const t = useCallback(
    (key: TranslationKey, params?: TranslationParams) =>
      translate(language, key, params),
    [language],
  );

  return useMemo(() => ({ t, language }), [t, language]);
}
