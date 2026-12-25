import {
  createSettingsStore,
  type SettingsEnv,
  type SettingsStorage,
  type SettingsStore,
} from "./store";

function browserStorage(): SettingsStorage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function browserLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  if (navigator.languages && navigator.languages.length > 0) {
    return navigator.languages;
  }
  return navigator.language ? [navigator.language] : [];
}

function mediaQuery(query: string): MediaQueryList | null {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return null;
  }
  try {
    return window.matchMedia(query);
  } catch {
    return null;
  }
}

function browserEnv(): SettingsEnv {
  return {
    languages: browserLanguages(),
    prefersDark: mediaQuery("(prefers-color-scheme: dark)")?.matches ?? false,
    prefersReducedMotion:
      mediaQuery("(prefers-reduced-motion: reduce)")?.matches ?? false,
  };
}

export const settingsStore: SettingsStore = createSettingsStore({
  storage: browserStorage(),
  env: browserEnv(),
});

export function startSystemPreferenceWatch(store: SettingsStore = settingsStore): void {
  const dark = mediaQuery("(prefers-color-scheme: dark)");
  dark?.addEventListener("change", (event) => {
    store.setEnv({ prefersDark: event.matches });
  });

  const reduce = mediaQuery("(prefers-reduced-motion: reduce)");
  reduce?.addEventListener("change", (event) => {
    store.setEnv({ prefersReducedMotion: event.matches });
  });
}
