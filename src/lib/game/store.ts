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
  status: z.enum(["playing", "won", "lost"]),
  points: z.number(),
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

const stateSchema = z.object({
  version: z.literal(1),
  playerName: z.string(),
  games: z.record(z.string(), gameSchema),
  /** Finished Speed Rush runs, oldest first. */
  speedRuns: z.array(speedRunSchema).default([]),
  /** The Speed Rush run in progress, if any. */
  speedActive: speedActiveSchema.nullable().default(null),
  /** Finished Daily Speed Rush runs by puzzle id: one per day. */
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
export type AppState = z.infer<typeof stateSchema>;

export const EMPTY_STATE: AppState = {
  version: 1,
  playerName: "",
  games: {},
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
 * Replaces the saved Speed Rush runs with the signed-in player's runs from the server.
 * The server is the source of truth; this copy only feeds the boards and statistics.
 */
export function setSpeedHistory(regular: SpeedRun[], daily: DailySpeedRun[]): void {
  updateState((s) => ({
    ...s,
    speedRuns: regular,
    dailySpeedRuns: Object.fromEntries(daily.map((run) => [run.puzzleId, run])),
    speedActive: null,
    dailySpeedActive: null,
  }));
}

/** Adds daily puzzle results saved in the player's account to this device. */
export function mergeDailyResults(results: GameRecord[]): void {
  if (results.length === 0) return;
  updateState((s) => {
    const games = { ...s.games };
    let changed = false;
    for (const result of results) {
      const local = games[result.puzzleId];
      if (!local || local.status === "playing") {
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
