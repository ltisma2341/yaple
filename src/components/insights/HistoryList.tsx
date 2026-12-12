import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { MAX_ATTEMPTS } from "@/lib/game/config";
import { evaluateGuess, formatElapsed, type LetterMark } from "@/lib/game/engine";
import { MODE_LABEL, type HistoryGame } from "@/lib/game/insights";
import { formatPuzzleDate } from "@/lib/game/puzzle";

const PAGE = 20;
const MARK_CLASS: Record<LetterMark, string> = {
  correct: "bg-correct text-correct-foreground",
  present: "bg-present text-present-foreground",
  absent: "bg-absent text-absent-foreground",
};

/** The guesses of a finished game with their colours, for reviewing it later. */
function GuessReview({ game }: { game: HistoryGame }) {
  return (
    <ol className="space-y-1 pb-4" aria-label={`Guesses for ${game.word}`}>
      {game.guesses.map((guess, row) => {
        const marks = evaluateGuess(guess, game.word);
        return (
          <li key={row} className="flex gap-1" aria-label={`Guess ${row + 1}: ${guess}`}>
            {[...guess].map((letter, col) => (
              <span
                key={col}
                aria-hidden="true"
                className={`flex size-8 items-center justify-center rounded-md font-display text-sm font-bold ${MARK_CLASS[marks[col] ?? "absent"]}`}
              >
                {letter}
              </span>
            ))}
          </li>
        );
      })}
    </ol>
  );
}

export function HistoryList({ games, empty }: { games: readonly HistoryGame[]; empty: string }) {
  const [shown, setShown] = useState(PAGE);
  if (games.length === 0) return <p className="mt-3 text-sm text-muted-foreground">{empty}</p>;

  return (
    <>
      <ul className="mt-2 divide-y divide-border">
        {games.slice(0, shown).map((game) => (
          <li key={game.id}>
            <details className="group">
              <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-3 [&::-webkit-details-marker]:hidden">
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">
                    <span className="font-display tracking-wider">{game.word}</span>
                    <span className="text-muted-foreground"> · {MODE_LABEL[game.mode]}</span>
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {formatPuzzleDate(game.date)} ·{" "}
                    {game.solved
                      ? `Solved in ${game.guesses.length}/${MAX_ATTEMPTS}`
                      : "Not solved"}
                    {game.elapsedMs !== null && ` · ${formatElapsed(game.elapsedMs)}`}
                  </p>
                </div>
                <p
                  className={`font-display text-lg font-bold tabular-nums ${game.solved ? "text-primary" : "text-muted-foreground"}`}
                >
                  {game.solved ? `+${game.points}` : "0"}
                </p>
                <ChevronDown
                  className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <GuessReview game={game} />
            </details>
          </li>
        ))}
      </ul>
      {games.length > shown && (
        <Button variant="secondary" className="mt-3 w-full" onClick={() => setShown(shown + PAGE)}>
          Show more ({games.length - shown} left)
        </Button>
      )}
    </>
  );
}
