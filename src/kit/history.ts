export interface HistorySnapshot<T> {
  entries: readonly T[];
  index: number;
}

export interface History<T> {
  present(): T;
  canUndo(): boolean;
  canRedo(): boolean;
  push(value: T): void;
  undo(): T | null;
  redo(): T | null;
  snapshot(): HistorySnapshot<T>;
}

function create<T>(entries: T[], index: number): History<T> {
  return {
    present: () => entries[index]!,
    canUndo: () => index > 0,
    canRedo: () => index < entries.length - 1,
    push(value: T) {
      entries.length = index + 1;
      entries.push(value);
      index = entries.length - 1;
    },
    undo() {
      if (index === 0) return null;
      index -= 1;
      return entries[index]!;
    },
    redo() {
      if (index === entries.length - 1) return null;
      index += 1;
      return entries[index]!;
    },
    snapshot: () => ({ entries: [...entries], index }),
  };
}

export function createHistory<T>(initial: T): History<T> {
  return create([initial], 0);
}

export function createHistoryFrom<T>(snapshot: HistorySnapshot<T>): History<T> {
  const { entries, index } = snapshot;
  if (entries.length === 0) {
    throw new RangeError("History needs at least one entry");
  }
  if (!Number.isInteger(index) || index < 0 || index >= entries.length) {
    throw new RangeError(
      `History index ${index} is out of range for ${entries.length} entries`,
    );
  }
  return create([...entries], index);
}
