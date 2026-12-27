export type Outcome = "win" | "loss" | "draw";

export interface OutcomeRecord {
  played: number;
  wins: number;
  losses: number;
  draws: number;
}

export function emptyOutcomeRecord(): OutcomeRecord {
  return { played: 0, wins: 0, losses: 0, draws: 0 };
}

export function recordOutcome(
  record: OutcomeRecord,
  outcome: Outcome,
): OutcomeRecord {
  return {
    played: record.played + 1,
    wins: record.wins + (outcome === "win" ? 1 : 0),
    losses: record.losses + (outcome === "loss" ? 1 : 0),
    draws: record.draws + (outcome === "draw" ? 1 : 0),
  };
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

export function parseOutcomeRecord(value: unknown): OutcomeRecord | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const record = value as Record<string, unknown>;
  const { played, wins, losses, draws } = record;
  if (!isCount(played) || !isCount(wins) || !isCount(losses) || !isCount(draws)) {
    return null;
  }
  return { played, wins, losses, draws };
}
