import type { Language } from "../../i18n";

export type Theme = "system" | "light" | "dark";
export type ResolvedTheme = "light" | "dark";

export interface Settings {
  language: Language;
  theme: Theme;
  highContrast: boolean;
  reducedMotion: boolean;
  sound: boolean;
}

export interface EffectiveSettings {
  theme: ResolvedTheme;
  reducedMotion: boolean;
}

export interface SettingsSnapshot {
  settings: Settings;
  effective: EffectiveSettings;
}

export interface SettingsEnv {
  languages: readonly string[];
  prefersDark: boolean;
  prefersReducedMotion: boolean;
}

export interface SettingsStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SettingsStoreOptions {
  storage: SettingsStorage | null;
  env: SettingsEnv;
}

export const SETTINGS_KEY = "brainfrizz.settings.v1";

const LANGUAGES: readonly string[] = ["en", "id"];
const THEMES: readonly string[] = ["system", "light", "dark"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isLanguage(value: unknown): value is Language {
  return typeof value === "string" && LANGUAGES.includes(value);
}

function isTheme(value: unknown): value is Theme {
  return typeof value === "string" && THEMES.includes(value);
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

export function detectLanguage(languages: readonly string[]): Language {
  for (const language of languages) {
    const tag = language.toLowerCase();
    if (tag.startsWith("en")) return "en";
    if (tag.startsWith("id")) return "id";
  }
  return "en";
}

export function defaultSettings(env: SettingsEnv): Settings {
  return {
    language: detectLanguage(env.languages),
    theme: "system",
    highContrast: false,
    reducedMotion: env.prefersReducedMotion,
    sound: true,
  };
}

export function resolveTheme(theme: Theme, prefersDark: boolean): ResolvedTheme {
  if (theme === "system") return prefersDark ? "dark" : "light";
  return theme;
}

function readStored(storage: SettingsStorage | null): Record<string, unknown> | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(SETTINGS_KEY);
    if (raw === null) return null;
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeStored(storage: SettingsStorage | null, settings: Settings): void {
  if (!storage) return;
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Blocked or full storage: settings stay in memory.
  }
}

function clearStored(storage: SettingsStorage | null): void {
  if (!storage) return;
  try {
    storage.removeItem(SETTINGS_KEY);
  } catch {
    // Nothing else to do: defaults are already derived in memory.
  }
}

export function createSettingsStore({ storage, env: initialEnv }: SettingsStoreOptions) {
  let env: SettingsEnv = { ...initialEnv };

  const defaults = defaultSettings(env);
  const stored = readStored(storage);

  let followOsReducedMotion = true;
  let settings: Settings;

  if (stored) {
    const reducedMotionValid = isBoolean(stored.reducedMotion);
    followOsReducedMotion = !reducedMotionValid;
    settings = {
      language: isLanguage(stored.language) ? stored.language : defaults.language,
      theme: isTheme(stored.theme) ? stored.theme : defaults.theme,
      highContrast: isBoolean(stored.highContrast)
        ? stored.highContrast
        : defaults.highContrast,
      reducedMotion: reducedMotionValid
        ? (stored.reducedMotion as boolean)
        : defaults.reducedMotion,
      sound: isBoolean(stored.sound) ? stored.sound : defaults.sound,
    };
  } else {
    settings = defaults;
  }

  const listeners = new Set<(snapshot: SettingsSnapshot) => void>();

  function buildSnapshot(): SettingsSnapshot {
    return {
      settings,
      effective: {
        theme: resolveTheme(settings.theme, env.prefersDark),
        reducedMotion: settings.reducedMotion || env.prefersReducedMotion,
      },
    };
  }

  let snapshot = buildSnapshot();

  function notifyIfChanged(): void {
    const next = buildSnapshot();
    const prev = snapshot;
    const unchanged =
      prev.settings.language === next.settings.language &&
      prev.settings.theme === next.settings.theme &&
      prev.settings.highContrast === next.settings.highContrast &&
      prev.settings.reducedMotion === next.settings.reducedMotion &&
      prev.settings.sound === next.settings.sound &&
      prev.effective.theme === next.effective.theme &&
      prev.effective.reducedMotion === next.effective.reducedMotion;
    if (unchanged) return;
    snapshot = next;
    for (const listener of listeners) listener(snapshot);
  }

  function update(patch: Partial<Settings>): void {
    settings = {
      language: isLanguage(patch.language) ? patch.language : settings.language,
      theme: isTheme(patch.theme) ? patch.theme : settings.theme,
      highContrast: isBoolean(patch.highContrast)
        ? patch.highContrast
        : settings.highContrast,
      reducedMotion: isBoolean(patch.reducedMotion)
        ? patch.reducedMotion
        : settings.reducedMotion,
      sound: isBoolean(patch.sound) ? patch.sound : settings.sound,
    };
    followOsReducedMotion = false;
    writeStored(storage, settings);
    notifyIfChanged();
  }

  function reset(): void {
    clearStored(storage);
    followOsReducedMotion = true;
    settings = defaultSettings(env);
    notifyIfChanged();
  }

  function setEnv(patch: Partial<SettingsEnv>): void {
    env = { ...env, ...patch };
    if (followOsReducedMotion && isBoolean(patch.prefersReducedMotion)) {
      settings = { ...settings, reducedMotion: env.prefersReducedMotion };
    }
    notifyIfChanged();
  }

  function subscribe(listener: (snapshot: SettingsSnapshot) => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  return {
    get: (): Settings => settings,
    getEffective: (): EffectiveSettings => snapshot.effective,
    getSnapshot: (): SettingsSnapshot => snapshot,
    update,
    reset,
    setEnv,
    subscribe,
  };
}

export type SettingsStore = ReturnType<typeof createSettingsStore>;
