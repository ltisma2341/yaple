import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Globe, Grid3x3, Trophy, Zap } from "lucide-react";
import { useState } from "react";

import { Page, PageHeader } from "@/components/AppShell";
import { PremiumBadge } from "@/components/PremiumBadge";
import { accountKey, useAccount } from "@/hooks/use-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/auth";
import { getLeaderboardFn, getMyLeaderboardFn, saveDisplayNameFn } from "@/lib/game.functions";
import type { AccountView } from "@/lib/game/account.server";
import { NAME_MAX, rowDetail, type Board } from "@/lib/game/leaderboard";
import { getDailyPuzzle } from "@/lib/game/puzzle";
import { useAppState } from "@/lib/game/store";

const DESCRIPTION = "See how your Yaple score ranks today, all-time and in Speed Rush.";

export const Route = createFileRoute("/leaderboard")({
  validateSearch: (search): { mode?: "speed" } =>
    search["mode"] === "speed" ? { mode: "speed" } : {},
  head: () => ({
    meta: [
      { title: "Global Leaderboard — Yaple" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Global Leaderboard — Yaple" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Leaderboard,
});

function Leaderboard() {
  const auth = useAuth();
  const puzzle = getDailyPuzzle();
  const { mode } = Route.useSearch();
  const navigate = Route.useNavigate();

  return (
    <Page>
      <PageHeader eyebrow="Rankings" title="Global Leaderboard">
        Two boards: Daily Word ranks points from the daily puzzle, Speed Rush ranks each player's
        best timed run.
      </PageHeader>

      <div className="mb-6 flex gap-3 rounded-2xl border border-border bg-surface/70 p-4">
        <Globe className="mt-0.5 size-5 shrink-0 text-present" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-foreground">Real players only</p>
          <p className="mt-1 text-muted-foreground">
            Every row is a finished game from a signed-in player.{" "}
            {auth.status === "signedOut" && (
              <Link
                to="/auth"
                search={{ redirect: "/leaderboard" }}
                className="font-medium text-present underline-offset-4 hover:underline"
              >
                Sign in to put your scores on the board.
              </Link>
            )}
          </p>
        </div>
      </div>

      <Tabs
        value={mode === "speed" ? "speed" : "daily"}
        onValueChange={(value) =>
          void navigate({
            to: ".",
            search: value === "speed" ? { mode: "speed" } : {},
            replace: true,
          })
        }
      >
        <TabsList className="mb-4 grid h-11 w-full grid-cols-2">
          <TabsTrigger
            value="daily"
            className="h-full gap-2 font-display text-xs font-bold uppercase tracking-[0.14em] [&_svg]:size-4"
          >
            <Grid3x3 />
            Daily Word
          </TabsTrigger>
          <TabsTrigger
            value="speed"
            className="h-full gap-2 font-display text-xs font-bold uppercase tracking-[0.14em] [&_svg]:size-4"
          >
            <Zap />
            Speed Rush
          </TabsTrigger>
        </TabsList>

        <TabsContent value="daily">
          <Tabs defaultValue="today">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="today">Today · #{puzzle.number}</TabsTrigger>
              <TabsTrigger value="all-time">All-time</TabsTrigger>
            </TabsList>
            <TabsContent value="today" className="mt-4">
              <EntryList
                board="daily_today"
                empty="Finish today's puzzle to put a score on the board."
              />
            </TabsContent>
            <TabsContent value="all-time" className="mt-4">
              <EntryList
                board="daily_all"
                empty="Running totals appear here after the first finished puzzle."
              />
            </TabsContent>
          </Tabs>
        </TabsContent>

        <TabsContent value="speed">
          <Tabs defaultValue="today">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="today">Daily · #{puzzle.number}</TabsTrigger>
              <TabsTrigger value="all-time">Daily all-time</TabsTrigger>
              <TabsTrigger value="regular">Regular</TabsTrigger>
            </TabsList>
            <TabsContent value="today" className="mt-4">
              <p className="mb-4 text-sm text-muted-foreground">
                Everyone races the same word once today: most points first, faster time breaks a
                tie.
              </p>
              <EntryList
                board="speed_daily_today"
                empty="Finish today's Daily Speed Rush to put a score on this board."
                play="daily-speed"
              />
            </TabsContent>
            <TabsContent value="all-time" className="mt-4">
              <p className="mb-4 text-sm text-muted-foreground">
                Daily Speed Rush points added up over every day played.
              </p>
              <EntryList
                board="speed_daily_all"
                empty="Totals appear here after the first finished daily run."
                play="daily-speed"
              />
            </TabsContent>
            <TabsContent value="regular" className="mt-4">
              <p className="mb-4 text-sm text-muted-foreground">
                Ranked by each player's best regular run: most points first, faster time breaks a
                tie.
              </p>
              <EntryList
                board="speed_regular"
                empty="Finish a regular Speed Rush run to put a score on this board."
                play="speed"
              />
            </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>

      {auth.status === "signedIn" && <NameCard />}
    </Page>
  );
}

function NameCard() {
  const account = useAccount();
  const local = useAppState();
  const queryClient = useQueryClient();
  const save = useServerFn(saveDisplayNameFn);
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? account.displayName ?? local.playerName;
  const mutation = useMutation({
    mutationFn: (name: string) => save({ data: { name } }),
    onSuccess: (result) => {
      if (!result.ok) return;
      setDraft(null);
      queryClient.setQueryData<AccountView>(accountKey(account.userId), (prev) =>
        prev ? { ...prev, displayName: result.name } : prev,
      );
      void queryClient.invalidateQueries({ queryKey: ["board"] });
    },
  });

  return (
    <form
      className="mt-8 rounded-2xl border border-border bg-surface/70 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        mutation.mutate(value);
      }}
    >
      <Label htmlFor="player-name" className="text-sm font-semibold text-foreground">
        Your display name
      </Label>
      <p className="mt-1 text-sm text-muted-foreground">
        Shown publicly next to your scores. Without one you appear as "Player".
      </p>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-2">
        <Input
          id="player-name"
          className="h-11"
          maxLength={NAME_MAX}
          autoComplete="nickname"
          value={value}
          onChange={(event) => setDraft(event.target.value)}
        />
        <Button type="submit" size="lg" disabled={mutation.isPending}>
          Save
        </Button>
      </div>
      <p role="status" className="mt-2 text-sm text-muted-foreground">
        {mutation.isError
          ? "Couldn't save the name. Try again."
          : mutation.data && !mutation.data.ok
            ? "Use 2 to 20 letters or numbers."
            : mutation.isSuccess
              ? "Saved."
              : ""}
      </p>
    </form>
  );
}

const PLAY = {
  daily: { to: "/", label: "Play today's puzzle" },
  "daily-speed": { to: "/daily-speed", label: "Play Daily Speed Rush" },
  speed: { to: "/speed", label: "Play Speed Rush" },
} as const;

function EntryList({
  board,
  empty,
  play = "daily",
}: {
  board: Board;
  empty: string;
  play?: keyof typeof PLAY;
}) {
  const auth = useAuth();
  const userId = auth.user?.id;
  const fetchPublic = useServerFn(getLeaderboardFn);
  const fetchMine = useServerFn(getMyLeaderboardFn);
  const query = useQuery({
    queryKey: ["board", board, userId ?? "guest"],
    queryFn: () => (userId ? fetchMine({ data: { board } }) : fetchPublic({ data: { board } })),
    enabled: auth.status !== "loading",
  });

  if (query.isError) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-6 py-10 text-center">
        <p className="text-sm text-muted-foreground">The board couldn't be loaded.</p>
        <Button className="mt-4" variant="secondary" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!query.data) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Loading the board…</p>;
  }
  const rows = query.data.rows;
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-10 text-center">
        <Trophy className="size-8 text-muted-foreground" />
        <p className="mt-3 max-w-xs text-sm text-muted-foreground">{empty}</p>
        <Button asChild className="mt-5" size="lg">
          <Link to={PLAY[play].to}>{PLAY[play].label}</Link>
        </Button>
      </div>
    );
  }

  return (
    <ol className="space-y-2">
      {rows.map((row) => (
        <li
          key={row.rank}
          className={`grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border bg-surface px-4 py-3.5 ${row.isYou ? "border-primary/50" : "border-border"}`}
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground">
            {row.rank}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-semibold text-foreground">
              <span className="truncate">{row.name ?? "Player"}</span>
              {row.isYou && (
                <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
                  You
                </span>
              )}
              {row.premium && <PremiumBadge />}
            </p>
            <p className="truncate text-sm text-muted-foreground">{rowDetail(board, row)}</p>
          </div>
          <p className="text-right font-display text-xl font-bold tabular-nums text-foreground">
            {row.points}
            <span className="ml-1 text-xs font-medium text-muted-foreground">pts</span>
          </p>
        </li>
      ))}
    </ol>
  );
}
