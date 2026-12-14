import { useSyncExternalStore } from "react";
import { z } from "zod";

/**
 * All saved player data goes through this module. It keeps data on the device today;
 * replace read/write here to move it to accounts and a backend later.
 */
const STORAGE_KEY = "yaple:v1";
/** Key used before the game was renamed; read once so saved progress carries over. */
const LEGACY_STORAGE_KEY = "wordrush:v1";

const gameSchema = z.object({
  puzzleId: z.string(),
  puzzleNumber: z.number(),
  guesses: z.array(z.string()),
  /** Tile colours for each guess, as the server marked them. Empty in games saved before the server checked guesses. */
  marks: z.array(z.array(z.enum(["correct", "present", "absent"]))).default([]),
  status: z.enum(["playing", "won", "lost"]),
  points: z.number(),
  /** The word, sent by the server only once the game is over. */
  answer: z.string().nullable().default(null),
  completedAt: z.string().nullable(),
});

const speedRunSchema = z.object({
  id: z.string(),
  word: z.string(),
  guesses: z.array(z.string()),
  solved: z.boolean(),
  elapsedMs: z.number(),
  points: z.number(),
  completedAt: z.string(),
});

const speedActiveSchema = z.object({
  word: z.string(),
  /** Epoch milliseconds when the player pressed Start. */
  startedAt: z.number(),
  guesses: z.array(z.string()),
});

const dailySpeedRunSchema = speedRunSchema.extend({
  puzzleId: z.string(),
  puzzleNumber: z.number(),
});
const dailySpeedActiveSchema = speedActiveSchema.extend({
  puzzleId: z.string(),
  puzzleNumber: z.number(),
});

/** Totals for the signed-in player's Speed Rush runs, worked out on the server: no words, no guesses, no per-game list. */
const speedSummarySchema = z.object({
  dailyPlayed: z.number(),
  dailySolved: z.number(),
  dailyPoints: z.number(),
  /** Fastest solved Daily Speed Rush, in milliseconds; null before the first solve. */
  bestDailyTimeMs: z.number().nullable(),
  freeRuns: z.number(),
  bestFreePoints: z.number(),
  /** The best regular run: most points, then the faster time. */
  bestFree: z
    .object({ id: z.string(), points: z.number(), elapsedMs: z.number(), solved: z.boolean() })
    .nullable(),
});

const stateSchema = z.object({
  version: z.literal(1),
  playerName: z.string(),
  games: z.record(z.string(), gameSchema),
  /** Speed Rush totals from the server for the signed-in player; null when signed out. */
  speedSummary: speedSummarySchema.nullable().default(null),
  /** No longer filled: finished runs stay on the server. Kept so older saved data still loads. */
  speedRuns: z.array(speedRunSchema).default([]),
  /** The Speed Rush run in progress, if any. */
  speedActive: speedActiveSchema.nullable().default(null),
  /** No longer filled: see speedRuns. */
  dailySpeedRuns: z.record(z.string(), dailySpeedRunSchema).default({}),
  /** The Daily Speed Rush run in progress, if any. */
  dailySpeedActive: dailySpeedActiveSchema.nullable().default(null),
  /** Test mode only: free runs started before this moment no longer count against today's limit. */
  freeRunsResetAt: z.number().default(0),
});

export type GameRecord = z.infer<typeof gameSchema>;
export type GameStatus = GameRecord["status"];
export type SpeedRun = z.infer<typeof speedRunSchema>;
export type SpeedActive = z.infer<typeof speedActiveSchema>;
export type DailySpeedRun = z.infer<typeof dailySpeedRunSchema>;
export type DailySpeedActive = z.infer<typeof dailySpeedActiveSchema>;
export type SpeedSummary = z.infer<typeof speedSummarySchema>;
export type AppState = z.infer<typeof stateSchema>;

export const EMPTY_STATE: AppState = {
  version: 1,
  playerName: "",
  games: {},
  speedSummary: null,
  speedRuns: [],
  speedActive: null,
  dailySpeedRuns: {},
  dailySpeedActive: null,
  freeRunsResetAt: 0,
};

let cache: AppState | null = null;
const listeners = new Set<() => void>();

function read(): AppState {
  try {
    const raw =
      window.localStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return EMPTY_STATE;
    const parsed = stateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY_STATE;
  } catch {
    return EMPTY_STATE;
  }
}

export function getState(): AppState {
  if (cache === null) cache = read();
  return cache;
}

export function updateState(fn: (state: AppState) => AppState): void {
  cache = fn(getState());
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Storage can be full or blocked; the game still works for this visit.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY) return;
    cache = read();
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

const getServerState = () => EMPTY_STATE;
const noopSubscribe = () => () => undefined;

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getState, getServerState);
}

/** False on the server and during hydration, true once saved data can be shown. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function setPlayerName(name: string): void {
  updateState((s) => ({ ...s, playerName: name.slice(0, 20) }));
}

export function resetPuzzle(puzzleId: string): void {
  updateState((s) => {
    const games = { ...s.games };
    delete games[puzzleId];
    return { ...s, games };
  });
}

/**
 * Saves the signed-in player's Speed Rush totals from the server, or clears them on sign-out.
 * Finished runs themselves are never kept on the device: reviewing them is a Premium feature
 * served by the history page.
 */
export function setSpeedSummary(summary: SpeedSummary | null): void {
  updateState((s) => ({
    ...s,
    speedSummary: summary,
    speedRuns: [],
    dailySpeedRuns: {},
    speedActive: null,
    dailySpeedActive: null,
  }));
}

/** Saves a Daily Word game exactly as the server reported it. */
export function saveDailyGame(game: GameRecord): void {
  updateState((s) => ({ ...s, games: { ...s.games, [game.puzzleId]: game } }));
}

/** True when a saved game is missing the tile colours or the word that only the server can give. */
export function needsServerDetails(game: GameRecord): boolean {
  return (
    game.marks.length !== game.guesses.length || (game.status !== "playing" && game.answer === null)
  );
}

/** Adds daily puzzle results saved in the player's account to this device. */
export function mergeDailyResults(results: GameRecord[]): void {
  if (results.length === 0) return;
  updateState((s) => {
    const games = { ...s.games };
    let changed = false;
    for (const result of results) {
      const local = games[result.puzzleId];
      if (!local || local.status === "playing" || needsServerDetails(local)) {
        games[result.puzzleId] = result;
        changed = true;
      }
    }
    return changed ? { ...s, games } : s;
  });
}

export function clearAllData(): void {
  updateState(() => EMPTY_STATE);
}
