import { MAX_ATTEMPTS } from "./config";
import { formatElapsed } from "./engine";
import { bestSpeedRun } from "./speed";
import type { AppState } from "./store";

export type LeaderboardEntry = {
  playerId: string;
  name: string;
  points: number;
  detail: string;
  isYou: boolean;
};

/**
 * Leaderboard rows come only from these functions. They hold this device's player today;
 * a real global board replaces their bodies with a backend query and keeps the row shape.
 */
export function getDailyEntries(state: AppState, puzzleId: string): LeaderboardEntry[] {
  const game = state.games[puzzleId];
  if (!game || game.status === "playing") return [];
  return [
    {
      playerId: "local",
      name: state.playerName.trim() || "You",
      points: game.points,
      detail: game.status === "won" ? `Solved in ${game.guesses.length}/6` : "Not solved",
      isYou: true,
    },
  ];
}

export function getAllTimeEntries(state: AppState): LeaderboardEntry[] {
  const completed = Object.values(state.games).filter((g) => g.status !== "playing");
  if (completed.length === 0) return [];
  return [
    {
      playerId: "local",
      name: state.playerName.trim() || "You",
      points: completed.reduce((sum, g) => sum + g.points, 0),
      detail: `${completed.length} ${completed.length === 1 ? "puzzle" : "puzzles"} played`,
      isYou: true,
    },
  ];
}

/** Speed Rush board: each player's best run. Holds this device's player until a backend provides the rest. */
export function getSpeedEntries(state: AppState): LeaderboardEntry[] {
  const best = bestSpeedRun(state.speedRuns);
  if (!best) return [];
  const runs = `${state.speedRuns.length} ${state.speedRuns.length === 1 ? "run" : "runs"}`;
  return [
    {
      playerId: "local",
      name: state.playerName.trim() || "You",
      points: best.points,
      detail: best.solved
        ? `Best run: ${formatElapsed(best.elapsedMs)} · ${best.guesses.length}/${MAX_ATTEMPTS} attempts · ${runs}`
        : `No solve yet · ${runs}`,
      isYou: true,
    },
  ];
}

/** Daily Speed Rush board for one day: everyone plays the same word once. */
export function getDailySpeedEntries(state: AppState, puzzleId: string): LeaderboardEntry[] {
  const run = state.dailySpeedRuns[puzzleId];
  if (!run) return [];
  return [
    {
      playerId: "local",
      name: state.playerName.trim() || "You",
      points: run.points,
      detail: run.solved
        ? `${formatElapsed(run.elapsedMs)} · ${run.guesses.length}/${MAX_ATTEMPTS} attempts`
        : "Not solved",
      isYou: true,
    },
  ];
}

/** Daily Speed Rush points added up over every day played. */
export function getDailySpeedAllTimeEntries(state: AppState): LeaderboardEntry[] {
  const runs = Object.values(state.dailySpeedRuns);
  if (runs.length === 0) return [];
  return [
    {
      playerId: "local",
      name: state.playerName.trim() || "You",
      points: runs.reduce((sum, run) => sum + run.points, 0),
      detail: `${runs.length} daily ${runs.length === 1 ? "run" : "runs"} played`,
      isYou: true,
    },
  ];
}
