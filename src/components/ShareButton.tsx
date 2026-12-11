import { Check, Share2 } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import { Button, type ButtonProps } from "@/components/ui/button";
import { shareText } from "@/lib/share";

type ShareButtonProps = Omit<ButtonProps, "onClick" | "children"> & {
  getText: () => string;
  children: ReactNode;
};

export function ShareButton({ getText, children, ...props }: ShareButtonProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2200);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const onClick = async () => {
    const outcome = await shareText(getText());
    if (outcome === "copied") setFeedback("Copied to clipboard");
    else if (outcome === "shared") setFeedback("Shared");
    else if (outcome === "failed") setFeedback("Couldn't copy — try again");
  };

  return (
    <Button {...props} onClick={onClick}>
      {feedback ? <Check /> : <Share2 />}
      <span aria-live="polite">{feedback ?? children}</span>
    </Button>
  );
}
