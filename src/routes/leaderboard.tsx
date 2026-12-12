import { createFileRoute, Link } from "@tanstack/react-router";
import { Globe, Grid3x3, Trophy, Zap } from "lucide-react";

import { Page, PageHeader } from "@/components/AppShell";
import { PremiumBadge } from "@/components/PremiumBadge";
import { useAccount } from "@/hooks/use-account";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getAllTimeEntries,
  getDailyEntries,
  getDailySpeedAllTimeEntries,
  getDailySpeedEntries,
  getSpeedEntries,
  type LeaderboardEntry,
} from "@/lib/game/leaderboard";
import { getDailyPuzzle } from "@/lib/game/puzzle";
import { setPlayerName, useAppState } from "@/lib/game/store";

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
  const state = useAppState();
  const puzzle = getDailyPuzzle();
  const today = getDailyEntries(state, puzzle.id);
  const allTime = getAllTimeEntries(state);
  const speed = getSpeedEntries(state);
  const dailySpeed = getDailySpeedEntries(state, puzzle.id);
  const dailySpeedAllTime = getDailySpeedAllTimeEntries(state);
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
          <p className="font-semibold text-foreground">Worldwide rankings aren't open yet</p>
          <p className="mt-1 text-muted-foreground">
            Scores are kept on this device for now, so the board shows only you. Once player
            accounts launch, your points will line up against everyone else's here.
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
                entries={today}
                empty="Finish today's puzzle to put a score on the board."
              />
            </TabsContent>
            <TabsContent value="all-time" className="mt-4">
              <EntryList
                entries={allTime}
                empty="Your running total appears here after your first puzzle."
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
                entries={dailySpeed}
                empty="Finish today's Daily Speed Rush to put a score on this board."
                play="daily-speed"
              />
            </TabsContent>
            <TabsContent value="all-time" className="mt-4">
              <p className="mb-4 text-sm text-muted-foreground">
                Daily Speed Rush points added up over every day played.
              </p>
              <EntryList
                entries={dailySpeedAllTime}
                empty="Your Daily Speed Rush total appears here after your first daily run."
                play="daily-speed"
              />
            </TabsContent>
            <TabsContent value="regular" className="mt-4">
              <p className="mb-4 text-sm text-muted-foreground">
                Ranked by each player's best regular run: most points first, faster time breaks a
                tie.
              </p>
              <EntryList
                entries={speed}
                empty="Finish a regular Speed Rush run to put a score on this board."
                play="speed"
              />
            </TabsContent>
          </Tabs>
        </TabsContent>
      </Tabs>

      <div className="mt-8 rounded-2xl border border-border bg-surface/70 p-4">
        <Label htmlFor="player-name" className="text-sm font-semibold text-foreground">
          Your display name
        </Label>
        <p className="mt-1 text-sm text-muted-foreground">
          Shown next to your score. Saved on this device.
        </p>
        <Input
          id="player-name"
          className="mt-3 h-11"
          placeholder="You"
          maxLength={20}
          autoComplete="nickname"
          value={state.playerName}
          onChange={(event) => setPlayerName(event.target.value)}
        />
      </div>
    </Page>
  );
}

const PLAY = {
  daily: { to: "/", label: "Play today's puzzle" },
  "daily-speed": { to: "/daily-speed", label: "Play Daily Speed Rush" },
  speed: { to: "/speed", label: "Play Speed Rush" },
} as const;

function EntryList({
  entries,
  empty,
  play = "daily",
}: {
  entries: LeaderboardEntry[];
  empty: string;
  play?: keyof typeof PLAY;
}) {
  const { premium } = useAccount();
  if (entries.length === 0) {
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
      {entries.map((entry, index) => (
        <li
          key={entry.playerId}
          className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-primary/30 bg-surface px-4 py-3.5"
        >
          <span className="flex size-9 items-center justify-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground">
            {index + 1}
          </span>
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-semibold text-foreground">
              <span className="truncate">{entry.name}</span>
              {entry.isYou && (
                <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-wider text-muted-foreground">
                  This device
                </span>
              )}
              {entry.isYou && premium && <PremiumBadge />}
            </p>
            <p className="truncate text-sm text-muted-foreground">{entry.detail}</p>
          </div>
          <p className="text-right font-display text-xl font-bold tabular-nums text-foreground">
            {entry.points}
            <span className="ml-1 text-xs font-medium text-muted-foreground">pts</span>
          </p>
        </li>
      ))}
    </ol>
  );
}
