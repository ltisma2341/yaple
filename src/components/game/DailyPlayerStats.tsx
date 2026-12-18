import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Users } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { getDailyCountsFn } from "@/lib/game.functions";
import { MAX_ATTEMPTS, MIN_RESULTS_FOR_STATS } from "@/lib/game/config";
import {
  betterThanPercent,
  getDailyResults,
  percentOf,
  summarizeResults,
  type DailySummary,
} from "@/lib/game/community";

type DailyPlayerStatsProps = {
  puzzleId: string;
  puzzleNumber: number;
  /** The attempt the player solved on, or null when they missed the word. */
  ownAttempts: number | null;
};

/** How everyone did on today's word. Shown after the player's own game is finished. */
export function DailyPlayerStats({ puzzleId, puzzleNumber, ownAttempts }: DailyPlayerStatsProps) {
  const auth = useAuth();
  const fetchCounts = useServerFn(getDailyCountsFn);
  const query = useQuery({
    queryKey: ["daily-summary", puzzleId],
    queryFn: () => fetchCounts({ data: { puzzleId } }),
    staleTime: 60_000,
  });
  const summary = summarizeResults(getDailyResults(query.data?.counts ?? []));
  const total = query.data?.total ?? 0;
  const games = `${total} completed ${total === 1 ? "game" : "games"}`;

  return (
    <section
      aria-label="Today's player statistics"
      data-testid="daily-player-stats"
      className="rise-in rounded-2xl border border-border bg-surface/70 p-5"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-primary">
            Puzzle #{puzzleNumber}
          </p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">How players did today</h2>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-xs font-medium tabular-nums text-muted-foreground">
          <Users className="size-3.5" />
          {games}
        </span>
      </div>

      {query.isPending ? (
        <p className="mt-4 text-sm text-muted-foreground">Loading today's results…</p>
      ) : query.isError ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Today's results couldn't be loaded. They'll be back when you reopen this page.
        </p>
      ) : total < MIN_RESULTS_FOR_STATS ? (
        <div className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center">
          <p className="font-semibold text-foreground">Statistics aren't available yet</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
            They appear once at least {MIN_RESULTS_FOR_STATS} signed-in players have finished
            today's puzzle. So far there {total === 1 ? "is" : "are"} {games}.
          </p>
          {auth.status === "signedOut" && (
            <p className="mx-auto mt-3 max-w-sm text-xs text-present">
              Sign in to have your own result counted.
            </p>
          )}
        </div>
      ) : (
        <PlayerStatsChart summary={summary} ownAttempts={ownAttempts} />
      )}
    </section>
  );
}

export function PlayerStatsChart({
  summary,
  ownAttempts,
}: {
  summary: DailySummary;
  ownAttempts: number | null;
}) {
  const bars = [
    ...summary.distribution.map((count, i) => ({
      label: String(i + 1),
      count,
      missed: false,
      own: ownAttempts === i + 1,
    })),
    { label: "X", count: summary.failed, missed: true, own: ownAttempts === null },
  ];
  const maxBar = Math.max(1, ...bars.map((bar) => bar.count));
  const beat = betterThanPercent(summary, ownAttempts);

  const facts = [
    {
      label: "Avg. attempts",
      value: summary.averageAttempts === null ? "–" : summary.averageAttempts.toFixed(1),
    },
    { label: "Didn't solve it", value: `${percentOf(summary.failed, summary.total)}%` },
    {
      label: "Your result",
      value: ownAttempts === null ? `X/${MAX_ATTEMPTS}` : `${ownAttempts}/${MAX_ATTEMPTS}`,
    },
    { label: "You beat about", value: `${beat}%`, accent: true },
  ];

  return (
    <>
      <ul className="mt-4 space-y-2">
        {bars.map((bar) => (
          <li
            key={bar.label}
            className="grid grid-cols-[1.25rem_minmax(0,1fr)_2.75rem] items-center gap-3"
          >
            <span
              className={`font-display text-sm font-semibold ${bar.own ? "text-foreground" : "text-muted-foreground"}`}
            >
              {bar.label}
            </span>
            <div className="h-7 rounded-md bg-muted/60">
              <div
                className={`flex h-full min-w-8 items-center justify-end rounded-md px-2 text-xs font-bold tabular-nums transition-[width] duration-500 ${
                  bar.count === 0
                    ? "text-muted-foreground"
                    : bar.own
                      ? "bg-correct text-correct-foreground"
                      : bar.missed
                        ? "bg-absent text-absent-foreground"
                        : "bg-secondary text-foreground"
                }`}
                style={{
                  width:
                    bar.count === 0 ? undefined : `${Math.max(8, (bar.count / maxBar) * 100)}%`,
                }}
                aria-label={`${bar.missed ? "Not solved" : `Solved in ${bar.label} of ${MAX_ATTEMPTS}`}: ${bar.count} players${bar.own ? ", your result" : ""}`}
              >
                {bar.count}
              </div>
            </div>
            <span className="text-right text-sm font-medium tabular-nums text-muted-foreground">
              {percentOf(bar.count, summary.total)}%
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        Your result is the green bar. Unfinished games are not counted.
      </p>

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {facts.map((fact) => (
          <div key={fact.label} className="rounded-xl bg-muted/60 px-3 py-2.5">
            <dt className="text-xs text-muted-foreground">{fact.label}</dt>
            <dd
              className={`mt-0.5 font-display text-xl font-bold tabular-nums ${fact.accent ? "text-primary" : "text-foreground"}`}
            >
              {fact.value}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">
        "You beat about" is the share of counted players who needed more attempts than you or didn't
        solve the word.
      </p>
    </>
  );
}
