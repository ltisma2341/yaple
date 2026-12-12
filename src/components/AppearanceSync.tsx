import { useEffect } from "react";

import { useAccount } from "@/hooks/use-account";
import { DEFAULT_APPEARANCE } from "@/lib/game/appearance";

/** Applies the player's theme and tile style to the whole app. Renders nothing. */
export function AppearanceSync() {
  const { appearance } = useAccount();
  useEffect(() => {
    const root = document.documentElement;
    if (appearance.theme === DEFAULT_APPEARANCE.theme) delete root.dataset["theme"];
    else root.dataset["theme"] = appearance.theme;
    if (appearance.tileStyle === DEFAULT_APPEARANCE.tileStyle) delete root.dataset["tiles"];
    else root.dataset["tiles"] = appearance.tileStyle;
  }, [appearance.theme, appearance.tileStyle]);
  return null;
}
