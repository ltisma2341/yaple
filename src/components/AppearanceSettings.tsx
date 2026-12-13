import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";

import { accountKey, useAccount } from "@/hooks/use-account";
import { saveAppearanceFn } from "@/lib/game.functions";
import type { AccountView } from "@/lib/game/account.server";
import { THEMES, TILE_STYLES, type Appearance } from "@/lib/game/appearance";

const TILE_SHAPE: Record<Appearance["tileStyle"], string> = {
  classic: "rounded-[18%]",
  round: "rounded-full",
  sharp: "rounded-[4%]",
  keycap: "rounded-[18%] shadow-[inset_0_-3px_0_oklch(0_0_0/28%)]",
};

/** Theme and tile style pickers. The server saves a choice only for Premium players. */
export function AppearanceSettings() {
  const account = useAccount();
  const queryClient = useQueryClient();
  const save = useServerFn(saveAppearanceFn);
  const mutation = useMutation({
    mutationFn: (next: Appearance) => save({ data: next }),
    onSuccess: (result) => {
      if (!result.ok) return;
      queryClient.setQueryData<AccountView>(accountKey(account.userId), (prev) =>
        prev ? { ...prev, appearance: result.appearance } : prev,
      );
    },
  });
  const locked = !account.premium;
  const current = account.appearance;
  const option = (selected: boolean) =>
    `flex min-w-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
      selected
        ? "border-primary bg-secondary text-foreground"
        : "border-border text-muted-foreground hover:text-foreground"
    }`;

  return (
    <section className="rounded-2xl border border-border bg-surface/70 p-5">
      <h2 className="text-lg font-semibold text-foreground">Look</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Pick a colour theme and a tile style. Green and yellow always mean the same thing.
      </p>

      {locked && !account.loading && (
        <p className="mt-4 flex items-center gap-2 rounded-xl bg-muted/60 px-3 py-2.5 text-sm text-muted-foreground">
          <Lock className="size-4 shrink-0 text-present" aria-hidden="true" />
          <span className="min-w-0">
            Themes and tile styles are part of{" "}
            <Link
              to="/premium"
              className="font-medium text-present underline-offset-4 hover:underline"
            >
              Premium
            </Link>
            .
          </span>
        </p>
      )}

      <h3 className="mt-5 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        Theme
      </h3>
      <div
        role="radiogroup"
        aria-label="Theme"
        className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {THEMES.map((theme) => (
          <button
            key={theme.id}
            type="button"
            role="radio"
            aria-checked={current.theme === theme.id}
            disabled={locked || mutation.isPending}
            className={option(current.theme === theme.id)}
            onClick={() => mutation.mutate({ ...current, theme: theme.id })}
          >
            <span
              className="size-5 shrink-0 rounded-full border border-input"
              style={{ backgroundColor: `oklch(0.34 0.11 ${theme.hue})` }}
            />
            <span className="truncate">{theme.label}</span>
          </button>
        ))}
      </div>

      <h3 className="mt-5 text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground">
        Tile style
      </h3>
      <div
        role="radiogroup"
        aria-label="Tile style"
        className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {TILE_STYLES.map((style) => (
          <button
            key={style.id}
            type="button"
            role="radio"
            aria-checked={current.tileStyle === style.id}
            disabled={locked || mutation.isPending}
            className={option(current.tileStyle === style.id)}
            onClick={() => mutation.mutate({ ...current, tileStyle: style.id })}
          >
            <span
              className={`flex size-6 shrink-0 items-center justify-center bg-correct font-display text-xs font-bold text-correct-foreground ${TILE_SHAPE[style.id]}`}
              aria-hidden="true"
            >
              Y
            </span>
            <span className="truncate">{style.label}</span>
          </button>
        ))}
      </div>

      {mutation.isError && (
        <p role="status" className="mt-3 text-sm text-destructive">
          Couldn't save that. Try again.
        </p>
      )}
    </section>
  );
}
