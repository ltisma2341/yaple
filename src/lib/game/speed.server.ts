import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { MAX_ATTEMPTS, SPEED_STALE_RUN_MS, WORD_LENGTH } from "./config";
import { getDailyAnswer } from "./daily-word.server";
import { isValidWord } from "./dictionary";
import { evaluateGuess, freeRunsLeft, scoreForSpeedRun, type LetterMark } from "./engine";
import { isPremium } from "./plan.server";
import { getDailyPuzzle } from "./puzzle";
import { getDailySpeedWord, pickSpeedWord } from "./speed-words.server";
import { summarizeSpeedRuns } from "./stats";
import type { SpeedSummary } from "./store";

/**
 * Speed Rush on the server: the word, the clock, the score and the free-run limit all live here,
 * so none of them can be changed from the browser. Every function takes the verified user id.
 */
type Admin = SupabaseClient<Database>;
type Row = Database["public"]["Tables"]["speed_runs"]["Row"];
export type ServerSpeedKind = "daily" | "regular";

export type SpeedRunView = {
  id: string;
  kind: ServerSpeedKind;
  puzzleId: string;
  puzzleNumber: number;
  guesses: string[];
  marks: LetterMark[][];
  status: "playing" | "won" | "lost";
  /** Final time for a finished run; time on the clock so far for a run in progress. */
  elapsedMs: number;
  points: number;
  /** Revealed only once the run has ended. */
  word: string | null;
  completedAt: string | null;
};

export type SpeedState = {
  puzzle: { id: string; number: number };
  premium: boolean;
  /** Regular runs left today; null when the plan has no limit. */
  runsLeft: number | null;
  current: SpeedRunView | null;
  /** True once today's Daily Speed Rush has been finished. */
  dailyDone: boolean;
  /**
   * Totals only. Finished runs are never listed here: reviewing past games is a Premium feature,
   * served by loadHistory in account.server.ts, which checks the plan itself.
   */
  summary: SpeedSummary;
};

export type GuessResult =
  { ok: true; state: SpeedState } | { ok: false; reason: "invalid" | "duplicate" | "gone" };
export type StartResult =
  { ok: true; state: SpeedState } | { ok: false; reason: "limit"; state: SpeedState };

async function admin(): Promise<Admin> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function view(row: Row, now: number): SpeedRunView {
  const playing = row.status === "playing";
  return {
    id: row.id,
    kind: row.kind === "daily" ? "daily" : "regular",
    puzzleId: row.puzzle_id,
    puzzleNumber: row.puzzle_number,
    guesses: row.guesses,
    marks: row.guesses.map((guess) => evaluateGuess(guess, row.word)),
    status: row.status === "won" ? "won" : row.status === "lost" ? "lost" : "playing",
    elapsedMs: playing ? Math.max(0, now - Date.parse(row.started_at)) : (row.elapsed_ms ?? 0),
    points: row.points,
    word: playing ? null : row.word,
    completedAt: row.completed_at,
  };
}

/** A regular run left open too long ends as a missed run, so it cannot be kept as a free pause. */
async function expireStaleRuns(db: Admin, userId: string, now: number): Promise<void> {
  await db
    .from("speed_runs")
    .update({
      status: "lost",
      elapsed_ms: SPEED_STALE_RUN_MS,
      points: 0,
      completed_at: new Date(now).toISOString(),
    })
    .eq("user_id", userId)
    .eq("kind", "regular")
    .eq("status", "playing")
    .lt("started_at", new Date(now - SPEED_STALE_RUN_MS).toISOString());
}

export async function loadSpeedState(userId: string, kind: ServerSpeedKind): Promise<SpeedState> {
  return (await readSpeedState(userId, kind)).state;
}

/** `recentWords` stays on the server: it only keeps a new regular run from repeating a word. */
async function readSpeedState(
  userId: string,
  kind: ServerSpeedKind,
  shown?: Row,
  now: number = Date.now(),
): Promise<{ state: SpeedState; recentWords: string[] }> {
  const db = await admin();
  const puzzle = getDailyPuzzle(new Date(now));
  await expireStaleRuns(db, userId, now);

  const [premium, rows] = await Promise.all([
    isPremium(db, userId),
    db
      .from("speed_runs")
      .select("*")
      .eq("user_id", userId)
      .order("started_at", { ascending: false })
      .limit(1000),
  ]);
  if (rows.error) throw new Error("Could not load Speed Rush runs");
  const all = rows.data;

  const startedToday = all.filter(
    (row) => row.kind === "regular" && row.puzzle_id === puzzle.id,
  ).length;
  const open =
    kind === "daily"
      ? all.find((row) => row.kind === "daily" && row.puzzle_id === puzzle.id)
      : all.find((row) => row.kind === "regular" && row.status === "playing");
  const current = shown ? (all.find((row) => row.id === shown.id) ?? shown) : open;
  const result = (row: Row) => ({
    id: row.id,
    solved: row.status === "won",
    elapsedMs: row.elapsed_ms ?? 0,
    points: row.points,
  });
  const done = all.filter((row) => row.status !== "playing");
  const regular = done.filter((row) => row.kind === "regular");
  const daily = done.filter((row) => row.kind === "daily");

  return {
    state: {
      puzzle: { id: puzzle.id, number: puzzle.number },
      premium,
      runsLeft: freeRunsLeft(startedToday, premium),
      current: current ? view(current, now) : null,
      dailyDone: daily.some((row) => row.puzzle_id === puzzle.id),
      summary: summarizeSpeedRuns(daily.map(result), regular.map(result)),
    },
    recentWords: regular.slice(0, 10).map((row) => row.word),
  };
}

export async function startSpeedRun(userId: string, kind: ServerSpeedKind): Promise<StartResult> {
  const db = await admin();
  const now = Date.now();
  const { state: before, recentWords } = await readSpeedState(userId, kind, undefined, now);
  // A run already open (or today's daily run already played) is returned as it is.
  if (before.current) return { ok: true, state: before };
  if (kind === "regular" && before.runsLeft === 0)
    return { ok: false, reason: "limit", state: before };

  const puzzle = getDailyPuzzle(new Date(now));
  const dailyWord = getDailySpeedWord(puzzle.number);
  const word =
    kind === "daily"
      ? dailyWord
      : pickSpeedWord([...recentWords, getDailyAnswer(puzzle.id), dailyWord]);

  // The unique indexes on speed_runs stop a second daily run or a second open regular run.
  const { error } = await db
    .from("speed_runs")
    .insert({ user_id: userId, kind, puzzle_id: puzzle.id, puzzle_number: puzzle.number, word });
  if (error && error.code !== "23505") throw new Error("Could not start the run");
  return { ok: true, state: await loadSpeedState(userId, kind) };
}

export async function submitSpeedGuess(
  userId: string,
  runId: string,
  rawGuess: string,
): Promise<GuessResult> {
  // The clock stops when the guess arrives, before any checks.
  const now = Date.now();
  const db = await admin();
  const guess = rawGuess.toUpperCase();
  if (guess.length !== WORD_LENGTH || !/^[A-Z]+$/.test(guess))
    return { ok: false, reason: "invalid" };

  const { data: run } = await db
    .from("speed_runs")
    .select("*")
    .eq("id", runId)
    .eq("user_id", userId)
    .eq("status", "playing")
    .maybeSingle();
  if (!run) return { ok: false, reason: "gone" };
  const kind: ServerSpeedKind = run.kind === "daily" ? "daily" : "regular";
  if (run.guesses.includes(guess)) return { ok: false, reason: "duplicate" };
  if (guess !== run.word && !(await isValidWord(guess))) return { ok: false, reason: "invalid" };

  const guesses = [...run.guesses, guess];
  const solved = guess === run.word;
  const over = solved || guesses.length >= MAX_ATTEMPTS;
  const elapsedMs = Math.max(0, now - Date.parse(run.started_at));
  const { data: saved, error } = await db
    .from("speed_runs")
    .update(
      over
        ? {
            guesses,
            status: solved ? "won" : "lost",
            elapsed_ms: elapsedMs,
            points: scoreForSpeedRun({
              solved,
              elapsedMs,
              wrongGuesses: solved ? guesses.length - 1 : guesses.length,
            }),
            completed_at: new Date(now).toISOString(),
          }
        : { guesses },
    )
    .eq("id", run.id)
    .eq("status", "playing")
    .select("*")
    .maybeSingle();
  if (error || !saved) return { ok: false, reason: "gone" };
  return { ok: true, state: (await readSpeedState(userId, kind, saved)).state };
}
