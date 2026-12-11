import type { CSSProperties } from "react";

import { MAX_ATTEMPTS, WORD_LENGTH } from "@/lib/game/config";
import type { LetterMark } from "@/lib/game/engine";

type BoardProps = {
  guesses: readonly string[];
  marks: readonly LetterMark[][];
  current: string;
  /** Row whose colours are being revealed right now. */
  revealingRow: number | null;
  /** Row to celebrate after a win. */
  winRow: number | null;
  /** Changes every time an invalid guess is rejected. */
  shakeNonce: number;
};

const COLUMNS = Array.from({ length: WORD_LENGTH }, (_, i) => i);
const ROWS = Array.from({ length: MAX_ATTEMPTS }, (_, i) => i);

export function Board({ guesses, marks, current, revealingRow, winRow, shakeNonce }: BoardProps) {
  return (
    <div className="board" role="grid" aria-label="Game board">
      {ROWS.map((row) => {
        const guess = guesses[row];
        const rowMarks = marks[row];
        const isCurrent = row === guesses.length;
        const letters = guess ?? (isCurrent ? current : "");
        const rowLabel = guess
          ? `Guess ${row + 1}: ${[...guess].map((ch, i) => `${ch} ${rowMarks?.[i] ?? ""}`).join(", ")}`
          : `Guess ${row + 1}${isCurrent ? ", in progress" : ", empty"}`;

        return (
          <div
            key={isCurrent ? `current-${shakeNonce}` : row}
            className="tile-row"
            role="row"
            aria-label={rowLabel}
            data-shake={isCurrent && shakeNonce > 0 ? "true" : undefined}
          >
            {COLUMNS.map((col) => {
              const letter = letters[col] ?? "";
              const state = guess ? (rowMarks?.[col] ?? "absent") : letter ? "filled" : "empty";
              return (
                <div
                  key={col}
                  role="gridcell"
                  className="tile"
                  data-testid={`tile-${row}-${col}`}
                  data-state={state}
                  data-reveal={guess && revealingRow === row ? "true" : undefined}
                  data-win={guess && winRow === row && revealingRow === null ? "true" : undefined}
                  style={{ "--i": col } as CSSProperties}
                >
                  {letter}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
