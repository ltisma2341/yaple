export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect x="24" y="6" width="34" height="34" rx="9" className="fill-present" />
      <rect x="6" y="20" width="38" height="38" rx="10" className="fill-correct" />
      <path
        d="M14.5 31l4.6 15.5L25 31l5.9 15.5L35.5 31"
        fill="none"
        className="stroke-background"
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark className="size-8 shrink-0" />
      <span className="font-display text-[1.05rem] font-extrabold tracking-[0.14em] text-foreground">
        WORD<span className="text-primary"> RUSH</span>
      </span>
    </span>
  );
}
