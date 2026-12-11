import type { SpeedRun } from "./store";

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
