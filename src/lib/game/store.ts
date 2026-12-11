import { useSyncExternalStore } from "react";
import { z } from "zod";

/**
 * All saved player data goes through this module. It keeps data on the device today;
 * replace read/write here to move it to accounts and a backend later.
 */
const STORAGE_KEY = "wordrush:v1";

const gameSchema = z.object({
  puzzleId: z.string(),
  puzzleNumber: z.number(),
  guesses: z.array(z.string()),
  status: z.enum(["playing", "won", "lost"]),
  points: z.number(),
  completedAt: z.string().nullable(),
});

const stateSchema = z.object({
  version: z.literal(1),
  playerName: z.string(),
  games: z.record(z.string(), gameSchema),
});

export type GameRecord = z.infer<typeof gameSchema>;
export type GameStatus = GameRecord["status"];
export type AppState = z.infer<typeof stateSchema>;

export const EMPTY_STATE: AppState = { version: 1, playerName: "", games: {} };

let cache: AppState | null = null;
const listeners = new Set<() => void>();

function read(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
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

export function clearAllData(): void {
  updateState(() => EMPTY_STATE);
}
