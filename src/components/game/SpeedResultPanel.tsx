import { Link } from "@tanstack/react-router";
import { RotateCcw, Trophy } from "lucide-react";

import { ShareButton } from "@/components/ShareButton";
import { Button } from "@/components/ui/button";
import { MAX_ATTEMPTS, SPEED_BASE_SCORE } from "@/lib/game/config";
import { formatElapsed, speedPenalties } from "@/lib/game/engine";
import type { SpeedRun } from "@/lib/game/store";

type SpeedResultPanelProps = {
  run: SpeedRun;
  /** True when this run is the player's best so far. */
  isBest: boolean;
  onPlayAgain: () => void;
};

export function SpeedResultPanel({ run, isBest, onPlayAgain }: SpeedResultPanelProps) {
  const wrong = run.solved ? run.guesses.length - 1 : run.guesses.length;
  const penalties = speedPenalties(run.elapsedMs, wrong);

  return (
    <section
      aria-label="Speed Rush result"
      className="rise-in rounded-2xl border border-border bg-surface/80 p-4 shadow-glow backdrop-blur-sm sm:p-5"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {run.solved ? (isBest ? "New personal best" : "Solved") : "Out of attempts"}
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

      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-muted/60 px-4 py-2.5">
          <dt className="text-xs text-muted-foreground">Time</dt>
          <dd className="font-display font-semibold tabular-nums text-foreground">
            {formatElapsed(run.elapsedMs)}
          </dd>
        </div>
        <div className="rounded-xl bg-muted/60 px-4 py-2.5">
          <dt className="text-xs text-muted-foreground">Attempts</dt>
          <dd className="font-display font-semibold tabular-nums text-foreground">
            {run.solved ? run.guesses.length : "X"}/{MAX_ATTEMPTS}
          </dd>
        </div>
      </dl>

      {run.solved && (
        <p className="mt-3 text-center text-xs tabular-nums text-muted-foreground">
          {SPEED_BASE_SCORE} start − {penalties.time} for time − {penalties.guesses} for wrong
          guesses
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button size="lg" className="px-3" onClick={onPlayAgain}>
          <RotateCcw />
          Play again
        </Button>
        <Button asChild variant="secondary" size="lg" className="px-3">
          <Link to="/leaderboard" search={{ mode: "speed" }}>
            <Trophy />
            Leaderboard
          </Link>
        </Button>
      </div>
      <ShareButton
        variant="ghost"
        className="mt-2 w-full text-muted-foreground"
        getText={() =>
          `Yaple Speed Rush · ${run.solved ? `${formatElapsed(run.elapsedMs)} · ${run.guesses.length}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`} · ${run.points} pts\n\n${window.location.origin}/speed`
        }
      >
        Share this run
      </ShareButton>
    </section>
  );
}
