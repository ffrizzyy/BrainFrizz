import { describe, expect, it, vi } from "vitest";
import {
  SETTINGS_KEY,
  createSettingsStore,
  detectLanguage,
  type SettingsEnv,
  type SettingsStorage,
} from "../src/shell/settings/store";

const baseEnv: SettingsEnv = {
  languages: ["en-US"],
  prefersDark: false,
  prefersReducedMotion: false,
};

function memoryStorage(initial?: Record<string, string>): SettingsStorage & {
  data: Map<string, string>;
} {
  const data = new Map(Object.entries(initial ?? {}));
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

function throwingStorage(): SettingsStorage {
  return {
    getItem: () => {
      throw new Error("blocked");
    },
    setItem: () => {
      throw new Error("quota");
    },
    removeItem: () => {
      throw new Error("blocked");
    },
  };
}

describe("detectLanguage", () => {
  it("picks the first matching language in order", () => {
    expect(detectLanguage(["id-ID", "en"])).toBe("id");
    expect(detectLanguage(["en-GB", "id"])).toBe("en");
  });

  it("skips unsupported languages before the first match", () => {
    expect(detectLanguage(["fr-FR", "de", "id-ID"])).toBe("id");
  });

  it("matches language tags case-insensitively", () => {
    expect(detectLanguage(["ID-id"])).toBe("id");
    expect(detectLanguage(["EN-gb"])).toBe("en");
  });

  it("falls back to English when nothing matches", () => {
    expect(detectLanguage(["fr-FR", "de-DE"])).toBe("en");
    expect(detectLanguage([])).toBe("en");
  });
});

describe("first-visit defaults", () => {
  it("derives all defaults when nothing is stored", () => {
    const store = createSettingsStore({
      storage: memoryStorage(),
      env: { languages: ["id-ID", "en"], prefersDark: true, prefersReducedMotion: true },
    });

    expect(store.get()).toEqual({
      language: "id",
      theme: "light",
      highContrast: false,
      reducedMotion: true,
      sound: true,
    });
    expect(store.getEffective()).toEqual({ theme: "light", reducedMotion: true });
  });

  it("uses English, light theme and sound on by default", () => {
    const store = createSettingsStore({ storage: memoryStorage(), env: baseEnv });

    expect(store.get()).toEqual({
      language: "en",
      theme: "light",
      highContrast: false,
      reducedMotion: false,
      sound: true,
    });
    expect(store.getEffective()).toEqual({ theme: "light", reducedMotion: false });
  });

  it("works without any storage", () => {
    const store = createSettingsStore({ storage: null, env: baseEnv });

    expect(store.get().language).toBe("en");
    store.update({ theme: "dark" });
    expect(store.get().theme).toBe("dark");
  });
});

describe("persistence", () => {
  it("persists updates under one versioned key and round-trips them", () => {
    const storage = memoryStorage();
    const store = createSettingsStore({ storage, env: baseEnv });

    store.update({ language: "id", theme: "dark", highContrast: true, sound: false });

    const raw = storage.data.get(SETTINGS_KEY);
    expect(raw).toBeTypeOf("string");
    expect(JSON.parse(raw ?? "{}")).toEqual({
      language: "id",
      theme: "dark",
      highContrast: true,
      reducedMotion: false,
      sound: false,
    });

    const reloaded = createSettingsStore({ storage, env: baseEnv });
    expect(reloaded.get()).toEqual({
      language: "id",
      theme: "dark",
      highContrast: true,
      reducedMotion: false,
      sound: false,
    });
  });

  it("lets an explicit language choice win over navigator languages", () => {
    const storage = memoryStorage();
    const first = createSettingsStore({
      storage,
      env: { ...baseEnv, languages: ["id-ID"] },
    });
    expect(first.get().language).toBe("id");

    first.update({ language: "en" });

    const second = createSettingsStore({
      storage,
      env: { ...baseEnv, languages: ["id-ID"] },
    });
    expect(second.get().language).toBe("en");
  });
});

describe("invalid stored data", () => {
  it("falls back to full defaults on corrupt JSON", () => {
    const store = createSettingsStore({
      storage: memoryStorage({ [SETTINGS_KEY]: "{not json" }),
      env: { languages: ["id-ID"], prefersDark: false, prefersReducedMotion: true },
    });

    expect(store.get()).toEqual({
      language: "id",
      theme: "light",
      highContrast: false,
      reducedMotion: true,
      sound: true,
    });
  });

  it("falls back to full defaults when stored JSON is not an object", () => {
    for (const raw of ["null", "[]", '"dark"', "42"]) {
      const store = createSettingsStore({
        storage: memoryStorage({ [SETTINGS_KEY]: raw }),
        env: baseEnv,
      });
      expect(store.get()).toEqual({
        language: "en",
        theme: "light",
        highContrast: false,
        reducedMotion: false,
        sound: true,
      });
    }
  });

  it("falls back per field when stored values are invalid", () => {
    const store = createSettingsStore({
      storage: memoryStorage({
        [SETTINGS_KEY]: JSON.stringify({
          language: "fr",
          theme: "neon",
          highContrast: "yes",
          reducedMotion: 1,
          sound: null,
        }),
      }),
      env: baseEnv,
    });

    expect(store.get()).toEqual({
      language: "en",
      theme: "light",
      highContrast: false,
      reducedMotion: false,
      sound: true,
    });
  });

  it("keeps valid stored fields while defaulting the invalid ones", () => {
    const store = createSettingsStore({
      storage: memoryStorage({
        [SETTINGS_KEY]: JSON.stringify({ theme: "dark", sound: false, language: "de" }),
      }),
      env: { ...baseEnv, languages: ["id-ID", "en"] },
    });

    expect(store.get()).toEqual({
      language: "id",
      theme: "dark",
      highContrast: false,
      reducedMotion: false,
      sound: false,
    });
  });
});

describe("storage failures", () => {
  it("keeps working in memory when storage throws", () => {
    const store = createSettingsStore({ storage: throwingStorage(), env: baseEnv });

    expect(() => store.update({ theme: "dark", sound: false })).not.toThrow();
    expect(store.get()).toMatchObject({ theme: "dark", sound: false });

    expect(() => store.reset()).not.toThrow();
    expect(store.get()).toEqual({
      language: "en",
      theme: "light",
      highContrast: false,
      reducedMotion: false,
      sound: true,
    });
  });

  it("keeps working when a write hits the quota", () => {
    const storage = memoryStorage();
    const store = createSettingsStore({ storage, env: baseEnv });
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };

    store.update({ highContrast: true });
    expect(store.get().highContrast).toBe(true);
  });
});

describe("effective settings", () => {
  it("resolves the system theme from the dark preference", () => {
    const env: SettingsEnv = { ...baseEnv, prefersDark: true };
    const store = createSettingsStore({ storage: memoryStorage(), env });
    expect(store.getEffective().theme).toBe("light");

    store.update({ theme: "system" });
    expect(store.getEffective().theme).toBe("dark");

    store.update({ theme: "light" });
    expect(store.getEffective().theme).toBe("light");

    store.update({ theme: "dark" });
    store.setEnv({ prefersDark: false });
    expect(store.getEffective().theme).toBe("dark");

    store.update({ theme: "system" });
    expect(store.getEffective().theme).toBe("light");
  });

  it("keeps reduced motion on when the user turned it on and the OS did not", () => {
    const store = createSettingsStore({ storage: memoryStorage(), env: baseEnv });
    store.update({ reducedMotion: true });

    expect(store.getEffective().reducedMotion).toBe(true);
  });

  it("never turns reduced motion off while the OS prefers it", () => {
    const store = createSettingsStore({
      storage: memoryStorage(),
      env: { ...baseEnv, prefersReducedMotion: true },
    });
    store.update({ reducedMotion: false });

    expect(store.get().reducedMotion).toBe(false);
    expect(store.getEffective().reducedMotion).toBe(true);
  });

  it("follows OS reduced-motion changes while no explicit choice is stored", () => {
    const store = createSettingsStore({
      storage: memoryStorage(),
      env: { ...baseEnv, prefersReducedMotion: true },
    });
    expect(store.get().reducedMotion).toBe(true);

    store.setEnv({ prefersReducedMotion: false });
    expect(store.get().reducedMotion).toBe(false);
    expect(store.getEffective().reducedMotion).toBe(false);
  });

  it("stops following OS reduced motion after an explicit update", () => {
    const store = createSettingsStore({ storage: memoryStorage(), env: baseEnv });
    store.update({ language: "id" });

    store.setEnv({ prefersReducedMotion: true });
    expect(store.getEffective().reducedMotion).toBe(true);

    store.setEnv({ prefersReducedMotion: false });
    expect(store.getEffective().reducedMotion).toBe(false);
  });
});

describe("reset", () => {
  it("clears the stored key and restores derived defaults immediately", () => {
    const storage = memoryStorage();
    const store = createSettingsStore({
      storage,
      env: { languages: ["id-ID"], prefersDark: true, prefersReducedMotion: true },
    });
    store.update({
      language: "en",
      theme: "light",
      highContrast: true,
      reducedMotion: false,
      sound: false,
    });

    store.reset();

    expect(storage.data.has(SETTINGS_KEY)).toBe(false);
    expect(store.get()).toEqual({
      language: "id",
      theme: "light",
      highContrast: false,
      reducedMotion: true,
      sound: true,
    });
    expect(store.getEffective()).toEqual({ theme: "light", reducedMotion: true });
  });
});

describe("subscriptions and snapshots", () => {
  it("notifies subscribers with a fresh snapshot on change", () => {
    const store = createSettingsStore({ storage: memoryStorage(), env: baseEnv });
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);

    const before = store.getSnapshot();
    store.update({ theme: "dark" });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0]?.[0]).toBe(store.getSnapshot());
    expect(before).not.toBe(store.getSnapshot());
    expect(store.getSnapshot().settings.theme).toBe("dark");

    unsubscribe();
    store.update({ theme: "light" });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("keeps the same snapshot and skips notifications for no-op updates", () => {
    const store = createSettingsStore({ storage: memoryStorage(), env: baseEnv });
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.getSnapshot();

    store.update({ theme: "light" });

    expect(listener).not.toHaveBeenCalled();
    expect(store.getSnapshot()).toBe(before);
  });

  it("notifies when the OS environment changes an effective value", () => {
    const store = createSettingsStore({ storage: memoryStorage(), env: baseEnv });
    const listener = vi.fn();
    store.subscribe(listener);

    store.update({ theme: "system" });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.getSnapshot().effective.theme).toBe("light");

    store.setEnv({ prefersDark: true });
    expect(listener).toHaveBeenCalledTimes(2);
    expect(store.getSnapshot().effective.theme).toBe("dark");

    store.setEnv({ prefersReducedMotion: true });
    expect(listener).toHaveBeenCalledTimes(3);
    expect(store.getSnapshot().effective.reducedMotion).toBe(true);
  });
});
