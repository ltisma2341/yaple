import { createFileRoute } from "@tanstack/react-router";

import { SpeedGameScreen } from "@/components/game/SpeedGameScreen";

const TITLE = "Daily Speed Rush — Yaple";
const DESCRIPTION =
  "One timed five-letter word a day, the same for every player. Solve it fast, with few wrong guesses, to top the daily board.";

export const Route = createFileRoute("/daily-speed")({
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
  component: () => <SpeedGameScreen kind="daily" />,
});
