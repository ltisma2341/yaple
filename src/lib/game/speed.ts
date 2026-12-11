import { FREE_SPEED_RUNS_PER_DAY } from "./config";
import { hasUnlimitedSpeedRuns } from "./plan";
import { getDailyPuzzle } from "./puzzle";
import { getState, updateState, type AppState, type SpeedRun } from "./store";

/**
 * The single source of Speed Rush words: everyday five-letter words, each one also in the guess dictionary.
 * Swap `pickSpeedWord` for a server-provided word when a backend is added.
 */
export const SPEED_WORDS = [
  "ABOUT",
  "ALARM",
  "ANGLE",
  "APPLE",
  "BEACH",
  "BLOOM",
  "BRAVE",
  "BREAD",
  "BRICK",
  "BRUSH",
  "CABIN",
  "CANDY",
  "CHAIR",
  "CHARM",
  "CHEST",
  "CLEAN",
  "CLIMB",
  "CLOCK",
  "CLOUD",
  "COAST",
  "CRANE",
  "CROWN",
  "DANCE",
  "DREAM",
  "DRINK",
  "EAGLE",
  "EARTH",
  "FAITH",
  "FIELD",
  "FLAME",
  "FLOUR",
  "FOCUS",
  "FRESH",
  "FROST",
  "FRUIT",
  "GHOST",
  "GIANT",
  "GLASS",
  "GLOBE",
  "GRAPE",
  "GREEN",
  "HEART",
  "HONEY",
  "HORSE",
  "HOUSE",
  "JUICE",
  "KNIFE",
  "LAUGH",
  "LEMON",
  "LIGHT",
  "LUCKY",
  "MAGIC",
  "MAPLE",
  "MONEY",
  "MOUSE",
  "MUSIC",
  "NIGHT",
  "NORTH",
  "OCEAN",
  "OLIVE",
  "PAINT",
  "PARTY",
  "PEACH",
  "PEARL",
  "PIANO",
  "PILOT",
  "PLANT",
  "PLATE",
  "POWER",
  "PRIDE",
  "QUEEN",
  "QUICK",
  "QUIET",
  "RADIO",
  "RIVER",
  "ROBOT",
  "ROUND",
  "SCALE",
  "SHARK",
  "SHEEP",
  "SHINE",
  "SHIRT",
  "SKATE",
  "SMILE",
  "SNAKE",
  "SOLAR",
  "SOUND",
  "SPACE",
  "SPICE",
  "SPOON",
  "STAMP",
  "STEAM",
  "STONE",
  "STORM",
  "STORY",
  "SUGAR",
  "SWEET",
  "TABLE",
  "TIGER",
  "TOAST",
  "TOWER",
  "TRAIL",
  "TRAIN",
  "TRUCK",
  "TRUST",
  "UNCLE",
  "VOICE",
  "WATCH",
  "WATER",
  "WHALE",
  "WHEAT",
  "WHEEL",
  "WHITE",
  "WORLD",
  "YOUTH",
  "ZEBRA",
] as const;

/** A random Speed Rush word, skipping the ones in `avoid` when others are left. */
export function pickSpeedWord(
  avoid: readonly string[] = [],
  random: () => number = Math.random,
): string {
  const pool = SPEED_WORDS.filter((word) => !avoid.includes(word));
  const from = pool.length > 0 ? pool : SPEED_WORDS;
  return from[Math.floor(random() * from.length)] ?? SPEED_WORDS[0];
}

/**
 * The Daily Speed Rush word: the same for every player on a puzzle day, and a different word each day.
 * BACKEND: swap for a server-provided word so it cannot be read from the page.
 */
export function getDailySpeedWord(puzzleNumber: number): string {
  const size = SPEED_WORDS.length;
  const index = ((((puzzleNumber - 1) * 37 + 11) % size) + size) % size;
  return SPEED_WORDS[index] ?? SPEED_WORDS[0];
}

/** Regular runs started today (UTC) that count against the free limit, including one still in progress. */
export function freeRunsUsedToday(state: AppState, now: number = Date.now()): number {
  const day = new Date(now);
  const dayStart = Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
  const since = Math.max(dayStart, state.freeRunsResetAt);
  // A run's id is the moment it was started.
  const finished = state.speedRuns.filter((run) => Number(run.id) >= since).length;
  const open = state.speedActive && state.speedActive.startedAt >= since ? 1 : 0;
  return finished + open;
}

/** Regular runs the player may still start today; null when their plan has no limit. */
export function freeRunsLeft(state: AppState, now: number = Date.now()): number | null {
  if (hasUnlimitedSpeedRuns()) return null;
  return Math.max(0, FREE_SPEED_RUNS_PER_DAY - freeRunsUsedToday(state, now));
}

/** Starts a new regular run: picks a word and starts the clock. Returns false when today's free runs are used up. */
export function startSpeedRun(): boolean {
  const state = getState();
  if (freeRunsLeft(state) === 0) return false;
  const puzzle = getDailyPuzzle();
  const recent = state.speedRuns.slice(-10).map((run) => run.word);
  const word = pickSpeedWord([...recent, puzzle.answer, getDailySpeedWord(puzzle.number)]);
  updateState((s) => ({ ...s, speedActive: { word, startedAt: Date.now(), guesses: [] } }));
  return true;
}

/** Starts today's Daily Speed Rush. Each player gets one run per puzzle day. */
export function startDailySpeedRun(): boolean {
  const state = getState();
  const puzzle = getDailyPuzzle();
  if (state.dailySpeedRuns[puzzle.id] || state.dailySpeedActive?.puzzleId === puzzle.id)
    return false;
  updateState((s) => ({
    ...s,
    dailySpeedActive: {
      puzzleId: puzzle.id,
      puzzleNumber: puzzle.number,
      word: getDailySpeedWord(puzzle.number),
      startedAt: Date.now(),
      guesses: [],
    },
  }));
  return true;
}

/** Test mode: lets today's Daily Speed Rush be played again. */
export function resetDailySpeedRun(puzzleId: string): void {
  updateState((s) => {
    const dailySpeedRuns = { ...s.dailySpeedRuns };
    delete dailySpeedRuns[puzzleId];
    return { ...s, dailySpeedRuns, dailySpeedActive: null };
  });
}

/** Test mode: gives today's free regular runs back without deleting past results. */
export function resetFreeRuns(): void {
  updateState((s) => ({ ...s, freeRunsResetAt: Date.now() }));
}

/** Drops the run in progress without recording a result. */
export function discardSpeedRun(): void {
  updateState((s) => (s.speedActive ? { ...s, speedActive: null } : s));
}

/** The player's best run: most points, then the faster time. */
export function bestSpeedRun(runs: readonly SpeedRun[]): SpeedRun | null {
  let best: SpeedRun | null = null;
  for (const run of runs) {
    if (
      !best ||
      run.points > best.points ||
      (run.points === best.points && run.elapsedMs < best.elapsedMs)
    ) {
      best = run;
    }
  }
  return best;
}
