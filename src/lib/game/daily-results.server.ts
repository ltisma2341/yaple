import { FIRST_PUZZLE_DATE, MAX_ATTEMPTS, WORD_LENGTH } from "./config";
import { scoreForAttempt } from "./engine";
import { getDailyPuzzle, puzzleIdFor } from "./puzzle";

export type SubmittedGame = { puzzleId: string; guesses: string[] };
export type SavedDailyResult = {
  puzzleId: string;
  puzzleNumber: number;
  guesses: string[];
  status: "won" | "lost";
  points: number;
  completedAt: string;
};

/** Checks a finished daily game against that day's word and works out its result; null when it is not a real finished game. */
export function checkDailyGame(
  game: SubmittedGame,
  now: Date = new Date(),
): Omit<SavedDailyResult, "completedAt"> | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(game.puzzleId)) return null;
  const date = new Date(`${game.puzzleId}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || puzzleIdFor(date) !== game.puzzleId) return null;
  if (game.puzzleId < FIRST_PUZZLE_DATE || game.puzzleId > puzzleIdFor(now)) return null;

  const puzzle = getDailyPuzzle(date);
  const guesses = game.guesses.map((guess) => guess.toUpperCase());
  if (guesses.length < 1 || guesses.length > MAX_ATTEMPTS) return null;
  if (guesses.some((guess) => guess.length !== WORD_LENGTH || !/^[A-Z]+$/.test(guess))) return null;
  if (new Set(guesses).size !== guesses.length) return null;
  // The word may only appear as the last guess.
  if (guesses.slice(0, -1).includes(puzzle.answer)) return null;

  const won = guesses.at(-1) === puzzle.answer;
  if (!won && guesses.length < MAX_ATTEMPTS) return null;
  return {
    puzzleId: puzzle.id,
    puzzleNumber: puzzle.number,
    guesses,
    status: won ? "won" : "lost",
    points: won ? scoreForAttempt(guesses.length) : 0,
  };
}

/** Saves the player's finished daily games (the first result for a day is kept) and returns everything saved. */
export async function syncDailyResults(
  userId: string,
  games: SubmittedGame[],
): Promise<SavedDailyResult[]> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const rows = games.flatMap((game) => {
    const checked = checkDailyGame(game);
    return checked
      ? [
          {
            user_id: userId,
            puzzle_id: checked.puzzleId,
            puzzle_number: checked.puzzleNumber,
            guesses: checked.guesses,
            status: checked.status,
            points: checked.points,
          },
        ]
      : [];
  });
  if (rows.length > 0) {
    const { error } = await db
      .from("daily_results")
      .upsert(rows, { onConflict: "user_id,puzzle_id", ignoreDuplicates: true });
    if (error) throw new Error("Could not save daily results");
  }
  const { data, error } = await db
    .from("daily_results")
    .select("*")
    .eq("user_id", userId)
    .order("puzzle_id", { ascending: false })
    .limit(1000);
  if (error) throw new Error("Could not load daily results");
  return data.map((row) => ({
    puzzleId: row.puzzle_id,
    puzzleNumber: row.puzzle_number,
    guesses: row.guesses,
    status: row.status === "won" ? "won" : "lost",
    points: row.points,
    completedAt: row.completed_at,
  }));
}
