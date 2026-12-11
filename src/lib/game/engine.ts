import { MAX_ATTEMPTS, SCORE_BY_ATTEMPT } from "./config";

export type LetterMark = "correct" | "present" | "absent";

const MARK_RANK: Record<LetterMark, number> = { absent: 0, present: 1, correct: 2 };
const MARK_EMOJI: Record<LetterMark, string> = { correct: "🟩", present: "🟨", absent: "⬛" };

/** Marks each letter of a guess, counting repeated letters only as often as the answer has them. */
export function evaluateGuess(guess: string, answer: string): LetterMark[] {
  const g = [...guess.toUpperCase()];
  const a = [...answer.toUpperCase()];
  const marks: LetterMark[] = g.map(() => "absent");
  const remaining = new Map<string, number>();

  a.forEach((ch, i) => {
    if (g[i] === ch) marks[i] = "correct";
    else remaining.set(ch, (remaining.get(ch) ?? 0) + 1);
  });
  g.forEach((ch, i) => {
    if (marks[i] === "correct") return;
    const left = remaining.get(ch) ?? 0;
    if (left > 0) {
      marks[i] = "present";
      remaining.set(ch, left - 1);
    }
  });
  return marks;
}

/** Points for solving on the given attempt (1-6); 0 for a failed puzzle. */
export function scoreForAttempt(attempt: number | null): number {
  if (attempt === null || attempt < 1 || attempt > MAX_ATTEMPTS) return 0;
  return SCORE_BY_ATTEMPT[attempt - 1] ?? 0;
}

/** Best known mark per letter, for colouring the keyboard. */
export function keyStatuses(guesses: readonly string[], answer: string): Record<string, LetterMark> {
  const out: Record<string, LetterMark> = {};
  for (const guess of guesses) {
    const marks = evaluateGuess(guess, answer);
    [...guess.toUpperCase()].forEach((ch, i) => {
      const mark = marks[i];
      const prev = out[ch];
      if (mark && (!prev || MARK_RANK[mark] > MARK_RANK[prev])) out[ch] = mark;
    });
  }
  return out;
}

export type ShareInput = {
  puzzleNumber: number;
  rows: readonly LetterMark[][];
  won: boolean;
  points: number;
  url: string;
};

/** Spoiler-free result: coloured squares only, never letters. */
export function buildShareText({ puzzleNumber, rows, won, points, url }: ShareInput): string {
  const grid = rows.map((row) => row.map((m) => MARK_EMOJI[m]).join("")).join("\n");
  const tries = won ? `${rows.length}/${MAX_ATTEMPTS}` : `X/${MAX_ATTEMPTS}`;
  return `WORD RUSH #${puzzleNumber} · ${tries} · ${points} pts\n\n${grid}\n\n${url}`;
}
