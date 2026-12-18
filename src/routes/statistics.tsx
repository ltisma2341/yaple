import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronRight, Trash2 } from "lucide-react";

import { Page, PageHeader } from "@/components/AppShell";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { MAX_ATTEMPTS } from "@/lib/game/config";
import { formatPuzzleDate, getDailyPuzzle } from "@/lib/game/puzzle";
import { formatElapsed } from "@/lib/game/engine";
import { EMPTY_SPEED_SUMMARY, computeStats } from "@/lib/game/stats";
import { clearAllData, useAppState } from "@/lib/game/store";
import { useAuth } from "@/lib/auth";

const DESCRIPTION =
  "Your Yaple record: puzzles played, win rate, streaks, points and guess distribution.";

export const Route = createFileRoute("/statistics")({
  head: () => ({
    meta: [
      { title: "Statistics — Yaple" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Statistics — Yaple" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Statistics,
});

function Statistics() {
  const state = useAppState();
  const signedIn = useAuth().status === "signedIn";
  const puzzle = getDailyPuzzle();
  const stats = computeStats(Object.values(state.games), puzzle.number);
  const maxBar = Math.max(1, ...stats.distribution, stats.losses);

  const cards = [
    { label: "Total points", value: stats.totalPoints, accent: true },
    { label: "Played", value: stats.played },
    { label: "Win rate", value: `${stats.winRate}%` },
    { label: "Current streak", value: stats.currentStreak },
    { label: "Best streak", value: stats.bestStreak },
    { label: "Avg. points", value: stats.averagePoints },
  ];

  const speed = state.speedSummary ?? EMPTY_SPEED_SUMMARY;
  const speedCards = [
    { label: "Daily runs", value: speed.dailyPlayed },
    { label: "Daily solved", value: speed.dailySolved },
    { label: "Daily points", value: speed.dailyPoints, accent: true },
    {
      label: "Best daily time",
      value: speed.bestDailyTimeMs === null ? "–" : formatElapsed(speed.bestDailyTimeMs),
    },
    { label: "Regular runs", value: speed.freeRuns },
    { label: "Best regular run", value: speed.bestFreePoints },
  ];

  const bars = [
    ...stats.distribution.map((count, i) => ({ label: String(i + 1), count, missed: false })),
    { label: "X", count: stats.losses, missed: true },
  ];

  return (
    <Page>
      <PageHeader eyebrow="Your record" title="Statistics">
        {signedIn ? "Saved to your account." : "Saved on this device."}
      </PageHeader>

      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.label} className="rounded-2xl border border-border bg-surface/70 p-4">
            <dt className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
              {card.label}
            </dt>
            <dd
              className={`mt-2 font-display text-3xl font-bold tabular-nums ${card.accent ? "text-primary" : "text-foreground"}`}
            >
              {card.value}
            </dd>
          </div>
        ))}
      </dl>

      <Link
        to="/history"
        className="mt-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border border-present/30 bg-surface/70 p-4 transition-colors hover:border-present/60"
      >
        <span className="min-w-0">
          <span className="block font-semibold text-foreground">History & insights</span>
          <span className="block text-sm text-muted-foreground">
            Every game, performance charts, records and your activity calendar — with Premium.
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-present" aria-hidden="true" />
      </Link>

      <section className="mt-6 rounded-2xl border border-border bg-surface/70 p-5">
        <h2 className="text-lg font-semibold text-foreground">Guess distribution</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          How many attempts your solves took. X counts missed puzzles.
        </p>
        <ul className="mt-4 space-y-2">
          {bars.map((bar) => (
            <li
              key={bar.label}
              className="grid grid-cols-[1.25rem_minmax(0,1fr)] items-center gap-3"
            >
              <span className="font-display text-sm font-semibold text-muted-foreground">
                {bar.label}
              </span>
              <div className="h-7 rounded-md bg-muted/60">
                <div
                  className={`flex h-full min-w-8 items-center justify-end rounded-md px-2 text-xs font-bold transition-[width] duration-500 ${
                    bar.count === 0
                      ? "text-muted-foreground"
                      : bar.missed
                        ? "bg-absent text-absent-foreground"
                        : "bg-correct text-correct-foreground"
                  }`}
                  style={{
                    width:
                      bar.count === 0 ? undefined : `${Math.max(8, (bar.count / maxBar) * 100)}%`,
                  }}
                  aria-label={`${bar.missed ? "Missed" : `Solved in ${bar.label} of ${MAX_ATTEMPTS}`}: ${bar.count}`}
                >
                  {bar.count}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-surface/70 p-5">
        <h2 className="text-lg font-semibold text-foreground">Recent daily puzzles</h2>
        {stats.recent.length === 0 ? (
          <div className="mt-4 flex flex-col items-start gap-4">
            <p className="text-sm text-muted-foreground">
              Nothing here yet. Your finished puzzles will be listed here.
            </p>
            <Button asChild size="lg">
              <Link to="/">Play today's puzzle</Link>
            </Button>
          </div>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {stats.recent.map((game) => (
              <li
                key={game.puzzleId}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">
                    Puzzle #{game.puzzleNumber}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {formatPuzzleDate(game.puzzleId)} ·{" "}
                    {game.status === "won"
                      ? `Solved in ${game.guesses.length}/${MAX_ATTEMPTS}`
                      : "Not solved"}
                  </p>
                </div>
                <p
                  className={`font-display text-lg font-bold tabular-nums ${game.status === "won" ? "text-primary" : "text-muted-foreground"}`}
                >
                  {game.status === "won" ? `+${game.points}` : "0"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-border bg-surface/70 p-5">
        <h2 className="text-lg font-semibold text-foreground">Speed Rush</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Your timed runs: the daily race and regular runs.
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {speedCards.map((card) => (
            <div key={card.label} className="rounded-xl bg-muted/60 px-3 py-2.5">
              <dt className="text-xs text-muted-foreground">{card.label}</dt>
              <dd
                className={`mt-0.5 font-display text-xl font-bold tabular-nums ${card.accent ? "text-primary" : "text-foreground"}`}
              >
                {card.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {(Object.keys(state.games).length > 0 || speed.dailyPlayed > 0 || speed.freeRuns > 0) && (
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" className="mt-6 text-muted-foreground">
              <Trash2 />
              Clear my saved progress
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Clear all saved progress?</AlertDialogTitle>
              <AlertDialogDescription>
                This removes every result, your points, streaks and display name from this device.
                It can't be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Keep my progress</AlertDialogCancel>
              <AlertDialogAction onClick={clearAllData}>Clear everything</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Page>
  );
}
