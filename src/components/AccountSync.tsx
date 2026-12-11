import { useServerFn } from "@tanstack/react-start";
import { useEffect } from "react";

import { useAuth } from "@/lib/auth";
import { syncDailyResultsFn } from "@/lib/game.functions";
import { mergeDailyResults, useAppState } from "@/lib/game/store";

/**
 * Keeps a signed-in player's Daily Word results in their account: finished games on this device
 * are saved online, and results saved from other devices are added here. Renders nothing.
 */
export function AccountSync() {
  const { user } = useAuth();
  const state = useAppState();
  const sync = useServerFn(syncDailyResultsFn);
  const userId = user?.id;
  const finished = Object.values(state.games).filter((game) => game.status !== "playing");
  const finishedKey = finished
    .map((game) => game.puzzleId)
    .sort()
    .join(",");

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    const games = Object.values(state.games)
      .filter((game) => game.status !== "playing")
      .slice(-400)
      .map((game) => ({ puzzleId: game.puzzleId, guesses: game.guesses }));
    sync({ data: { games } })
      .then((saved) => {
        if (cancelled) return;
        mergeDailyResults(saved.map((result) => ({ ...result })));
      })
      .catch(() => undefined); // Offline or signed out meanwhile: the next finished game tries again.
    return () => {
      cancelled = true;
    };
    // Runs when the account changes or another game is finished, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, finishedKey, sync]);

  return null;
}
