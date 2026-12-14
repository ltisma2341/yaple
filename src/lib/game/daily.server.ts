import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { FIRST_PUZZLE_DATE, WORD_LENGTH } from "./config";
import { getDailyAnswer } from "./daily-word.server";
import { isValidWord } from "./dictionary";
import { dailyProgress, evaluateGuess, type LetterMark } from "./engine";
import { getDailyPuzzle, puzzleIdFor } from "./puzzle";

/**
 * Daily Word on the server: the word never leaves here until a game is over, so it cannot be read
 * from the page. Each guess is checked here and only its tile colours go back to the browser.
 * A signed-in player's guesses are also kept here, so clearing a device cannot undo them.
 */
type Admin = SupabaseClient<Database>;

export type DailyGameView = {
  puzzleId: string;
  puzzleNumber: number;
  guesses: string[];
  marks: LetterMark[][];
  status: "playing" | "won" | "lost";
  points: number;
  /** Revealed only once the game has ended. */
  answer: string | null;
  completedAt: string | null;
};

export type DailyPlayInput = {
  puzzleId: string;
  /** The guesses this device already holds. Used for visitors, and to start a signed-in player's saved game. */
  guesses: string[];
  /** The new guess, or null to only read the game. */
  guess: string | null;
};

export type DailyPlayResult =
  | { ok: true; game: DailyGameView }
  | { ok: false; reason: "invalid" | "duplicate" | "stale" };

/** True for a real puzzle day from the first puzzle up to today. */
export function isPuzzleDay(puzzleId: string, today: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(puzzleId)) return false;
  const date = new Date(`${puzzleId}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || puzzleIdFor(date) !== puzzleId) return false;
  return puzzleId >= FIRST_PUZZLE_DATE && puzzleId <= today;
}

/** What the browser may see of a game: colours for every guess, and the word only when it is over. */
export function dailyView(
  puzzleId: string,
  guesses: readonly string[],
  completedAt: string | null = null,
): DailyGameView | null {
  const answer = getDailyAnswer(puzzleId);
  const progress = dailyProgress(guesses, answer);
  if (!progress) return null;
  const over = progress.status !== "playing";
  return {
    puzzleId,
    puzzleNumber: getDailyPuzzle(new Date(`${puzzleId}T00:00:00Z`)).number,
    guesses: [...guesses],
    marks: guesses.map((guess) => evaluateGuess(guess, answer)),
    status: progress.status,
    points: progress.points,
    answer: over ? answer : null,
    completedAt: over ? completedAt : null,
  };
}

async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** The guesses saved for a signed-in player today: a finished result first, else the game in progress. */
async function loadSaved(
  db: Admin,
  userId: string,
  puzzleId: string,
): Promise<{ guesses: string[]; completedAt: string | null; inProgress: boolean } | null> {
  const [result, progress] = await Promise.all([
    db
      .from("daily_results")
      .select("guesses, completed_at")
      .eq("user_id", userId)
      .eq("puzzle_id", puzzleId)
      .maybeSingle(),
    db
      .from("daily_progress")
      .select("guesses")
      .eq("user_id", userId)
      .eq("puzzle_id", puzzleId)
      .maybeSingle(),
  ]);
  if (result.error || progress.error) throw new Error("Could not load today's game");
  if (result.data)
    return {
      guesses: result.data.guesses,
      completedAt: result.data.completed_at,
      inProgress: false,
    };
  if (progress.data) return { guesses: progress.data.guesses, completedAt: null, inProgress: true };
  return null;
}

/**
 * Reads today's game or adds one guess to it. `userId` is the verified player, or null for a
 * visitor, whose game lives only on their device.
 */
export async function playDaily(
  userId: string | null,
  input: DailyPlayInput,
  now: Date = new Date(),
): Promise<DailyPlayResult> {
  const today = getDailyPuzzle(now);
  if (!isPuzzleDay(input.puzzleId, today.id)) return { ok: false, reason: "stale" };
  const sent = input.guesses.map((guess) => guess.toUpperCase());

  // An earlier day can only be looked at, never played.
  if (input.puzzleId !== today.id) {
    if (input.guess !== null) return { ok: false, reason: "stale" };
    const past = dailyView(input.puzzleId, sent);
    return past ? { ok: true, game: past } : { ok: false, reason: "invalid" };
  }

  const db = userId ? await admin() : null;
  const saved = db && userId ? await loadSaved(db, userId, today.id) : null;
  // What the account holds wins over what the device says.
  const base = saved ? saved.guesses : dailyView(today.id, sent) ? sent : [];
  const current = dailyView(today.id, base, saved?.completedAt ?? null);
  if (!current) return { ok: false, reason: "invalid" };
  if (input.guess === null || current.status !== "playing") return { ok: true, game: current };

  const guess = input.guess.toUpperCase();
  if (guess.length !== WORD_LENGTH || !/^[A-Z]+$/.test(guess))
    return { ok: false, reason: "invalid" };
  if (base.includes(guess)) return { ok: false, reason: "duplicate" };
  if (guess !== getDailyAnswer(today.id) && !(await isValidWord(guess)))
    return { ok: false, reason: "invalid" };

  const guesses = [...base, guess];
  const next = dailyView(today.id, guesses, now.toISOString());
  if (!next) return { ok: false, reason: "invalid" };

  if (db && userId) {
    // Only one request may add guess number N: a second one finds the count already moved on.
    const row = { guesses, guess_count: guesses.length, updated_at: now.toISOString() };
    const written = saved?.inProgress
      ? await db
          .from("daily_progress")
          .update(row)
          .eq("user_id", userId)
          .eq("puzzle_id", today.id)
          .eq("guess_count", base.length)
          .select("user_id")
      : await db
          .from("daily_progress")
          .insert({ user_id: userId, puzzle_id: today.id, ...row })
          .select("user_id");
    if (written.error && written.error.code !== "23505")
      throw new Error("Could not save the guess");
    if (written.error || written.data.length === 0)
      return playDaily(userId, { ...input, guess: null }, now);

    if (next.status !== "playing") {
      const { error } = await db.from("daily_results").upsert(
        {
          user_id: userId,
          puzzle_id: today.id,
          puzzle_number: today.number,
          guesses,
          status: next.status,
          points: next.points,
        },
        { onConflict: "user_id,puzzle_id", ignoreDuplicates: true },
      );
      if (error) throw new Error("Could not save the result");
    }
  }
  return { ok: true, game: next };
}
