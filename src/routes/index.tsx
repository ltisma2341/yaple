import { createFileRoute } from "@tanstack/react-router";

import { Board } from "@/components/game/Board";
import { DailyPlayerStats } from "@/components/game/DailyPlayerStats";
import { Keyboard } from "@/components/game/Keyboard";
import { ModeSwitch } from "@/components/game/ModeSwitch";
import { ResultPanel } from "@/components/game/ResultPanel";
import { useGameKeys } from "@/hooks/use-game-keys";
import { useDailyGame } from "@/hooks/use-daily-game";
import { MAX_ATTEMPTS, TEST_MODE } from "@/lib/game/config";
import { resetPuzzle } from "@/lib/game/store";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Yaple — Today's Daily Word Puzzle" },
      {
        name: "description",
        content:
          "Guess today's five-letter word in six attempts. The fewer tries you need, the more points you score.",
      },
      { property: "og:title", content: "Yaple — Today's Daily Word Puzzle" },
      {
        property: "og:description",
        content:
          "Guess today's five-letter word in six attempts. The fewer tries you need, the more points you score.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DailyGame,
});

function DailyGame() {
  const game = useDailyGame();
  const { addLetter, removeLetter, submit } = game;

  useGameKeys({ addLetter, removeLetter, submit });

  const attemptsUsed = game.guesses.length;

  return (
    <>
      <div
        data-testid="game"
        data-ready={game.hydrated}
        className="mx-auto flex h-[calc(100dvh-var(--header-h)-var(--tabbar-h))] max-h-[53rem] min-h-[34rem] w-full max-w-lg flex-col gap-3 px-3 pb-3 pt-3 sm:pb-6"
      >
        <ModeSwitch />

        <div className="flex items-center justify-between gap-3">
          <h1 className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
            <span className="truncate">Daily puzzle #{game.puzzle.number}</span>
            {TEST_MODE && (
              <span className="shrink-0 rounded-full border border-present/40 px-2 py-0.5 font-sans text-[0.65rem] font-medium uppercase tracking-wider text-present">
                Test word
              </span>
            )}
          </h1>
          <p className="shrink-0 text-sm tabular-nums text-muted-foreground">
            <span className="font-semibold text-foreground">
              {Math.min(attemptsUsed, MAX_ATTEMPTS)}
            </span>
            /{MAX_ATTEMPTS} attempts
          </p>
        </div>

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

        {game.finished ? (
          <ResultPanel
            won={game.status === "won"}
            attempts={attemptsUsed}
            points={game.points}
            answer={game.puzzle.answer}
            puzzleNumber={game.puzzle.number}
            marks={game.marks}
            onReset={() => {
              resetPuzzle(game.puzzle.id);
              game.reset();
            }}
          />
        ) : (
          <Keyboard
            statuses={game.statuses}
            disabled={!game.hydrated}
            onLetter={addLetter}
            onEnter={() => void submit()}
            onBackspace={removeLetter}
          />
        )}
      </div>
      {game.finished && (
        <div className="mx-auto w-full max-w-lg px-3 pb-8">
          <DailyPlayerStats
            puzzleId={game.puzzle.id}
            puzzleNumber={game.puzzle.number}
            ownAttempts={game.status === "won" ? attemptsUsed : null}
          />
        </div>
      )}
    </>
  );
}
