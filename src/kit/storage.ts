export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function browserStorage(): StorageLike | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export interface StoredValueOptions<T> {
  key: string;
  parse: (value: unknown) => T | null;
  storage: StorageLike | null;
}

export interface StoredValue<T> {
  load(): T | null;
  save(value: T): void;
  clear(): void;
}

export function createStoredValue<T>({
  key,
  parse,
  storage,
}: StoredValueOptions<T>): StoredValue<T> {
  return {
    load() {
      if (!storage) return null;
      try {
        const raw = storage.getItem(key);
        if (raw === null) return null;
        return parse(JSON.parse(raw) as unknown);
      } catch {
        return null;
      }
    },
    save(value) {
      if (!storage) return;
      try {
        storage.setItem(key, JSON.stringify(value));
      } catch {
        // Blocked or full storage: the game keeps working in memory.
      }
    },
    clear() {
      if (!storage) return;
      try {
        storage.removeItem(key);
      } catch {
        // Nothing left to do when storage is unavailable.
      }
    },
  };
}
