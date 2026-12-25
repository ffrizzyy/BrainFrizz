import { settingsStore } from "./settings/instance";
import type { SettingsSnapshot } from "./settings/store";

export { useSettings } from "./settings/SettingsProvider";
export type { UseSettingsResult } from "./settings/SettingsProvider";
export { useTranslation } from "./useTranslation";
export type { UseTranslationResult } from "./useTranslation";
export type {
  EffectiveSettings,
  Settings,
  SettingsSnapshot,
  SettingsStorage,
  Theme,
  ResolvedTheme,
} from "./settings/store";
export type { Language } from "../i18n";

export function getSettings(): SettingsSnapshot {
  return settingsStore.getSnapshot();
}

export function subscribeSettings(
  listener: (snapshot: SettingsSnapshot) => void,
): () => void {
  return settingsStore.subscribe(listener);
}
