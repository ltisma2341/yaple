import { Link } from "@tanstack/react-router";
import { ChartColumn, RotateCcw } from "lucide-react";

import { ShareButton } from "@/components/ShareButton";
import { Button } from "@/components/ui/button";
import { useCountdown } from "@/hooks/use-countdown";
import { MAX_ATTEMPTS, TEST_MODE } from "@/lib/game/config";
import { buildShareText, type LetterMark } from "@/lib/game/engine";

type ResultPanelProps = {
  won: boolean;
  attempts: number;
  points: number;
  answer: string;
  puzzleNumber: number;
  marks: readonly LetterMark[][];
  onReset: () => void;
};

const WIN_TITLES = [
  "Unreal!",
  "Brilliant!",
  "Sharp!",
  "Nicely done!",
  "Got there!",
  "Phew — just in time!",
];

export function ResultPanel({
  won,
  attempts,
  points,
  answer,
  puzzleNumber,
  marks,
  onReset,
}: ResultPanelProps) {
  const countdown = useCountdown();

  return (
    <section
      aria-label="Puzzle result"
      className="rise-in rounded-2xl border border-border bg-surface/80 p-4 shadow-glow backdrop-blur-sm sm:p-5"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
            {won ? `Solved in ${attempts}/${MAX_ATTEMPTS}` : "Out of attempts"}
          </p>
          <h2 className="mt-1 text-2xl font-bold text-foreground">
            {won ? (WIN_TITLES[attempts - 1] ?? "Solved!") : "So close."}
          </h2>
          {!won && (
            <p className="mt-1 text-sm text-muted-foreground">
              The word was{" "}
              <span className="font-display font-bold tracking-widest text-foreground">
                {answer}
              </span>
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p
            className={`font-display text-4xl font-extrabold leading-none ${won ? "text-primary" : "text-muted-foreground"}`}
          >
            {won ? `+${points}` : points}
          </p>
          <p className="mt-1 text-xs uppercase tracking-[0.18em] text-muted-foreground">points</p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between rounded-xl bg-muted/60 px-4 py-2.5 text-sm">
        <span className="text-muted-foreground">Next puzzle in</span>
        <span className="font-display font-semibold tabular-nums text-foreground" role="timer">
          {countdown ?? "--:--:--"}
        </span>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <ShareButton
          size="lg"
          className="px-3"
          getText={() =>
            buildShareText({ puzzleNumber, rows: marks, won, points, url: window.location.origin })
          }
        >
          Share result
        </ShareButton>
        <Button asChild variant="secondary" size="lg" className="px-3">
          <Link to="/statistics">
            <ChartColumn />
            Statistics
          </Link>
        </Button>
      </div>

      {TEST_MODE && (
        <button
          type="button"
          onClick={onReset}
          className="mx-auto mt-3 flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
        >
          <RotateCcw className="size-3" />
          Test mode: play today's puzzle again
        </button>
      )}
    </section>
  );
}
