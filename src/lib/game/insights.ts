import { FIRST_PUZZLE_DATE } from "./config";

/** One finished game from the player's account, in any mode. */
export type HistoryMode = "daily" | "dailySpeed" | "speed";
export type HistoryGame = {
  id: string;
  mode: HistoryMode;
  word: string;
  /** UTC day the game belongs to, as YYYY-MM-DD. */
  date: string;
  solved: boolean;
  guesses: string[];
  /** Time on the clock for timed modes; null for Daily Word. */
  elapsedMs: number | null;
  points: number;
};

export const MODE_LABEL: Record<HistoryMode, string> = {
  daily: "Daily Word",
  dailySpeed: "Daily Rush",
  speed: "Speed Rush",
};

const DAY_MS = 86_400_000;
const dayIndex = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / DAY_MS);
const dateOf = (index: number) => new Date(index * DAY_MS).toISOString().slice(0, 10);
const average = (values: number[]) =>
  values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length;

export type DayActivity = { date: string; played: number; solved: number; points: number };

/** Games played, solved and points for every day that has at least one game. */
export function activityByDate(games: readonly HistoryGame[]): Map<string, DayActivity> {
  const days = new Map<string, DayActivity>();
  for (const game of games) {
    const day = days.get(game.date) ?? { date: game.date, played: 0, solved: 0, points: 0 };
    day.played += 1;
    if (game.solved) day.solved += 1;
    day.points += game.points;
    days.set(game.date, day);
  }
  return days;
}

export type PeriodSummary = {
  /** One entry per day of the period, oldest first, including days without games. */
  days: DayActivity[];
  played: number;
  solved: number;
  /** Percent of games solved; null when nothing was played. */
  winRate: number | null;
  /** Average guesses used in solved games. */
  averageAttempts: number | null;
  /** Average time of solved timed runs. */
  averageTimeMs: number | null;
  points: number;
  /** Days in the period that had a Daily Word, and how many of them the player finished. */
  dailyDays: number;
  dailyCompleted: number;
  completionRate: number | null;
};

/** Performance over the last `days` days ending on `today` (both UTC dates). */
export function summarizePeriod(
  games: readonly HistoryGame[],
  days: number,
  today: string,
): PeriodSummary {
  const end = dayIndex(today);
  const start = end - days + 1;
  const inPeriod = games.filter((game) => {
    const index = dayIndex(game.date);
    return index >= start && index <= end;
  });
  const byDate = activityByDate(inPeriod);
  const solved = inPeriod.filter((game) => game.solved);
  const dailyDays = Math.max(0, end - Math.max(start, dayIndex(FIRST_PUZZLE_DATE)) + 1);
  const dailyCompleted = inPeriod.filter((game) => game.mode === "daily").length;

  return {
    days: Array.from({ length: days }, (_, offset) => {
      const date = dateOf(start + offset);
      return byDate.get(date) ?? { date, played: 0, solved: 0, points: 0 };
    }),
    played: inPeriod.length,
    solved: solved.length,
    winRate: inPeriod.length === 0 ? null : Math.round((solved.length / inPeriod.length) * 100),
    averageAttempts: average(solved.map((game) => game.guesses.length)),
    averageTimeMs: average(
      solved.flatMap((game) => (game.elapsedMs === null ? [] : [game.elapsedMs])),
    ),
    points: inPeriod.reduce((sum, game) => sum + game.points, 0),
    dailyDays,
    dailyCompleted,
    completionRate: dailyDays === 0 ? null : Math.round((dailyCompleted / dailyDays) * 100),
  };
}

export type PersonalRecords = {
  /** Fastest solved timed run. */
  fastest: HistoryGame | null;
  /** Highest score in a single game. */
  bestScore: HistoryGame | null;
  /** Most Daily Words solved on consecutive days. */
  longestDailyStreak: number;
  /** The Monday-to-Sunday week with the most points. */
  bestWeek: { start: string; points: number; played: number } | null;
};

export function personalRecords(games: readonly HistoryGame[]): PersonalRecords {
  // Oldest first, so the earliest game keeps a record when two are tied.
  const ordered = [...games].sort((a, b) => a.date.localeCompare(b.date));
  let fastest: HistoryGame | null = null;
  let bestScore: HistoryGame | null = null;
  const weeks = new Map<number, { points: number; played: number }>();

  for (const game of ordered) {
    if (
      game.solved &&
      game.elapsedMs !== null &&
      (!fastest || game.elapsedMs < (fastest.elapsedMs ?? 0))
    )
      fastest = game;
    if (game.points > 0 && (!bestScore || game.points > bestScore.points)) bestScore = game;
    const index = dayIndex(game.date);
    // Day 0 (1 Jan 1970) was a Thursday; weeks start on Monday.
    const weekStart = index - ((index + 3) % 7);
    const week = weeks.get(weekStart) ?? { points: 0, played: 0 };
    week.points += game.points;
    week.played += 1;
    weeks.set(weekStart, week);
  }

  let longest = 0;
  let run = 0;
  let previous: number | null = null;
  for (const game of ordered) {
    if (game.mode !== "daily") continue;
    const index = dayIndex(game.date);
    run = game.solved ? (previous === index - 1 && run > 0 ? run + 1 : 1) : 0;
    longest = Math.max(longest, run);
    previous = index;
  }

  let bestWeek: PersonalRecords["bestWeek"] = null;
  for (const [start, week] of [...weeks].sort((a, b) => a[0] - b[0])) {
    if (week.points > 0 && (!bestWeek || week.points > bestWeek.points))
      bestWeek = { start: dateOf(start), ...week };
  }

  return { fastest, bestScore, longestDailyStreak: longest, bestWeek };
}
