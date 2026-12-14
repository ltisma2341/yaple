import { dailyView, isPuzzleDay, type DailyGameView } from "./daily.server";
import { getDailyPuzzle } from "./puzzle";

export type SubmittedGame = { puzzleId: string; guesses: string[] };
/** A finished game as the account holds it, with the tile colours and the word. */
export type SavedDailyResult = DailyGameView & { status: "won" | "lost"; completedAt: string };

/**
 * Checks a finished game played on a device before it is saved to an account; null when it is not
 * a real finished game. Only today's puzzle is accepted: earlier words are no longer secret, so an
 * earlier day sent now could not be trusted on the boards.
 */
export function checkDailyGame(
  game: SubmittedGame,
  now: Date = new Date(),
): (DailyGameView & { status: "won" | "lost" }) | null {
  const today = getDailyPuzzle(now);
  if (!isPuzzleDay(game.puzzleId, today.id) || game.puzzleId !== today.id) return null;
  const view = dailyView(
    today.id,
    game.guesses.map((guess) => guess.toUpperCase()),
  );
  if (!view || view.status === "playing") return null;
  return { ...view, status: view.status };
}

/** Saves today's finished game from the device (the first result for a day is kept) and returns everything saved. */
export async function syncDailyResults(
  userId: string,
  games: SubmittedGame[],
): Promise<SavedDailyResult[]> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const checked = games.flatMap((game) => checkDailyGame(game) ?? []).at(0);
  if (checked) {
    // A game the player began while signed in can only be finished with those same guesses.
    const { data: progress, error: progressError } = await db
      .from("daily_progress")
      .select("guesses")
      .eq("user_id", userId)
      .eq("puzzle_id", checked.puzzleId)
      .maybeSingle();
    if (progressError) throw new Error("Could not save daily results");
    const begun = progress?.guesses ?? [];
    if (begun.every((guess, i) => checked.guesses[i] === guess)) {
      const { error } = await db.from("daily_results").upsert(
        {
          user_id: userId,
          puzzle_id: checked.puzzleId,
          puzzle_number: checked.puzzleNumber,
          guesses: checked.guesses,
          status: checked.status,
          points: checked.points,
        },
        { onConflict: "user_id,puzzle_id", ignoreDuplicates: true },
      );
      if (error) throw new Error("Could not save daily results");
    }
  }
  const { data, error } = await db
    .from("daily_results")
    .select("*")
    .eq("user_id", userId)
    .order("puzzle_id", { ascending: false })
    .limit(1000);
  if (error) throw new Error("Could not load daily results");
  return data.flatMap((row) => {
    const view = dailyView(row.puzzle_id, row.guesses, row.completed_at);
    return view && view.status !== "playing"
      ? [{ ...view, status: view.status, completedAt: row.completed_at }]
      : [];
  });
}
