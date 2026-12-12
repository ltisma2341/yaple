import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";
import type { ReactNode } from "react";

import { Page, PageHeader } from "@/components/AppShell";
import { HistoryList } from "@/components/insights/HistoryList";
import { ActivityCalendar, Performance, Records } from "@/components/insights/Insights";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/hooks/use-account";
import { getHistoryFn } from "@/lib/game.functions";
import { MODE_LABEL, type HistoryMode } from "@/lib/game/insights";
import { getDailyPuzzle } from "@/lib/game/puzzle";

const TITLE = "History & insights — Yaple";
const DESCRIPTION =
  "Yaple Premium: every game you've played, 7, 30 and 90-day performance, personal records and your activity calendar.";
const RANGES = [7, 30, 90] as const;
const MODES: HistoryMode[] = ["daily", "dailySpeed", "speed"];

export const Route = createFileRoute("/history")({
  validateSearch: (search): { range?: number; mode?: string } => {
    const out: { range?: number; mode?: string } = {};
    const range = Number(search["range"]);
    if (Number.isFinite(range) && range > 0) out.range = range;
    const mode = search["mode"];
    if (typeof mode === "string") out.mode = mode;
    return out;
  },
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
  component: History,
});

const INCLUDED = [
  "Every game you've played, with the word, date, time, attempts and score",
  "7, 30 and 90-day performance charts",
  "Personal records: fastest solution, best score, longest streak, best week",
  "An activity calendar of your results by date",
];

function Notice({
  title,
  children,
  action,
}: {
  title: string;
  children: string;
  action: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface/70 p-5">
      <p className="font-semibold text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{children}</p>
      <div className="mt-4">{action}</div>
    </div>
  );
}

function History() {
  const account = useAccount();

  return (
    <Page>
      <PageHeader eyebrow="Premium" title="History & insights">
        Your finished games from every device, and what they add up to.
      </PageHeader>

      {account.status === "signedOut" ? (
        <Notice
          title="Sign in to see your history"
          action={
            <Button asChild size="lg">
              <Link to="/auth" search={{ redirect: "/history" }}>
                Sign in
              </Link>
            </Button>
          }
        >
          History and insights belong to your account, so they follow you to any device.
        </Notice>
      ) : account.failed ? (
        <Notice
          title="Couldn't load your account"
          action={
            <Button size="lg" onClick={account.retry}>
              Try again
            </Button>
          }
        >
          Check your connection and try again.
        </Notice>
      ) : account.loading ? (
        <p className="text-sm text-muted-foreground" role="status">
          Loading your account…
        </p>
      ) : account.premium ? (
        <PremiumInsights userId={account.userId} />
      ) : (
        <div className="rounded-2xl border border-dashed border-present/40 p-5">
          <p className="flex items-center gap-2 font-semibold text-foreground">
            <Lock className="size-4 shrink-0 text-present" aria-hidden="true" />
            This page is part of Premium
          </p>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            {INCLUDED.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted-foreground">
            Your games are already being saved to your account, so nothing is lost while you're on
            Free.
          </p>
          <Button asChild size="lg" className="mt-4">
            <Link to="/premium">Compare Free and Premium</Link>
          </Button>
        </div>
      )}
    </Page>
  );
}

function PremiumInsights({ userId }: { userId: string | undefined }) {
  const search = Route.useSearch();
  const range = RANGES.find((value) => value === search.range) ?? 30;
  const mode = MODES.find((value) => value === search.mode) ?? null;
  const fetchHistory = useServerFn(getHistoryFn);
  const query = useQuery({
    queryKey: ["history", userId],
    queryFn: () => fetchHistory(),
    enabled: userId !== undefined,
  });
  const today = getDailyPuzzle().id;

  if (query.isError)
    return (
      <Notice
        title="Couldn't load your games"
        action={
          <Button size="lg" onClick={() => void query.refetch()}>
            Try again
          </Button>
        }
      >
        Check your connection and try again.
      </Notice>
    );
  if (!query.data)
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Loading your games…
      </p>
    );

  const games = query.data.games;
  const listed = mode ? games.filter((game) => game.mode === mode) : games;
  const tab = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${active ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground"}`;

  return (
    <div className="space-y-6">
      <Records games={games} />
      <Performance
        games={games}
        range={range}
        today={today}
        controls={
          <nav aria-label="Period" className="flex gap-1">
            {RANGES.map((value) => (
              <Link
                key={value}
                to="/history"
                search={(prev) => ({ ...prev, range: value })}
                resetScroll={false}
                aria-current={range === value ? "true" : undefined}
                className={tab(range === value)}
              >
                {value}d
              </Link>
            ))}
          </nav>
        }
      />
      <ActivityCalendar games={games} today={today} />

      <section className="rounded-2xl border border-border bg-surface/70 p-5">
        <h2 className="text-lg font-semibold text-foreground">All games</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {games.length} finished {games.length === 1 ? "game" : "games"}. Open one to review your
          guesses.
        </p>
        <nav aria-label="Game mode" className="mt-3 flex flex-wrap gap-1">
          <Link
            to="/history"
            search={(prev) => ({ ...(prev.range ? { range: prev.range } : {}) })}
            resetScroll={false}
            className={tab(mode === null)}
          >
            All
          </Link>
          {MODES.map((value) => (
            <Link
              key={value}
              to="/history"
              search={(prev) => ({ ...prev, mode: value })}
              resetScroll={false}
              className={tab(mode === value)}
            >
              {MODE_LABEL[value]}
            </Link>
          ))}
        </nav>
        <HistoryList key={mode ?? "all"} games={listed} empty="No finished games here yet." />
      </section>
    </div>
  );
}
