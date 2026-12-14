import { MAX_ATTEMPTS } from "./config";
import { bestSpeedRun } from "./speed";
import type { GameRecord, SpeedSummary } from "./store";

export type Stats = {
  played: number;
  wins: number;
  winRate: number;
  currentStreak: number;
  bestStreak: number;
  totalPoints: number;
  averagePoints: number;
  /** Wins by attempt count; index 0 = solved on the first attempt. */
  distribution: number[];
  losses: number;
  recent: GameRecord[];
};

export function computeStats(games: readonly GameRecord[], todayNumber: number): Stats {
  const completed = games
    .filter((g) => g.status !== "playing")
    .sort((a, b) => a.puzzleNumber - b.puzzleNumber);

  const distribution: number[] = Array.from({ length: MAX_ATTEMPTS }, () => 0);
  let wins = 0;
  let totalPoints = 0;
  let run = 0;
  let bestStreak = 0;
  let prev: GameRecord | undefined;

  for (const game of completed) {
    totalPoints += game.points;
    if (game.status === "won") {
      wins += 1;
      const slot = game.guesses.length - 1;
      distribution[slot] = (distribution[slot] ?? 0) + 1;
      run =
        prev && prev.status === "won" && prev.puzzleNumber === game.puzzleNumber - 1 ? run + 1 : 1;
    } else {
      run = 0;
    }
    bestStreak = Math.max(bestStreak, run);
    prev = game;
  }

  // A streak survives until a day is missed: the latest result must be today's or yesterday's.
  const currentStreak = prev && prev.puzzleNumber >= todayNumber - 1 ? run : 0;
  const played = completed.length;

  return {
    played,
    wins,
    winRate: played === 0 ? 0 : Math.round((wins / played) * 100),
    currentStreak,
    bestStreak,
    totalPoints,
    averagePoints: played === 0 ? 0 : Math.round(totalPoints / played),
    distribution,
    losses: played - wins,
    recent: [...completed].reverse().slice(0, 10),
  };
}

type RunResult = { solved: boolean; elapsedMs: number; points: number };

export const EMPTY_SPEED_SUMMARY: SpeedSummary = {
  dailyPlayed: 0,
  dailySolved: 0,
  dailyPoints: 0,
  bestDailyTimeMs: null,
  freeRuns: 0,
  bestFreePoints: 0,
  bestFree: null,
};

/** Speed Rush totals from finished runs. Run on the server, so the runs themselves never leave it. */
export function summarizeSpeedRuns(
  daily: readonly RunResult[],
  regular: readonly (RunResult & { id: string })[],
): SpeedSummary {
  const solved = daily.filter((run) => run.solved);
  const best = bestSpeedRun(regular);
  return {
    dailyPlayed: daily.length,
    dailySolved: solved.length,
    dailyPoints: daily.reduce((sum, run) => sum + run.points, 0),
    bestDailyTimeMs: solved.length === 0 ? null : Math.min(...solved.map((run) => run.elapsedMs)),
    freeRuns: regular.length,
    bestFreePoints: best?.points ?? 0,
    bestFree: best
      ? { id: best.id, points: best.points, elapsedMs: best.elapsedMs, solved: best.solved }
      : null,
  };
}
