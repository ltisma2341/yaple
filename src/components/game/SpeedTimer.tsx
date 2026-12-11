import { Timer } from "lucide-react";
import { useEffect, useState } from "react";

import { formatElapsed } from "@/lib/game/engine";

type SpeedTimerProps = {
  /** When the run started; null while no run is on. */
  startedAt: number | null;
  /** Final time once the run has ended. */
  stoppedMs: number | null;
};

export function SpeedTimer({ startedAt, stoppedMs }: SpeedTimerProps) {
  const [now, setNow] = useState(() => Date.now());
  const running = startedAt !== null && stoppedMs === null;

  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [running]);

  const elapsed = stoppedMs ?? (startedAt === null ? 0 : Math.max(0, now - startedAt));

  return (
    <span
      role="timer"
      aria-label="Elapsed time"
      data-testid="speed-timer"
      className={`flex items-center gap-1.5 font-display text-base font-bold tabular-nums ${running ? "text-present" : "text-foreground"}`}
    >
      <Timer className="size-4 shrink-0" />
      {formatElapsed(elapsed)}
    </span>
  );
}
