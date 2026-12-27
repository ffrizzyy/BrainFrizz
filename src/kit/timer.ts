export interface TimerOptions {
  now: () => number;
  elapsedMs?: number;
  running?: boolean;
}

export interface Timer {
  start(): void;
  pause(): void;
  reset(): void;
  elapsedMs(): number;
  isRunning(): boolean;
}

export function createTimer({ now, elapsedMs = 0, running = false }: TimerOptions): Timer {
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0) {
    throw new RangeError(`elapsedMs must be a non-negative number, got ${elapsedMs}`);
  }

  let accumulated = elapsedMs;
  let startedAt: number | null = running ? now() : null;

  function current(): number {
    return startedAt === null ? accumulated : accumulated + (now() - startedAt);
  }

  return {
    start() {
      if (startedAt !== null) return;
      startedAt = now();
    },
    pause() {
      if (startedAt === null) return;
      accumulated += now() - startedAt;
      startedAt = null;
    },
    reset() {
      accumulated = 0;
      startedAt = null;
    },
    elapsedMs: current,
    isRunning: () => startedAt !== null,
  };
}
