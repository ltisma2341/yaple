import { Link } from "@tanstack/react-router";
import { Grid3x3, Timer, Zap } from "lucide-react";

const MODES = [
  { to: "/", label: "Daily Word", icon: Grid3x3 },
  { to: "/daily-speed", label: "Daily Rush", icon: Timer },
  { to: "/speed", label: "Speed Rush", icon: Zap },
] as const;

/** Switches between the three ways to play; each keeps its own progress and scores. */
export function ModeSwitch() {
  return (
    <nav
      aria-label="Game mode"
      className="grid shrink-0 grid-cols-3 gap-1 rounded-full border border-border bg-surface/70 p-1"
    >
      {MODES.map((mode) => (
        <Link
          key={mode.to}
          to={mode.to}
          activeOptions={{ exact: true }}
          className="flex min-w-0 items-center justify-center gap-1.5 rounded-full px-2 py-2 font-display text-[0.68rem] font-bold uppercase tracking-[0.08em] text-muted-foreground transition-colors hover:text-foreground sm:text-xs sm:tracking-[0.12em]"
          activeProps={{
            className: "bg-primary text-primary-foreground! shadow-glow",
            "aria-current": "page",
          }}
        >
          <mode.icon className="hidden size-4 shrink-0 min-[26rem]:block" />
          <span className="truncate">{mode.label}</span>
        </Link>
      ))}
    </nav>
  );
}

/** True on both Speed Rush pages: the daily run and regular runs. */
export function isSpeedPath(pathname: string): boolean {
  return pathname.startsWith("/speed") || pathname.startsWith("/daily-speed");
}
