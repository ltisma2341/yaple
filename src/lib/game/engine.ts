import {
  FREE_SPEED_RUNS_PER_DAY,
  MAX_ATTEMPTS,
  SCORE_BY_ATTEMPT,
  SPEED_BASE_SCORE,
  SPEED_MIN_SOLVED_SCORE,
  SPEED_SECONDS_PER_POINT,
  SPEED_WRONG_GUESS_PENALTY,
  WORD_LENGTH,
} from "./config";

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

export type DailyProgress = { status: "playing" | "won" | "lost"; points: number };

/**
 * Where a Daily Word game stands after these guesses, or null when they cannot be a real game:
 * too many, malformed, repeated, or continuing after the word was found.
 */
export function dailyProgress(guesses: readonly string[], answer: string): DailyProgress | null {
  if (guesses.length > MAX_ATTEMPTS) return null;
  if (guesses.some((guess) => guess.length !== WORD_LENGTH || !/^[A-Z]+$/.test(guess))) return null;
  if (new Set(guesses).size !== guesses.length) return null;
  if (guesses.slice(0, -1).includes(answer)) return null;
  const won = guesses.length > 0 && guesses.at(-1) === answer;
  return {
    status: won ? "won" : guesses.length >= MAX_ATTEMPTS ? "lost" : "playing",
    points: won ? scoreForAttempt(guesses.length) : 0,
  };
}

/** Best known mark per letter, for colouring the keyboard. */
export function keyStatuses(
  guesses: readonly string[],
  answer: string,
): Record<string, LetterMark> {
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

/** Same as keyStatuses, for guesses whose marks are already known (the server checked them). */
export function keyStatusesFromMarks(
  guesses: readonly string[],
  marks: readonly (readonly LetterMark[])[],
): Record<string, LetterMark> {
  const out: Record<string, LetterMark> = {};
  guesses.forEach((guess, row) => {
    [...guess.toUpperCase()].forEach((ch, i) => {
      const mark = marks[row]?.[i];
      const prev = out[ch];
      if (mark && (!prev || MARK_RANK[mark] > MARK_RANK[prev])) out[ch] = mark;
    });
  });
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
  return `Yaple #${puzzleNumber} · ${tries} · ${points} pts\n\n${grid}\n\n${url}`;
}

export type SpeedScoreInput = { solved: boolean; elapsedMs: number; wrongGuesses: number };

/** Points lost in a Speed Rush run, split by cause. */
export function speedPenalties(
  elapsedMs: number,
  wrongGuesses: number,
): { time: number; guesses: number } {
  return {
    time: Math.floor(Math.max(0, elapsedMs) / 1000 / SPEED_SECONDS_PER_POINT),
    guesses: Math.max(0, wrongGuesses) * SPEED_WRONG_GUESS_PENALTY,
  };
}

/** Speed Rush points: base score minus time and wrong-guess penalties, never above the base; 0 when not solved. */
export function scoreForSpeedRun({ solved, elapsedMs, wrongGuesses }: SpeedScoreInput): number {
  if (!solved) return 0;
  const penalties = speedPenalties(elapsedMs, wrongGuesses);
  const raw = SPEED_BASE_SCORE - penalties.time - penalties.guesses;
  return Math.min(SPEED_BASE_SCORE, Math.max(SPEED_MIN_SOLVED_SCORE, raw));
}

/** Elapsed time as M:SS.t, for example 1:07.4. */
export function formatElapsed(ms: number): string {
  const tenths = Math.floor(Math.max(0, ms) / 100);
  const minutes = Math.floor(tenths / 600);
  const seconds = Math.floor((tenths % 600) / 10);
  return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths % 10}`;
}

/** Regular Speed Rush runs a player may still start today; null when their plan has no limit. */
export function freeRunsLeft(startedToday: number, unlimited: boolean): number | null {
  if (unlimited) return null;
  return Math.max(0, FREE_SPEED_RUNS_PER_DAY - startedToday);
}
