import { createFileRoute, Link } from "@tanstack/react-router";
import { Globe, Trophy } from "lucide-react";

import { Page, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getAllTimeEntries, getDailyEntries, type LeaderboardEntry } from "@/lib/game/leaderboard";
import { getDailyPuzzle } from "@/lib/game/puzzle";
import { setPlayerName, useAppState } from "@/lib/game/store";

const DESCRIPTION = "See how your WORD RUSH score ranks today and all-time.";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    meta: [
      { title: "Global Leaderboard — WORD RUSH" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Global Leaderboard — WORD RUSH" },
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

  return (
    <Page>
      <PageHeader eyebrow="Rankings" title="Global Leaderboard">
        Every solved puzzle earns points — the fewer attempts, the higher you climb.
      </PageHeader>

      <div className="mb-6 flex gap-3 rounded-2xl border border-border bg-surface/70 p-4">
        <Globe className="mt-0.5 size-5 shrink-0 text-present" />
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-foreground">Worldwide rankings aren't open yet</p>
          <p className="mt-1 text-muted-foreground">
            Scores are kept on this device for now, so the board shows only you. Once player accounts launch, your
            points will line up against everyone else's here.
          </p>
        </div>
      </div>

      <Tabs defaultValue="today">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="today">Today · #{puzzle.number}</TabsTrigger>
          <TabsTrigger value="all-time">All-time</TabsTrigger>
        </TabsList>
        <TabsContent value="today" className="mt-4">
          <EntryList entries={today} empty="Finish today's puzzle to put a score on the board." />
        </TabsContent>
        <TabsContent value="all-time" className="mt-4">
          <EntryList entries={allTime} empty="Your running total appears here after your first puzzle." />
        </TabsContent>
      </Tabs>

      <div className="mt-8 rounded-2xl border border-border bg-surface/70 p-4">
        <Label htmlFor="player-name" className="text-sm font-semibold text-foreground">
          Your display name
        </Label>
        <p className="mt-1 text-sm text-muted-foreground">Shown next to your score. Saved on this device.</p>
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

function EntryList({ entries, empty }: { entries: LeaderboardEntry[]; empty: string }) {
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-10 text-center">
        <Trophy className="size-8 text-muted-foreground" />
        <p className="mt-3 max-w-xs text-sm text-muted-foreground">{empty}</p>
        <Button asChild className="mt-5" size="lg">
          <Link to="/">Play today's puzzle</Link>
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
