/** The player's best run: most points, then the faster time. */
export function bestSpeedRun<T extends { points: number; elapsedMs: number }>(
  runs: readonly T[],
): T | null {
  let best: T | null = null;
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
