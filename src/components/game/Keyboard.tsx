import { Delete } from "lucide-react";

import type { LetterMark } from "@/lib/game/engine";

const ROWS = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"] as const;

type KeyboardProps = {
  statuses: Record<string, LetterMark>;
  disabled: boolean;
  onLetter: (letter: string) => void;
  onEnter: () => void;
  onBackspace: () => void;
};

export function Keyboard({ statuses, disabled, onLetter, onEnter, onBackspace }: KeyboardProps) {
  return (
    <div className="flex w-full flex-col gap-1.5" role="group" aria-label="Keyboard">
      {ROWS.map((row, index) => (
        <div key={row} className={`flex gap-1.5 ${index === 1 ? "px-[5%]" : ""}`}>
          {index === 2 && (
            <button
              type="button"
              className="key"
              data-wide="true"
              disabled={disabled}
              onClick={onEnter}
            >
              ENTER
            </button>
          )}
          {[...row].map((letter) => {
            const status = statuses[letter];
            return (
              <button
                key={letter}
                type="button"
                className="key"
                data-state={status}
                aria-label={status ? `${letter}, ${status}` : letter}
                disabled={disabled}
                onClick={() => onLetter(letter)}
              >
                {letter}
              </button>
            );
          })}
          {index === 2 && (
            <button
              type="button"
              className="key"
              data-wide="true"
              aria-label="Backspace"
              disabled={disabled}
              onClick={onBackspace}
            >
              <Delete className="size-5" />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
