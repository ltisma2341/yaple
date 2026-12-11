import { createFileRoute } from "@tanstack/react-router";
import { Play, Zap } from "lucide-react";

import { Board } from "@/components/game/Board";
import { Keyboard } from "@/components/game/Keyboard";
import { ModeSwitch } from "@/components/game/ModeSwitch";
import { SpeedResultPanel } from "@/components/game/SpeedResultPanel";
import { SpeedTimer } from "@/components/game/SpeedTimer";
import { Button } from "@/components/ui/button";
import { useGameKeys } from "@/hooks/use-game-keys";
import { useSpeedGame } from "@/hooks/use-speed-game";
import {
  MAX_ATTEMPTS,
  SPEED_BASE_SCORE,
  SPEED_SECONDS_PER_POINT,
  SPEED_WRONG_GUESS_PENALTY,
} from "@/lib/game/config";
import { formatElapsed } from "@/lib/game/engine";

const TITLE = "Speed Rush — Yaple";
const DESCRIPTION =
  "Race the clock: solve a five-letter word in six attempts. Faster solves and fewer wrong guesses score more.";

export const Route = createFileRoute("/speed")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SpeedRush,
});

function SpeedRush() {
  const game = useSpeedGame();
  const { addLetter, removeLetter, submit } = game;
  useGameKeys({ addLetter, removeLetter, submit });

  const idle = game.phase === "idle";
  const run = game.finishedRun;

  return (
    <div
      data-testid="speed-game"
      data-ready={game.hydrated}
      data-phase={game.phase}
      className="mx-auto flex h-[calc(100dvh-var(--header-h)-var(--tabbar-h))] max-h-[53rem] min-h-[34rem] w-full max-w-lg flex-col gap-3 px-3 pb-3 pt-3 sm:pb-6"
    >
      <ModeSwitch />

      <div className="flex items-center justify-between gap-3">
        <h1 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
          <span className="truncate">Speed Rush</span>
        </h1>
        <div className="flex shrink-0 items-center gap-4">
          {!idle && (
            <SpeedTimer startedAt={game.startedAt} stoppedMs={run ? run.elapsedMs : null} />
          )}
          <p className="text-sm tabular-nums text-muted-foreground">
            <span className="font-semibold text-foreground">
              {Math.min(game.guesses.length, MAX_ATTEMPTS)}
            </span>
            /{MAX_ATTEMPTS} attempts
          </p>
        </div>
      </div>

      {idle ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <section className="rise-in w-full rounded-2xl border border-border bg-surface/80 p-5 text-center shadow-glow sm:p-7">
            <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-present/15 text-present">
              <Zap className="size-6" />
            </span>
            <h2 className="mt-4 text-2xl font-bold text-foreground">Beat the clock</h2>
            <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
              One five-letter word, {MAX_ATTEMPTS} attempts. The clock starts when you press Start
              and stops when you submit the right word.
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
            <p className="mt-3 text-xs text-muted-foreground">
              A run you don't solve scores 0. Play as often as you like.
            </p>
            <Button
              size="lg"
              className="mt-5 w-full max-w-xs"
              disabled={!game.hydrated}
              onClick={game.start}
            >
              <Play />
              Start
            </Button>
            {game.best && (
              <p className="mt-4 text-sm text-muted-foreground">
                Your best:{" "}
                <span className="font-display font-bold text-foreground">
                  {game.best.points} pts
                </span>
                {game.best.solved && ` in ${formatElapsed(game.best.elapsedMs)}`}
              </p>
            )}
          </section>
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
          isBest={game.best?.id === run.id && run.solved}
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
