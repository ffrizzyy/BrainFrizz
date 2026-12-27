import { createRng, type Rng } from "./rng";

export function dayKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dailySeed(date: Date): string {
  return `daily:${dayKey(date)}`;
}

export function dailyRng(date: Date): Rng {
  return createRng(dailySeed(date));
}
