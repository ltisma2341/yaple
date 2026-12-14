import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { loadAccount, loadHistory, saveAppearance } from "./game/account.server";
import { syncDailyResults } from "./game/daily-results.server";
import { playDaily } from "./game/daily.server";
import { BOARDS } from "./game/leaderboard";
import { loadBoard, loadDailyCounts, saveDisplayName } from "./game/leaderboard.server";
import { loadSpeedState, startSpeedRun, submitSpeedGuess } from "./game/speed.server";

const kindInput = z.object({ kind: z.enum(["daily", "regular"]) });

/** The signed-in player's Speed Rush state: run in progress, runs left today and totals. Never a list of past runs. */
export const getSpeedState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => kindInput.parse(data))
  .handler(async ({ data, context }) => loadSpeedState(context.userId, data.kind));

/** Starts a run. The server picks the word, starts the clock and enforces the free daily limit. */
export const startSpeedRunFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => kindInput.parse(data))
  .handler(async ({ data, context }) => startSpeedRun(context.userId, data.kind));

/** Checks one guess on the server and returns its colours; the word is sent only when the run ends. */
export const submitSpeedGuessFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ runId: z.string().uuid(), guess: z.string().length(5) }).parse(data),
  )
  .handler(async ({ data, context }) => submitSpeedGuess(context.userId, data.runId, data.guess));

/** Saves finished Daily Word games to the player's account and returns their full saved history. */
export const syncDailyResultsFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z
      .object({
        games: z
          .array(
            z.object({ puzzleId: z.string().max(10), guesses: z.array(z.string().max(5)).max(6) }),
          )
          .max(400),
      })
      .parse(data),
  )
  .handler(async ({ data, context }) => syncDailyResults(context.userId, data.games));

/** Whether the signed-in player has Premium, and the look they see. */
export const getAccountFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => loadAccount(context.userId));

/** Saves the player's theme and tile style. Refused on the server for players without Premium. */
export const saveAppearanceFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) =>
    z.object({ theme: z.string().max(20), tileStyle: z.string().max(20) }).parse(data),
  )
  .handler(async ({ data, context }) => saveAppearance(context.userId, data));

/** The player's complete game history. Players without Premium get an empty list. */
export const getHistoryFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => loadHistory(context.userId));

const boardInput = z.object({ board: z.enum(BOARDS) });

/** A worldwide board for a visitor who is not signed in: names, scores and ranks only. */
export const getLeaderboardFn = createServerFn({ method: "POST" })
  .inputValidator((data) => boardInput.parse(data))
  .handler(async ({ data }) => loadBoard(data.board, null));

/** The same board for a signed-in player, with their own row marked and always included. */
export const getMyLeaderboardFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => boardInput.parse(data))
  .handler(async ({ data, context }) => loadBoard(data.board, context.userId));

/** How many players finished a daily puzzle on each attempt. Public: it holds no player details. */
export const getDailyCountsFn = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ puzzleId: z.string().max(10) }).parse(data))
  .handler(async ({ data }) => loadDailyCounts(data.puzzleId));

/** Saves the name shown next to the player's scores on the boards. */
export const saveDisplayNameFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => z.object({ name: z.string().max(40) }).parse(data))
  .handler(async ({ data, context }) => saveDisplayName(context.userId, data.name));

const dailyPlayInput = z.object({
  puzzleId: z.string().max(10),
  guesses: z.array(z.string().max(5)).max(6),
  guess: z.string().length(5).nullable(),
});

/**
 * Daily Word for a visitor who is not signed in: checks one guess and returns tile colours.
 * The word is sent only once the game is over. Nothing is saved for a visitor.
 */
export const playDailyFn = createServerFn({ method: "POST" })
  .inputValidator((data) => dailyPlayInput.parse(data))
  .handler(async ({ data }) => playDaily(null, data));

/** The same for a signed-in player, whose guesses are kept in their account as they play. */
export const playMyDailyFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data) => dailyPlayInput.parse(data))
  .handler(async ({ data, context }) => playDaily(context.userId, data));
