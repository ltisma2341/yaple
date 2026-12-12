import { Crown } from "lucide-react";

/** Shown next to a Premium player's own name. Cosmetic only. */
export function PremiumBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-present/15 px-2 py-0.5 text-xs font-semibold text-present">
      <Crown className="size-3" aria-hidden="true" />
      Premium
    </span>
  );
}
