import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Minus, ShieldCheck } from "lucide-react";

import { Page, PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/hooks/use-account";
import { FREE_SPEED_RUNS_PER_DAY } from "@/lib/game/config";

const TITLE = "Free vs Premium — Yaple";
const DESCRIPTION =
  "Compare Yaple Free and Premium: unlimited Speed Rush practice, full history, analytics, records and themes. Daily competitions stay identical for everyone.";

export const Route = createFileRoute("/premium")({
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
  component: Premium,
});

const ROWS: {
  feature: string;
  detail?: string;
  free: string | boolean;
  premium: string | boolean;
}[] = [
  { feature: "Daily Word", detail: "Same word and rules for everyone", free: true, premium: true },
  {
    feature: "Daily Speed Rush",
    detail: "Same word, one run a day for everyone",
    free: true,
    premium: true,
  },
  {
    feature: "Regular Speed Rush",
    free: `${FREE_SPEED_RUNS_PER_DAY} runs a day`,
    premium: "Unlimited",
  },
  {
    feature: "Complete game history",
    detail: "Word, date, time, attempts and score",
    free: false,
    premium: true,
  },
  {
    feature: "Performance analytics",
    detail: "7, 30 and 90-day charts",
    free: false,
    premium: true,
  },
  {
    feature: "Personal records",
    detail: "Fastest solve, best score, longest streak, best week",
    free: false,
    premium: true,
  },
  { feature: "Activity calendar", free: false, premium: true },
  { feature: "Themes, tile styles and profile badge", free: false, premium: true },
  { feature: "Advertisements", free: "None today", premium: "Never" },
];

function Cell({ value }: { value: string | boolean }) {
  if (value === true)
    return <Check className="mx-auto size-5 text-primary" aria-label="Included" />;
  if (value === false)
    return <Minus className="mx-auto size-5 text-muted-foreground" aria-label="Not included" />;
  return <span className="text-sm font-medium text-foreground">{value}</span>;
}

function Premium() {
  const account = useAccount();
  return (
    <Page>
      <PageHeader eyebrow="Plans" title="Free vs Premium">
        Premium is for practice, history and personal touches. It never changes the daily
        competitions.
      </PageHeader>

      <div className="mb-6 flex gap-3 rounded-2xl border border-border bg-surface/70 p-4">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" />
        <p className="min-w-0 text-sm text-muted-foreground">
          <span className="font-semibold text-foreground">Fair play.</span> Everyone plays Daily
          Word and Daily Speed Rush under identical rules. Premium gives no advantage on any shared
          board.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface/70">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-border text-xs uppercase tracking-[0.14em] text-muted-foreground">
              <th scope="col" className="px-4 py-3 font-medium">
                Feature
              </th>
              <th scope="col" className="w-24 px-2 py-3 text-center font-medium">
                Free
              </th>
              <th scope="col" className="w-24 px-2 py-3 text-center font-medium text-present">
                Premium
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {ROWS.map((row) => (
              <tr key={row.feature}>
                <th scope="row" className="px-4 py-3 font-normal">
                  <span className="block text-sm font-medium text-foreground">{row.feature}</span>
                  {row.detail && (
                    <span className="block text-xs text-muted-foreground">{row.detail}</span>
                  )}
                </th>
                <td className="px-2 py-3 text-center">
                  <Cell value={row.free} />
                </td>
                <td className="px-2 py-3 text-center">
                  <Cell value={row.premium} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {account.premium ? (
        <div className="mt-6 rounded-2xl border border-present/40 p-5 text-center">
          <p className="font-semibold text-foreground">Premium is active on your account</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button asChild size="lg">
              <Link to="/history">History & insights</Link>
            </Button>
            <Button asChild size="lg" variant="secondary">
              <Link to="/auth">Themes and tile styles</Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-6 rounded-2xl border border-dashed border-present/40 p-5 text-center">
          <p className="font-semibold text-foreground">Premium isn't on sale yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
            Payments aren't connected, so nobody can subscribe or be charged yet. Your games are
            saved to your account in the meantime.
          </p>
          <Button size="lg" className="mt-4" disabled>
            Upgrade — not available yet
          </Button>
        </div>
      )}
    </Page>
  );
}
