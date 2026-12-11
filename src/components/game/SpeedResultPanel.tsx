import { Link } from "@tanstack/react-router";
import { RotateCcw, Trophy } from "lucide-react";

import { ShareButton } from "@/components/ShareButton";
import { Button } from "@/components/ui/button";
import { useCountdown } from "@/hooks/use-countdown";
import {
  FREE_SPEED_RUNS_PER_DAY,
  MAX_ATTEMPTS,
  SPEED_BASE_SCORE,
  TEST_MODE,
} from "@/lib/game/config";
import { formatElapsed, speedPenalties } from "@/lib/game/engine";
import type { SpeedRun } from "@/lib/game/store";

type SpeedResultPanelProps = {
  run: SpeedRun;
  kind: "daily" | "free";
  puzzleNumber: number;
  /** True when this regular run is the player's best so far. */
  isBest: boolean;
  /** Regular runs left today; null when not limited. */
  runsLeft: number | null;
  onPlayAgain: () => void;
  /** Test mode: play the daily run again, or get today's free runs back. */
  onReset: () => void;
};

export function SpeedResultPanel({
  run,
  kind,
  puzzleNumber,
  isBest,
  runsLeft,
  onPlayAgain,
  onReset,
}: SpeedResultPanelProps) {
  const countdown = useCountdown();
  const daily = kind === "daily";
  const wrong = run.solved ? run.guesses.length - 1 : run.guesses.length;
  const penalties = speedPenalties(run.elapsedMs, wrong);
  const outOfRuns = !daily && runsLeft === 0;
  const result = run.solved
    ? `${formatElapsed(run.elapsedMs)} · ${run.guesses.length}/${MAX_ATTEMPTS}`
    : `X/${MAX_ATTEMPTS}`;
  const shareText = () =>
    daily
      ? `Yaple Daily Speed Rush #${puzzleNumber} · ${result} · ${run.points} pts\n\n${window.location.origin}/daily-speed`
      : `Yaple Speed Rush · ${result} · ${run.points} pts\n\n${window.location.origin}/speed`;

  return (
    <section
      aria-label="Speed Rush result"
      className="rise-in rounded-2xl border border-border bg-surface/80 p-4 shadow-glow backdrop-blur-sm sm:p-5"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {daily
              ? `Daily Speed Rush #${puzzleNumber}`
              : run.solved
                ? isBest
                  ? "New personal best"
                  : "Solved"
                : "Out of attempts"}
          </p>
          <h2 className="mt-1 text-2xl font-bold text-foreground">
            {run.solved ? "Rush complete!" : "Not this time."}
          </h2>
          {!run.solved && (
            <p className="mt-1 text-sm text-muted-foreground">
              The word was{" "}
              <span className="font-display font-bold tracking-widest text-foreground">
                {run.word}
              </span>
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p
            data-testid="speed-points"
            className={`font-display text-4xl font-extrabold leading-none ${run.solved ? "text-primary" : "text-muted-foreground"}`}
          >
            {run.points}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">points</p>
        </div>
      </div>

      <dl className={`mt-4 grid gap-2 text-sm ${daily ? "grid-cols-3" : "grid-cols-2"}`}>
        <div className="rounded-xl bg-muted/60 px-3 py-2.5">
          <dt className="text-xs text-muted-foreground">Time</dt>
          <dd className="font-display font-semibold tabular-nums text-foreground">
            {formatElapsed(run.elapsedMs)}
          </dd>
        </div>
        <div className="rounded-xl bg-muted/60 px-3 py-2.5">
          <dt className="text-xs text-muted-foreground">Attempts</dt>
          <dd className="font-display font-semibold tabular-nums text-foreground">
            {run.solved ? run.guesses.length : "X"}/{MAX_ATTEMPTS}
          </dd>
        </div>
        {daily && (
          <div className="rounded-xl bg-muted/60 px-3 py-2.5">
            <dt className="truncate text-xs text-muted-foreground">Next word in</dt>
            <dd className="font-display font-semibold tabular-nums text-foreground" role="timer">
              {countdown ?? "--:--:--"}
            </dd>
          </div>
        )}
      </dl>

      {run.solved && (
        <p className="mt-3 text-center text-xs tabular-nums text-muted-foreground">
          {SPEED_BASE_SCORE} start − {penalties.time} for time − {penalties.guesses} for wrong
          guesses
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        {daily ? (
          <ShareButton size="lg" className="px-3" getText={shareText}>
            Share result
          </ShareButton>
        ) : (
          <Button size="lg" className="px-3" disabled={outOfRuns} onClick={onPlayAgain}>
            <RotateCcw />
            Play again
          </Button>
        )}
        <Button asChild variant="secondary" size="lg" className="px-3">
          <Link to="/leaderboard" search={{ mode: "speed" }}>
            <Trophy />
            Leaderboard
          </Link>
        </Button>
      </div>

      {daily ? (
        <p className="mt-3 text-center text-sm text-muted-foreground">
          One daily run per day.{" "}
          <Link to="/speed" className="font-medium text-foreground underline underline-offset-4">
            Keep going with regular runs
          </Link>
        </p>
      ) : (
        <>
          {runsLeft !== null && (
            <p
              data-testid="runs-left"
              className={`mt-3 text-center text-sm ${outOfRuns ? "text-present" : "text-muted-foreground"}`}
            >
              {outOfRuns
                ? `That was your last free run today. New runs in ${countdown ?? "--:--:--"}.`
                : `${runsLeft} of ${FREE_SPEED_RUNS_PER_DAY} free runs left today`}
            </p>
          )}
          <ShareButton
            variant="ghost"
            className="mt-1 w-full text-muted-foreground"
            getText={shareText}
          >
            Share this run
          </ShareButton>
        </>
      )}

      {TEST_MODE && (daily || outOfRuns) && (
        <button
          type="button"
          onClick={onReset}
          className="mx-auto mt-2 flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <RotateCcw className="size-3" />
          {daily ? "Test mode: play today's daily run again" : "Test mode: reset today's free runs"}
        </button>
      )}
    </section>
  );
}
