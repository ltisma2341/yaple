import { FIRST_PUZZLE_DATE, TEST_WORD } from "./config";

const DAY_MS = 86_400_000;

export type DailyPuzzle = { id: string; number: number; answer: string };

/** Puzzle id is the UTC date, so every player shares the same puzzle day. */
export function puzzleIdFor(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * The single source of the daily word. It returns the fixed test word today;
 * swap its body for a server-provided word when a backend is added.
 */
export function getDailyPuzzle(now: Date = new Date()): DailyPuzzle {
  const id = puzzleIdFor(now);
  const days = Math.round(
    (Date.parse(`${id}T00:00:00Z`) - Date.parse(`${FIRST_PUZZLE_DATE}T00:00:00Z`)) / DAY_MS,
  );
  return { id, number: days + 1, answer: TEST_WORD };
}

export function msUntilNextPuzzle(now: Date = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(0, next - now.getTime());
}

export function formatCountdown(ms: number): string {
  const total = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(total / 3600))}:${pad(Math.floor((total % 3600) / 60))}:${pad(total % 60)}`;
}

export function formatPuzzleDate(id: string): string {
  return new Date(`${id}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}
