import { appearanceFor, parseAppearance, type Appearance } from "./appearance";
import type { HistoryGame } from "./insights";
import { isPremium } from "./plan.server";
import { getDailyPuzzle } from "./puzzle";

/** Premium-only account data. Every function takes the verified user id and checks the plan itself. */
export type AccountView = {
  premium: boolean;
  appearance: Appearance;
  /** The name shown on the leaderboards; null until the player picks one. */
  displayName: string | null;
};
export type HistoryView = { premium: boolean; games: HistoryGame[] };
export type SaveAppearanceResult =
  { ok: true; appearance: Appearance } | { ok: false; reason: "premium" };

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function loadAccount(userId: string): Promise<AccountView> {
  const db = await admin();
  const [premium, settings] = await Promise.all([
    isPremium(db, userId),
    db.from("user_settings").select("theme, tile_style, display_name").eq("user_id", userId).maybeSingle(),
  ]);
  const saved = settings.data
    ? { theme: settings.data.theme, tileStyle: settings.data.tile_style }
    : null;
  return {
    premium,
    appearance: appearanceFor(premium, saved),
    displayName: settings.data?.display_name ?? null,
  };
}

export async function saveAppearance(
  userId: string,
  input: { theme: string; tileStyle: string },
): Promise<SaveAppearanceResult> {
  const db = await admin();
  if (!(await isPremium(db, userId))) return { ok: false, reason: "premium" };
  const appearance = parseAppearance(input.theme, input.tileStyle);
  const { error } = await db.from("user_settings").upsert({
    user_id: userId,
    theme: appearance.theme,
    tile_style: appearance.tileStyle,
    updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Could not save the look");
  return { ok: true, appearance };
}

/** Every finished game in the account, newest first. Free players get none: history is a Premium feature. */
export async function loadHistory(userId: string): Promise<HistoryView> {
  const db = await admin();
  if (!(await isPremium(db, userId))) return { premium: false, games: [] };

  const [daily, speed] = await Promise.all([
    db
      .from("daily_results")
      .select("puzzle_id, guesses, status, points")
      .eq("user_id", userId)
      .order("puzzle_id", { ascending: false })
      .limit(1000),
    db
      .from("speed_runs")
      .select("id, kind, puzzle_id, word, guesses, status, elapsed_ms, points, started_at")
      .eq("user_id", userId)
      .neq("status", "playing")
      .order("started_at", { ascending: false })
      .limit(1000),
  ]);
  if (daily.error || speed.error) throw new Error("Could not load game history");

  const games: HistoryGame[] = [
    ...speed.data.map(
      (row): HistoryGame => ({
        id: row.id,
        mode: row.kind === "daily" ? "dailySpeed" : "speed",
        word: row.word,
        date: row.puzzle_id,
        solved: row.status === "won",
        guesses: row.guesses,
        elapsedMs: row.elapsed_ms ?? 0,
        points: row.points,
      }),
    ),
    ...daily.data.map(
      (row): HistoryGame => ({
        id: `daily-${row.puzzle_id}`,
        mode: "daily",
        word: getDailyPuzzle(new Date(`${row.puzzle_id}T00:00:00Z`)).answer,
        date: row.puzzle_id,
        solved: row.status === "won",
        guesses: row.guesses,
        elapsedMs: null,
        points: row.points,
      }),
    ),
  ];
  // Rows arrive newest first within each mode; a stable sort by day keeps that order inside a day.
  return { premium: true, games: games.sort((a, b) => b.date.localeCompare(a.date)) };
}
