import { createFileRoute } from "@tanstack/react-router";

import { SpeedGameScreen } from "@/components/game/SpeedGameScreen";

const TITLE = "Speed Rush — Yaple";
const DESCRIPTION =
  "Race the clock on a random five-letter word. Faster solves and fewer wrong guesses score more. Three free runs a day.";

export const Route = createFileRoute("/speed")({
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
  component: () => <SpeedGameScreen kind="free" />,
});
