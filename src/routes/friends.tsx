import { createFileRoute, Link } from "@tanstack/react-router";
import { Swords, Users } from "lucide-react";

import { Page, PageHeader } from "@/components/AppShell";
import { ShareButton } from "@/components/ShareButton";
import { Button } from "@/components/ui/button";
import { buildShareText, evaluateGuess } from "@/lib/game/engine";
import { getDailyPuzzle } from "@/lib/game/puzzle";
import { useAppState } from "@/lib/game/store";

const DESCRIPTION = "Challenge friends to today's WORD RUSH puzzle and compare results without spoilers.";

export const Route = createFileRoute("/friends")({
  head: () => ({
    meta: [
      { title: "Friends — WORD RUSH" },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: "Friends — WORD RUSH" },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Friends,
});

function Friends() {
  const state = useAppState();
  const puzzle = getDailyPuzzle();
  const game = state.games[puzzle.id];
  const finished = game !== undefined && game.status !== "playing";

  return (
    <Page>
      <PageHeader eyebrow="Play together" title="Friends">
        Everyone gets the same word each day, so any result you share is a fair fight.
      </PageHeader>

      <section className="rounded-2xl border border-border bg-surface/70 p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Swords className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-foreground">Challenge a friend</h2>
            <p className="text-sm text-muted-foreground">Send today's puzzle and see who needs fewer attempts.</p>
          </div>
        </div>
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          <ShareButton
            size="lg"
            getText={() =>
              `Think you can beat me at WORD RUSH #${puzzle.number}? One word, six attempts.\n\n${window.location.origin}`
            }
          >
            Send a challenge
          </ShareButton>
          {finished ? (
            <ShareButton
              size="lg"
              variant="secondary"
              getText={() =>
                buildShareText({
                  puzzleNumber: puzzle.number,
                  rows: game.guesses.map((g) => evaluateGuess(g, puzzle.answer)),
                  won: game.status === "won",
                  points: game.points,
                  url: window.location.origin,
                })
              }
            >
              Share my result
            </ShareButton>
          ) : (
            <Button asChild size="lg" variant="secondary">
              <Link to="/">Play first, then share</Link>
            </Button>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Shared results show coloured squares only — never the word.</p>
      </section>

      <section className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-12 text-center">
        <Users className="size-8 text-muted-foreground" />
        <h2 className="mt-3 text-lg font-semibold text-foreground">No friends list yet</h2>
        <p className="mt-2 max-w-sm text-sm text-muted-foreground">
          Adding friends and a private friends ranking arrive together with player accounts. Until then, challenge
          people with the buttons above.
        </p>
      </section>
    </Page>
  );
}
