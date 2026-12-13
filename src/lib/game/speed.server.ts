import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

import { MAX_ATTEMPTS, SPEED_STALE_RUN_MS, WORD_LENGTH } from "./config";
import { isValidWord } from "./dictionary";
import { evaluateGuess, freeRunsLeft, scoreForSpeedRun, type LetterMark } from "./engine";
import { isPremium } from "./plan.server";
import { getDailyPuzzle } from "./puzzle";
import { getDailySpeedWord, pickSpeedWord } from "./speed-words.server";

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

export type FinishedRun = {
  id: string;
  word: string;
  guesses: string[];
  solved: boolean;
  elapsedMs: number;
  points: number;
  completedAt: string;
  puzzleId: string;
  puzzleNumber: number;
};

export type SpeedState = {
  puzzle: { id: string; number: number };
  premium: boolean;
  /** Regular runs left today; null when the plan has no limit. */
  runsLeft: number | null;
  current: SpeedRunView | null;
  history: { regular: FinishedRun[]; daily: FinishedRun[] };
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

function finished(row: Row): FinishedRun {
  return {
    id: row.id,
    word: row.word,
    guesses: row.guesses,
    solved: row.status === "won",
    elapsedMs: row.elapsed_ms ?? 0,
    points: row.points,
    completedAt: row.completed_at ?? row.started_at,
    puzzleId: row.puzzle_id,
    puzzleNumber: row.puzzle_number,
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

/**
 * What the browser receives. Reviewing past games is a Premium feature, so a free player's
 * finished runs keep their scores and times but not the words or the guesses.
 */
function forPlayer(state: SpeedState): SpeedState {
  if (state.premium) return state;
  const hide = (run: FinishedRun): FinishedRun => ({
    ...run,
    word: "",
    guesses: run.guesses.map(() => ""),
  });
  return {
    ...state,
    history: { regular: state.history.regular.map(hide), daily: state.history.daily.map(hide) },
  };
}

export async function loadSpeedState(
  userId: string,
  kind: ServerSpeedKind,
): Promise<SpeedState> {
  return forPlayer(await readSpeedState(userId, kind));
}

async function readSpeedState(
  userId: string,
  kind: ServerSpeedKind,
  shown?: Row,
  now: number = Date.now(),
): Promise<SpeedState> {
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
  const done = all.filter((row) => row.status !== "playing");

  return {
    puzzle: { id: puzzle.id, number: puzzle.number },
    premium,
    runsLeft: freeRunsLeft(startedToday, premium),
    current: current ? view(current, now) : null,
    history: {
      regular: done
        .filter((row) => row.kind === "regular")
        .map(finished)
        .reverse(),
      daily: done.filter((row) => row.kind === "daily").map(finished),
    },
  };
}

export async function startSpeedRun(userId: string, kind: ServerSpeedKind): Promise<StartResult> {
  const db = await admin();
  const now = Date.now();
  const before = await readSpeedState(userId, kind, undefined, now);
  // A run already open (or today's daily run already played) is returned as it is.
  if (before.current) return { ok: true, state: forPlayer(before) };
  if (kind === "regular" && before.runsLeft === 0)
    return { ok: false, reason: "limit", state: forPlayer(before) };

  const puzzle = getDailyPuzzle(new Date(now));
  const dailyWord = getDailySpeedWord(puzzle.number);
  const word =
    kind === "daily"
      ? dailyWord
      : pickSpeedWord([
          ...before.history.regular.slice(-10).map((run) => run.word),
          puzzle.answer,
          dailyWord,
        ]);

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
  return { ok: true, state: forPlayer(await readSpeedState(userId, kind, saved)) };
}
