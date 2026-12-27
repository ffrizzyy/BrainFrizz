import { describe, expect, it } from "vitest";
import { createRng } from "../src/kit/rng";
import { dailyRng, dailySeed, dayKey } from "../src/kit/daily";
import { createHistory, createHistoryFrom } from "../src/kit/history";
import { createTimer } from "../src/kit/timer";
import { browserStorage, createStoredValue, type StorageLike } from "../src/kit/storage";
import {
  emptyOutcomeRecord,
  parseOutcomeRecord,
  recordOutcome,
  type OutcomeRecord,
} from "../src/kit/stats";

function sequence(seed: number | string, count: number): number[] {
  const rng = createRng(seed);
  return Array.from({ length: count }, () => rng.next());
}

describe("createRng", () => {
  it("is deterministic for the same numeric seed", () => {
    expect(sequence(42, 20)).toEqual(sequence(42, 20));
  });

  it("is deterministic for the same string seed", () => {
    expect(sequence("brainfrizz", 20)).toEqual(sequence("brainfrizz", 20));
  });

  it("produces different sequences for different seeds", () => {
    expect(sequence(1, 10)).not.toEqual(sequence(2, 10));
    expect(sequence("a", 10)).not.toEqual(sequence("b", 10));
  });

  it("keeps next() within [0, 1)", () => {
    const rng = createRng(123);
    for (let i = 0; i < 1000; i++) {
      const value = rng.next();
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it("int() returns integers within range and covers every value", () => {
    const rng = createRng("ints");
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const value = rng.int(9);
      expect(Number.isInteger(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(9);
      seen.add(value);
    }
    expect(seen.size).toBe(9);
  });

  it("int() rejects invalid bounds", () => {
    const rng = createRng(7);
    for (const bad of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => rng.int(bad), String(bad)).toThrow(RangeError);
    }
  });

  it("pick() chooses from the given items deterministically per seed", () => {
    const items = ["a", "b", "c", "d"];
    const first = createRng("pick");
    const second = createRng("pick");
    for (let i = 0; i < 50; i++) {
      const value = first.pick(items);
      expect(items).toContain(value);
      expect(value).toBe(second.pick(items));
    }
  });

  it("pick() throws on an empty array", () => {
    expect(() => createRng(1).pick([])).toThrow(RangeError);
  });
});

describe("daily seed", () => {
  it("formats local calendar days as YYYY-MM-DD with zero padding", () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(dayKey(new Date(2026, 11, 31))).toBe("2026-12-31");
  });

  it("builds the seed from the day key", () => {
    expect(dailySeed(new Date(2026, 6, 9))).toBe("daily:2026-07-09");
  });

  it("gives the same sequence for any time on the same local day", () => {
    const morning = dailyRng(new Date(2026, 3, 10, 6, 30));
    const night = dailyRng(new Date(2026, 3, 10, 23, 59));
    expect(Array.from({ length: 10 }, () => morning.next())).toEqual(
      Array.from({ length: 10 }, () => night.next()),
    );
  });

  it("changes the sequence on the next day", () => {
    const today = dailyRng(new Date(2026, 3, 10));
    const tomorrow = dailyRng(new Date(2026, 3, 11));
    expect(Array.from({ length: 10 }, () => today.next())).not.toEqual(
      Array.from({ length: 10 }, () => tomorrow.next()),
    );
  });
});

describe("createHistory", () => {
  it("starts at the initial entry with nothing to undo or redo", () => {
    const history = createHistory("a");
    expect(history.present()).toBe("a");
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);
  });

  it("pushes entries and moves present to the newest", () => {
    const history = createHistory("a");
    history.push("b");
    history.push("c");
    expect(history.present()).toBe("c");
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);
  });

  it("undo and redo step through the entries", () => {
    const history = createHistory("a");
    history.push("b");
    history.push("c");
    expect(history.undo()).toBe("b");
    expect(history.present()).toBe("b");
    expect(history.undo()).toBe("a");
    expect(history.present()).toBe("a");
    expect(history.redo()).toBe("b");
    expect(history.redo()).toBe("c");
    expect(history.present()).toBe("c");
  });

  it("returns null at the boundaries", () => {
    const history = createHistory("a");
    expect(history.undo()).toBeNull();
    expect(history.redo()).toBeNull();
    history.push("b");
    expect(history.redo()).toBeNull();
    expect(history.present()).toBe("b");
  });

  it("push after undo drops the redo tail", () => {
    const history = createHistory("a");
    history.push("b");
    history.push("c");
    history.undo();
    history.push("d");
    expect(history.present()).toBe("d");
    expect(history.canRedo()).toBe(false);
    expect(history.redo()).toBeNull();
    expect(history.undo()).toBe("b");
    expect(history.snapshot()).toEqual({ entries: ["a", "b", "d"], index: 1 });
  });

  it("snapshot() is a copy that later pushes do not mutate", () => {
    const history = createHistory("a");
    const snap = history.snapshot();
    history.push("b");
    expect(snap).toEqual({ entries: ["a"], index: 0 });
    expect(history.snapshot()).toEqual({ entries: ["a", "b"], index: 1 });
  });
});

describe("createHistoryFrom", () => {
  it("restores entries and index", () => {
    const history = createHistoryFrom({ entries: ["a", "b", "c"], index: 1 });
    expect(history.present()).toBe("b");
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(true);
    expect(history.undo()).toBe("a");
    expect(history.redo()).toBe("b");
    expect(history.redo()).toBe("c");
    expect(history.redo()).toBeNull();
  });

  it("copies the entries array defensively", () => {
    const entries = ["a", "b"];
    const history = createHistoryFrom({ entries, index: 1 });
    entries.push("c");
    expect(history.snapshot()).toEqual({ entries: ["a", "b"], index: 1 });
  });

  it("throws on empty entries", () => {
    expect(() => createHistoryFrom({ entries: [], index: 0 })).toThrow(RangeError);
  });

  it("throws when index is out of range", () => {
    for (const index of [-1, 2, 1.5, Number.NaN]) {
      expect(() => createHistoryFrom({ entries: ["a", "b"], index }), String(index)).toThrow(
        RangeError,
      );
    }
  });
});

describe("createTimer", () => {
  function setup(options: { elapsedMs?: number; running?: boolean } = {}) {
    let now = 1000;
    const timer = createTimer({ now: () => now, ...options });
    return {
      timer,
      advance(ms: number) {
        now += ms;
      },
    };
  }

  it("starts at zero and paused by default", () => {
    const { timer, advance } = setup();
    advance(5000);
    expect(timer.elapsedMs()).toBe(0);
    expect(timer.isRunning()).toBe(false);
  });

  it("accumulates elapsed time only while running", () => {
    const { timer, advance } = setup();
    timer.start();
    advance(1500);
    expect(timer.elapsedMs()).toBe(1500);
    timer.pause();
    advance(4000);
    expect(timer.elapsedMs()).toBe(1500);
    timer.start();
    advance(250);
    expect(timer.elapsedMs()).toBe(1750);
    expect(timer.isRunning()).toBe(true);
  });

  it("start and pause are idempotent", () => {
    const { timer, advance } = setup();
    timer.pause();
    timer.start();
    timer.start();
    advance(300);
    timer.pause();
    timer.pause();
    advance(700);
    expect(timer.elapsedMs()).toBe(300);
  });

  it("reset clears elapsed time and pauses", () => {
    const { timer, advance } = setup();
    timer.start();
    advance(900);
    timer.reset();
    expect(timer.elapsedMs()).toBe(0);
    expect(timer.isRunning()).toBe(false);
    advance(500);
    expect(timer.elapsedMs()).toBe(0);
  });

  it("restores elapsed time and running state", () => {
    const { timer, advance } = setup({ elapsedMs: 2500, running: true });
    advance(500);
    expect(timer.elapsedMs()).toBe(3000);
    expect(timer.isRunning()).toBe(true);
  });

  it("rejects a negative starting elapsed time", () => {
    expect(() => createTimer({ now: () => 0, elapsedMs: -1 })).toThrow(RangeError);
  });
});

interface Counter {
  n: number;
}

function parseCounter(value: unknown): Counter | null {
  if (typeof value !== "object" || value === null) return null;
  const n = (value as Record<string, unknown>).n;
  return typeof n === "number" ? { n } : null;
}

function memoryStorage(
  initial: Record<string, string> = {},
): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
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

function throwingStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error("storage blocked");
    },
    setItem: () => {
      throw new Error("quota exceeded");
    },
    removeItem: () => {
      throw new Error("storage blocked");
    },
  };
}

describe("createStoredValue", () => {
  const key = "brainfrizz.test.save.v1";

  it("stores JSON under the exact key and loads it back", () => {
    const storage = memoryStorage();
    const stored = createStoredValue({ key, parse: parseCounter, storage });

    stored.save({ n: 7 });

    expect(storage.data.get(key)).toBe('{"n":7}');
    expect(stored.load()).toEqual({ n: 7 });
  });

  it("returns null when the key is missing", () => {
    const stored = createStoredValue({ key, parse: parseCounter, storage: memoryStorage() });
    expect(stored.load()).toBeNull();
  });

  it("returns null for corrupt JSON", () => {
    const storage = memoryStorage({ [key]: "{not json" });
    const stored = createStoredValue({ key, parse: parseCounter, storage });
    expect(stored.load()).toBeNull();
  });

  it("returns null when the parser rejects the stored shape", () => {
    const storage = memoryStorage({ [key]: '{"n":"x"}' });
    const stored = createStoredValue({ key, parse: parseCounter, storage });
    expect(stored.load()).toBeNull();
  });

  it("clears the stored value", () => {
    const storage = memoryStorage();
    const stored = createStoredValue({ key, parse: parseCounter, storage });

    stored.save({ n: 3 });
    stored.clear();

    expect(storage.data.has(key)).toBe(false);
    expect(stored.load()).toBeNull();
  });

  it("swallows getItem, setItem and removeItem errors", () => {
    const stored = createStoredValue({ key, parse: parseCounter, storage: throwingStorage() });

    expect(stored.load()).toBeNull();
    expect(() => stored.save({ n: 1 })).not.toThrow();
    expect(() => stored.clear()).not.toThrow();
  });

  it("is a safe no-op when storage is null", () => {
    const stored = createStoredValue({ key, parse: parseCounter, storage: null });

    expect(stored.load()).toBeNull();
    expect(() => stored.save({ n: 1 })).not.toThrow();
    expect(() => stored.clear()).not.toThrow();
  });
});

describe("browserStorage", () => {
  it("returns null when localStorage is unavailable", () => {
    expect(browserStorage()).toBeNull();
  });
});

describe("stats", () => {
  it("starts empty", () => {
    expect(emptyOutcomeRecord()).toEqual({ played: 0, wins: 0, losses: 0, draws: 0 });
  });

  it("increments played and the matching bucket for each outcome", () => {
    const base = emptyOutcomeRecord();

    expect(recordOutcome(base, "win")).toEqual({ played: 1, wins: 1, losses: 0, draws: 0 });
    expect(recordOutcome(base, "loss")).toEqual({ played: 1, wins: 0, losses: 1, draws: 0 });
    expect(recordOutcome(base, "draw")).toEqual({ played: 1, wins: 0, losses: 0, draws: 1 });
  });

  it("is immutable: the original record is untouched", () => {
    const original: OutcomeRecord = { played: 2, wins: 1, losses: 1, draws: 0 };
    const updated = recordOutcome(original, "draw");

    expect(updated).toEqual({ played: 3, wins: 1, losses: 1, draws: 1 });
    expect(original).toEqual({ played: 2, wins: 1, losses: 1, draws: 0 });
  });

  it("parses a valid record", () => {
    expect(parseOutcomeRecord({ played: 5, wins: 2, losses: 1, draws: 2 })).toEqual({
      played: 5,
      wins: 2,
      losses: 1,
      draws: 2,
    });
  });

  it("rejects non-object values", () => {
    for (const value of [null, undefined, 7, "record", true, [1, 2, 3]]) {
      expect(parseOutcomeRecord(value)).toBeNull();
    }
  });

  it("rejects records with missing or mistyped counts", () => {
    for (const value of [
      {},
      { played: 1, wins: 1, losses: 0 },
      { played: 1, wins: "1", losses: 0, draws: 0 },
      { played: "1", wins: 0, losses: 0, draws: 0 },
    ]) {
      expect(parseOutcomeRecord(value)).toBeNull();
    }
  });

  it("rejects negative, fractional and unsafe counts", () => {
    for (const value of [
      { played: -1, wins: 0, losses: 0, draws: 0 },
      { played: 1.5, wins: 0, losses: 0, draws: 0 },
      { played: 1, wins: Number.NaN, losses: 0, draws: 0 },
      { played: 1, wins: 0, losses: Number.POSITIVE_INFINITY, draws: 0 },
      { played: 1, wins: 0, losses: 0, draws: Number.MAX_SAFE_INTEGER + 1 },
    ]) {
      expect(parseOutcomeRecord(value)).toBeNull();
    }
  });
});
