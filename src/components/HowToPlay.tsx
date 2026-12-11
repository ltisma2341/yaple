import { CircleHelp } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  FREE_SPEED_RUNS_PER_DAY,
  MAX_ATTEMPTS,
  SCORE_BY_ATTEMPT,
  SPEED_BASE_SCORE,
  SPEED_SECONDS_PER_POINT,
  SPEED_WRONG_GUESS_PENALTY,
} from "@/lib/game/config";

const EXAMPLES = [
  { word: "RIVER", index: 0, state: "correct", text: "R is in the word and in the right spot." },
  { word: "CLOUD", index: 2, state: "present", text: "O is in the word, but in a different spot." },
  { word: "MIGHT", index: 3, state: "absent", text: "H is not in the word." },
] as const;

export function HowToPlay() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="How to play">
          <CircleHelp className="size-5!" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl">How to play</DialogTitle>
          <DialogDescription>
            Guess the five-letter word in {MAX_ATTEMPTS} attempts. In Daily Word everyone gets the
            same word each day.
          </DialogDescription>
        </DialogHeader>

        <ul className="space-y-4">
          {EXAMPLES.map((example) => (
            <li key={example.word}>
              <div className="flex gap-1.5" aria-hidden="true">
                {[...example.word].map((letter, i) => (
                  <span
                    key={i}
                    className="tile size-10 text-lg!"
                    data-state={i === example.index ? example.state : "filled"}
                    style={{ animation: "none" }}
                  >
                    {letter}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{example.text}</p>
            </li>
          ))}
        </ul>

        <div>
          <h3 className="text-sm font-semibold text-foreground">Daily Word scoring</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            The faster you solve it, the more points you earn. A missed puzzle scores 0.
          </p>
          <ol className="mt-3 grid grid-cols-6 gap-1.5 text-center">
            {SCORE_BY_ATTEMPT.map((points, i) => (
              <li key={points} className="rounded-lg bg-muted px-1 py-2">
                <span className="block text-[0.65rem] uppercase tracking-wider text-muted-foreground">
                  Try {i + 1}
                </span>
                <span className="font-display text-sm font-bold text-foreground">{points}</span>
              </li>
            ))}
          </ol>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-foreground">Speed Rush scoring</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            A timed race. You start with {SPEED_BASE_SCORE} points, lose 1 for every{" "}
            {SPEED_SECONDS_PER_POINT} seconds on the clock and {SPEED_WRONG_GUESS_PENALTY} for each
            wrong guess. A run you don't solve scores 0. Daily Speed Rush is one run a day on a word
            everyone shares; regular runs use random words, with {FREE_SPEED_RUNS_PER_DAY} free runs
            a day.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
