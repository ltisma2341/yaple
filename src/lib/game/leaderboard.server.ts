import { shareableCounts, type DailyCounts } from "./community";
import { FIRST_PUZZLE_DATE } from "./config";
import { BOARD_SIZE, cleanDisplayName, type Board, type BoardView } from "./leaderboard";
import { getDailyPuzzle, puzzleIdFor } from "./puzzle";

/**
 * The worldwide boards. Rankings are worked out in the database from finished games only, and the
 * browser receives names, scores and ranks: never an email address or an account id.
 */
const NOBODY = "00000000-0000-0000-0000-000000000000";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** One board. `userId` is the verified viewer, or null for a visitor who is not signed in. */
export async function loadBoard(board: Board, userId: string | null): Promise<BoardView> {
  const db = await admin();
  const puzzle = getDailyPuzzle();
  const { data, error } = await db.rpc("leaderboard", {
    p_board: board,
    p_puzzle_id: puzzle.id,
    p_limit: BOARD_SIZE,
    p_user: userId ?? NOBODY,
  });
  if (error) throw new Error("Could not load the leaderboard");
  return {
    puzzle: { id: puzzle.id, number: puzzle.number },
    rows: data.map((row) => ({
      rank: Number(row.pos),
      name: row.name ?? null,
      premium: row.premium === true,
      isYou: row.is_you === true,
      points: Number(row.points),
      games: Number(row.games),
      attempts: row.attempts ?? null,
      elapsedMs: row.elapsed_ms ?? null,
      solved: row.solved ?? null,
    })),
  };
}

/** How many players solved a daily puzzle on each attempt, or missed it. Never includes the word. */
export async function loadDailyCounts(puzzleId: string): Promise<DailyCounts> {
  const today = puzzleIdFor(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(puzzleId) || puzzleId < FIRST_PUZZLE_DATE || puzzleId > today)
    return { total: 0, counts: [] };
  const db = await admin();
  const { data, error } = await db.rpc("daily_attempts", { p_puzzle_id: puzzleId });
  if (error) throw new Error("Could not load today's player statistics");
  return shareableCounts(
    data.map((row) => ({ attempts: row.attempts ?? null, players: Number(row.players) })),
  );
}

export type SaveNameResult = { ok: true; name: string } | { ok: false; reason: "invalid" };

export async function saveDisplayName(userId: string, raw: string): Promise<SaveNameResult> {
  const name = cleanDisplayName(raw);
  if (!name) return { ok: false, reason: "invalid" };
  const db = await admin();
  const { error } = await db
    .from("user_settings")
    .upsert({ user_id: userId, display_name: name, updated_at: new Date().toISOString() });
  if (error) throw new Error("Could not save the display name");
  return { ok: true, name };
}
