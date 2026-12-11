import { useEffect, useState } from "react";

import { formatCountdown, msUntilNextPuzzle } from "@/lib/game/puzzle";

/** Time until the next daily puzzle, as HH:MM:SS. Null until the browser has loaded. */
export function useCountdown(): string | null {
  const [value, setValue] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setValue(formatCountdown(msUntilNextPuzzle()));
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, []);
  return value;
}
