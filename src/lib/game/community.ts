import { MAX_ATTEMPTS } from "./config";
import type { AppState } from "./store";

/** One completed daily game: the attempt it was solved on, or null when it was not solved. */
export type PlayerResult = { attempts: number | null };

export type DailySummary = {
  /** Completed games counted. */
  total: number;
  /** Solves by attempt; index 0 = solved on the first attempt. */
  distribution: number[];
  failed: number;
  /** Average attempts among solved games; null when nobody solved it. */
  averageAttempts: number | null;
};

/**
 * Completed results for one daily puzzle. Only real, finished games are returned and nothing is invented.
 * BACKEND: this reads the games finished on this device. Replace its body with a query for every
 * player's submitted results for the puzzle (and submit a result when a game ends) once a backend exists.
 */
export function getDailyResults(state: AppState, puzzleId: string): PlayerResult[] {
  const game = state.games[puzzleId];
  if (!game || game.status === "playing") return [];
  return [{ attempts: game.status === "won" ? game.guesses.length : null }];
}

export function summarizeResults(results: readonly PlayerResult[]): DailySummary {
  const distribution: number[] = Array.from({ length: MAX_ATTEMPTS }, () => 0);
  let failed = 0;
  let attemptSum = 0;
  let solved = 0;
  for (const { attempts } of results) {
    if (attempts === null || attempts < 1 || attempts > MAX_ATTEMPTS) {
      failed += 1;
    } else {
      distribution[attempts - 1] = (distribution[attempts - 1] ?? 0) + 1;
      attemptSum += attempts;
      solved += 1;
    }
  }
  return {
    total: results.length,
    distribution,
    failed,
    averageAttempts: solved === 0 ? null : attemptSum / solved,
  };
}

export function percentOf(count: number, total: number): number {
  return total === 0 ? 0 : Math.round((count / total) * 100);
}

/** Share of counted players (0-100) who did worse than the given result: more attempts, or no solve. */
export function betterThanPercent(summary: DailySummary, attempts: number | null): number {
  if (attempts === null) return 0;
  const worse =
    summary.distribution.slice(attempts).reduce((sum, n) => sum + n, 0) + summary.failed;
  return percentOf(worse, summary.total);
}
