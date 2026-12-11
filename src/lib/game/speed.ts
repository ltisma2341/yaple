import { getDailyPuzzle } from "./puzzle";
import { getState, updateState, type SpeedRun } from "./store";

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

/** Starts a new run: picks a word and starts the clock. */
export function startSpeedRun(): void {
  const { speedRuns } = getState();
  const recent = speedRuns.slice(-10).map((run) => run.word);
  const word = pickSpeedWord([...recent, getDailyPuzzle().answer]);
  updateState((s) => ({ ...s, speedActive: { word, startedAt: Date.now(), guesses: [] } }));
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
