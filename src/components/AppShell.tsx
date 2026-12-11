import { Link, useLocation } from "@tanstack/react-router";
import { ChartColumn, Grid3x3, Trophy, Users } from "lucide-react";
import type { ReactNode } from "react";

import { isSpeedPath } from "@/components/game/ModeSwitch";
import { HowToPlay } from "@/components/HowToPlay";
import { Logo } from "@/components/Logo";
import { useAuth } from "@/lib/auth";

const NAV = [
  { to: "/", label: "Play", short: "Play", icon: Grid3x3 },
  { to: "/leaderboard", label: "Global Leaderboard", short: "Leaderboard", icon: Trophy },
  { to: "/friends", label: "Friends", short: "Friends", icon: Users },
  { to: "/statistics", label: "Statistics", short: "Stats", icon: ChartColumn },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  // Speed Rush is the second game mode, so it keeps the play tab lit.
  const onSpeed = useLocation({ select: (location) => isSpeedPath(location.pathname) });
  const signedIn = useAuth().status === "signedIn";
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 h-(--header-h) border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-full w-full max-w-5xl items-center justify-between gap-4 px-4">
          <Link
            to="/"
            aria-label="Yaple home"
            className="rounded-md focus-visible:outline-2 focus-visible:outline-ring"
          >
            <Logo />
          </Link>
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: true }}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors hover:text-foreground ${item.to === "/" && onSpeed ? "bg-secondary text-foreground" : "text-muted-foreground"}`}
                activeProps={{ className: "bg-secondary text-foreground!" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1">
            <Link
              to="/premium"
              className="rounded-full px-2.5 py-1.5 text-sm font-medium text-present transition-colors hover:text-foreground"
            >
              Premium
            </Link>
            <Link
              to="/auth"
              className="rounded-full px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {signedIn ? "Account" : "Sign in"}
            </Link>
            <HowToPlay />
          </div>
        </div>
      </header>

      <main className="flex flex-1 flex-col pb-(--tabbar-h)">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-40 h-(--tabbar-h) border-t border-border bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      >
        <ul className="mx-auto grid h-full max-w-lg grid-cols-4">
          {NAV.map((item) => (
            <li key={item.to} className="min-w-0">
              <Link
                to={item.to}
                activeOptions={{ exact: true }}
                aria-label={item.label}
                className={`group flex h-full flex-col items-center justify-center gap-1 text-[0.68rem] font-medium transition-colors ${item.to === "/" && onSpeed ? "text-primary" : "text-muted-foreground"}`}
                activeProps={{ className: "text-primary!" }}
              >
                <item.icon className="size-5 transition-transform group-active:scale-90" />
                <span className="truncate">{item.short}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="mb-6">
      <p className="text-xs font-medium uppercase tracking-[0.2em] text-primary">{eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold text-foreground sm:text-4xl">{title}</h1>
      {children && (
        <p className="mt-2 max-w-prose text-sm text-muted-foreground sm:text-base">{children}</p>
      )}
    </div>
  );
}

export function Page({ children }: { children: ReactNode }) {
  return <div className="rise-in mx-auto w-full max-w-2xl px-4 py-8 sm:py-12">{children}</div>;
}
