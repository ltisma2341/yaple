import { Link } from "@tanstack/react-router";
import { Grid3x3, Zap } from "lucide-react";

const MODES = [
  { to: "/", label: "Daily Word", icon: Grid3x3 },
  { to: "/speed", label: "Speed Rush", icon: Zap },
] as const;

/** Switches between the two game modes; each mode keeps its own progress and scores. */
export function ModeSwitch() {
  return (
    <nav
      aria-label="Game mode"
      className="grid shrink-0 grid-cols-2 gap-1 rounded-full border border-border bg-surface/70 p-1"
    >
      {MODES.map((mode) => (
        <Link
          key={mode.to}
          to={mode.to}
          activeOptions={{ exact: true }}
          className="flex items-center justify-center gap-2 rounded-full px-3 py-2 font-display text-xs font-bold uppercase tracking-[0.14em] text-muted-foreground transition-colors hover:text-foreground"
          activeProps={{
            className: "bg-primary text-primary-foreground! shadow-glow",
            "aria-current": "page",
          }}
        >
          <mode.icon className="size-4 shrink-0" />
          <span className="truncate">{mode.label}</span>
        </Link>
      ))}
    </nav>
  );
}
