import { useEffect } from "react";

type GameKeys = {
  addLetter: (letter: string) => void;
  removeLetter: () => void;
  submit: () => unknown;
};

/** Lets the physical keyboard play the game: letters, Backspace and Enter. */
export function useGameKeys({ addLetter, removeLetter, submit }: GameKeys): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (target instanceof HTMLElement) {
        // Leave typing in fields, open dialogs and focused buttons or links alone.
        if (target.closest("input, textarea, select, [role='dialog'], [contenteditable='true']")) return;
        if (event.key === "Enter" && target.closest("button, a")) return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        void submit();
      } else if (event.key === "Backspace") {
        removeLetter();
      } else if (/^[a-zA-Z]$/.test(event.key)) {
        addLetter(event.key);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [addLetter, removeLetter, submit]);
}
