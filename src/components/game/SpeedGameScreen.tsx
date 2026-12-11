import { Link } from "@tanstack/react-router";
import { Crown, Lock, LogIn, Play, Zap } from "lucide-react";

import { Board } from "@/components/game/Board";
import { Keyboard } from "@/components/game/Keyboard";
import { ModeSwitch } from "@/components/game/ModeSwitch";
import { SpeedResultPanel } from "@/components/game/SpeedResultPanel";
import { SpeedTimer } from "@/components/game/SpeedTimer";
import { Button } from "@/components/ui/button";
import { useCountdown } from "@/hooks/use-countdown";
import { useGameKeys } from "@/hooks/use-game-keys";
import { useSpeedGame, type SpeedKind } from "@/hooks/use-speed-game";
import {
  FREE_SPEED_RUNS_PER_DAY,
  MAX_ATTEMPTS,
  SPEED_BASE_SCORE,
  SPEED_SECONDS_PER_POINT,
  SPEED_WRONG_GUESS_PENALTY,
} from "@/lib/game/config";
import { formatElapsed } from "@/lib/game/engine";

/** The Speed Rush play screen, for today's daily run or for regular runs. */
export function SpeedGameScreen({ kind }: { kind: SpeedKind }) {
  const game = useSpeedGame(kind);
  const { addLetter, removeLetter, submit } = game;
  useGameKeys({ addLetter, removeLetter, submit });

  const daily = kind === "daily";
  const idle = game.phase === "idle";
  const run = game.finishedRun;
  const outOfRuns = !daily && game.runsLeft === 0;

  return (
    <div
      data-testid="speed-game"
      data-ready={game.account !== "loading"}
      data-phase={game.phase}
      className="mx-auto flex h-[calc(100dvh-var(--header-h)-var(--tabbar-h))] max-h-[53rem] min-h-[34rem] w-full max-w-lg flex-col gap-3 px-3 pb-3 pt-3 sm:pb-6"
    >
      <ModeSwitch />

      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-sm font-semibold text-foreground">
          {daily ? `Daily Speed Rush #${game.puzzle.number}` : "Speed Rush"}
        </h1>
        <div className="flex shrink-0 items-center gap-3">
          {!idle && (
            <SpeedTimer startedAt={game.startedAt} stoppedMs={run ? run.elapsedMs : null} />
          )}
          <p className="truncate text-sm tabular-nums text-muted-foreground">
            <span className="font-semibold text-foreground">
              {Math.min(game.guesses.length, MAX_ATTEMPTS)}
            </span>
            /{MAX_ATTEMPTS} attempts
          </p>
        </div>
      </div>

      {idle ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          {game.account === "signedOut" ? (
            <SignInPrompt kind={kind} />
          ) : game.account === "loading" ? (
            <p className="text-sm text-muted-foreground" role="status">
              {game.failed ? (
                <>
                  Couldn't load your runs.{" "}
                  <button
                    type="button"
                    className="cursor-pointer font-medium text-foreground underline underline-offset-4"
                    onClick={game.retry}
                  >
                    Try again
                  </button>
                </>
              ) : (
                "Loading your runs…"
              )}
            </p>
          ) : outOfRuns ? (
            <OutOfRuns dailyDone={game.dailyDone} />
          ) : (
            <section className="rise-in w-full rounded-2xl border border-border bg-surface/80 p-5 text-center shadow-glow sm:p-7">
              <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-present/15 text-present">
                <Zap className="size-6" />
              </span>
              <p className="mt-4 text-xs font-medium uppercase tracking-[0.18em] text-primary">
                {daily ? `Daily Speed Rush #${game.puzzle.number}` : "Regular Speed Rush"}
              </p>
              <h2 className="mt-1 text-2xl font-bold text-foreground">
                {daily ? "Today's race" : "Beat the clock"}
              </h2>
              <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
                {daily
                  ? `Everyone races the same five-letter word today, and you get one run. The clock starts when you press Start and stops when you submit the right word.`
                  : `A random five-letter word, ${MAX_ATTEMPTS} attempts. The clock starts when you press Start and stops when you submit the right word.`}
              </p>
              <ul className="mx-auto mt-4 grid max-w-sm grid-cols-3 gap-2 text-center">
                <li className="rounded-xl bg-muted/60 px-2 py-2.5">
                  <span className="block font-display text-lg font-bold text-foreground">
                    {SPEED_BASE_SCORE}
                  </span>
                  <span className="text-xs text-muted-foreground">points to start</span>
                </li>
                <li className="rounded-xl bg-muted/60 px-2 py-2.5">
                  <span className="block font-display text-lg font-bold text-foreground">−1</span>
                  <span className="text-xs text-muted-foreground">
                    every {SPEED_SECONDS_PER_POINT} seconds
                  </span>
                </li>
                <li className="rounded-xl bg-muted/60 px-2 py-2.5">
                  <span className="block font-display text-lg font-bold text-foreground">
                    −{SPEED_WRONG_GUESS_PENALTY}
                  </span>
                  <span className="text-xs text-muted-foreground">per wrong guess</span>
                </li>
              </ul>
              <Button
                size="lg"
                className="mt-5 w-full max-w-xs"
                disabled={!game.hydrated}
                onClick={game.start}
              >
                <Play />
                Start
              </Button>
              {daily ? (
                <p className="mt-4 text-sm text-muted-foreground">
                  A run you don't solve scores 0. One run per day.
                </p>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  {game.runsLeft !== null && (
                    <span data-testid="runs-left">
                      <span className="font-semibold text-foreground">{game.runsLeft}</span> of{" "}
                      {FREE_SPEED_RUNS_PER_DAY} free runs left today
                    </span>
                  )}
                  {game.best && (
                    <>
                      {game.runsLeft !== null && " · "}
                      Best:{" "}
                      <span className="font-display font-bold text-foreground">
                        {game.best.points} pts
                      </span>
                      {game.best.solved && ` in ${formatElapsed(game.best.elapsedMs)}`}
                    </>
                  )}
                </p>
              )}
            </section>
          )}
        </div>
      ) : (
        <div className="board-area relative flex min-h-0 flex-1 items-center justify-center">
          <div
            className="pointer-events-none absolute inset-x-0 top-2 z-10 flex justify-center"
            role="status"
            aria-live="assertive"
          >
            {game.notice && (
              <span
                key={game.notice.id}
                className="rise-in rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background shadow-lg"
              >
                {game.notice.text}
              </span>
            )}
          </div>
          <Board
            guesses={game.guesses}
            marks={game.marks}
            current={game.current}
            revealingRow={game.revealingRow}
            winRow={game.winRow}
            shakeNonce={game.shakeNonce}
          />
        </div>
      )}

      {idle ? null : game.showResult && run ? (
        <SpeedResultPanel
          run={run}
          kind={kind}
          puzzleNumber={game.puzzle.number}
          isBest={!daily && game.best?.id === run.id && run.solved}
          runsLeft={game.runsLeft}
          onPlayAgain={game.start}
        />
      ) : (
        <Keyboard
          statuses={game.statuses}
          disabled={game.phase !== "playing"}
          onLetter={addLetter}
          onEnter={() => void submit()}
          onBackspace={removeLetter}
        />
      )}
    </div>
  );
}

function SignInPrompt({ kind }: { kind: SpeedKind }) {
  return (
    <section
      data-testid="speed-sign-in"
      className="rise-in w-full rounded-2xl border border-border bg-surface/80 p-5 text-center shadow-glow sm:p-7"
    >
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-present/15 text-present">
        <Zap className="size-6" />
      </span>
      <h2 className="mt-4 text-2xl font-bold text-foreground">Sign in to play Speed Rush</h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
        Speed Rush runs are timed and scored on the game server, so they need a free account. Your
        runs then follow you to every device. Daily Word stays open to everyone.
      </p>
      <Button asChild size="lg" className="mt-5 w-full max-w-xs">
        <Link to="/auth" search={{ redirect: kind === "daily" ? "/daily-speed" : "/speed" }}>
          <LogIn />
          Sign in or create an account
        </Link>
      </Button>
    </section>
  );
}

function OutOfRuns({ dailyDone }: { dailyDone: boolean }) {
  const countdown = useCountdown();
  return (
    <section
      data-testid="out-of-runs"
      className="rise-in w-full rounded-2xl border border-border bg-surface/80 p-5 text-center shadow-glow sm:p-7"
    >
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
        <Lock className="size-6" />
      </span>
      <h2 className="mt-4 text-2xl font-bold text-foreground">
        That's today's {FREE_SPEED_RUNS_PER_DAY} free runs
      </h2>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
        Free players get {FREE_SPEED_RUNS_PER_DAY} regular Speed Rush runs a day. Premium players
        can keep practising without a limit.
      </p>
      <div className="mx-auto mt-4 flex max-w-xs items-center justify-between rounded-xl bg-muted/60 px-4 py-2.5 text-sm">
        <span className="text-muted-foreground">New free runs in</span>
        <span className="font-display font-semibold tabular-nums text-foreground" role="timer">
          {countdown ?? "--:--:--"}
        </span>
      </div>
      <Button asChild size="lg" className="mt-5 w-full max-w-xs">
        <Link to="/premium">
          <Crown />
          See Premium
        </Link>
      </Button>
      {!dailyDone && (
        <Button asChild size="lg" variant="secondary" className="mt-2 w-full max-w-xs">
          <Link to="/daily-speed">
            <Zap />
            Play today's Daily Speed Rush
          </Link>
        </Button>
      )}
    </section>
  );
}
