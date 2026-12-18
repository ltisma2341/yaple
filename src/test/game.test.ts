import { appearanceFor } from "@/lib/game/appearance";
import { personalRecords, summarizePeriod, type HistoryGame } from "@/lib/game/insights";
import { describe, expect, it } from "vitest";

import { getDailyAnswer } from "@/lib/game/daily-word.server";
import { DAILY_WORDS } from "@/lib/game/daily-words.server";
import { dailyView, playDaily } from "@/lib/game/daily.server";
import { cleanDisplayName } from "@/lib/game/leaderboard";
import { betterThanPercent, getDailyResults, percentOf, shareableCounts, summarizeResults } from "@/lib/game/community";
import { buildShareText, evaluateGuess, keyStatuses, freeRunsLeft, scoreForAttempt, scoreForSpeedRun } from "@/lib/game/engine";
import { checkDailyGame } from "@/lib/game/daily-results.server";
import { bestSpeedRun } from "@/lib/game/speed";
import { SPEED_WORDS, getDailySpeedWord } from "@/lib/game/speed-words.server";
import { summarizeSpeedRuns } from "@/lib/game/stats";
import { EMPTY_STATE, type SpeedRun } from "@/lib/game/store";
import { isValidWord } from "@/lib/game/dictionary";
import { getDailyPuzzle } from "@/lib/game/puzzle";
import { computeStats } from "@/lib/game/stats";
import type { GameRecord } from "@/lib/game/store";

describe("scoring", () => {
  it("awards 100, 80, 65, 50, 35, 20 for attempts one to six", () => {
    expect([1, 2, 3, 4, 5, 6].map(scoreForAttempt)).toEqual([100, 80, 65, 50, 35, 20]);
  });

  it("awards 0 for a failed puzzle", () => {
    expect(scoreForAttempt(null)).toBe(0);
  });
});

describe("tile colours", () => {
  it("marks right position green, wrong position yellow and missing letters gray", () => {
    expect(evaluateGuess("BALES", "BLAZE")).toEqual(["correct", "present", "present", "present", "absent"]);
  });

  it("counts a repeated letter only as often as the answer has it", () => {
    expect(evaluateGuess("EERIE", "BLAZE")).toEqual(["absent", "absent", "absent", "absent", "correct"]);
    expect(evaluateGuess("LLAMA", "BLAZE")).toEqual(["absent", "correct", "correct", "absent", "absent"]);
  });

  it("keeps the best mark per letter for the keyboard", () => {
    expect(keyStatuses(["BALES", "BLAZE"], "BLAZE")).toMatchObject({ A: "correct", S: "absent", B: "correct" });
  });
});

describe("guess validation", () => {
  it("accepts real five-letter words and rejects made-up ones", async () => {
    expect(await isValidWord("crane")).toBe(true);
    expect(await isValidWord("BLAZE")).toBe(true);
    expect(await isValidWord("QWERT")).toBe(false);
  });
});

describe("sharing", () => {
  it("never reveals the answer or guessed letters", () => {
    const rows = ["CRANE", "BLAZE"].map((g) => evaluateGuess(g, "BLAZE"));
    const text = buildShareText({ puzzleNumber: 3, rows, won: true, points: 80, url: "https://example.com" });
    expect(text).toContain("Yaple #3 · 2/6 · 80 pts");
    expect(text).toContain("🟩🟩🟩🟩🟩");
    expect(text).not.toMatch(/BLAZE|CRANE/i);
  });
});

describe("daily puzzle", () => {
  it("is the same for every player on the same UTC day", () => {
    const a = getDailyPuzzle(new Date("2026-12-12T00:05:00Z"));
    const b = getDailyPuzzle(new Date("2026-12-12T23:55:00Z"));
    expect(a).toEqual(b);
    expect(a.number).toBe(2);
  });
});

describe("statistics", () => {
  const game = (n: number, status: "won" | "lost", tries: number): GameRecord => ({
    puzzleId: `d${n}`,
    puzzleNumber: n,
    guesses: Array.from({ length: tries }, () => "CRANE"),
    marks: [],
    answer: null,
    status,
    points: status === "won" ? scoreForAttempt(tries) : 0,
    completedAt: null,
  });

  it("totals points and tracks streaks across consecutive days", () => {
    const stats = computeStats([game(1, "won", 3), game(2, "lost", 6), game(3, "won", 1), game(4, "won", 2)], 5);
    expect(stats.played).toBe(4);
    expect(stats.winRate).toBe(75);
    expect(stats.totalPoints).toBe(65 + 0 + 100 + 80);
    expect(stats.currentStreak).toBe(2);
    expect(stats.bestStreak).toBe(2);
    expect(stats.distribution).toEqual([1, 1, 1, 0, 0, 0]);
  });

  it("ends the current streak after a missed day", () => {
    expect(computeStats([game(1, "won", 3)], 3).currentStreak).toBe(0);
  });
});

describe("speed rush scoring", () => {
  it("starts at 100 and never awards more", () => {
    expect(scoreForSpeedRun({ solved: true, elapsedMs: 0, wrongGuesses: 0 })).toBe(100);
    expect(scoreForSpeedRun({ solved: true, elapsedMs: 1500, wrongGuesses: 0 })).toBe(100);
  });

  it("takes 1 point per 2 seconds and 10 per wrong guess", () => {
    expect(scoreForSpeedRun({ solved: true, elapsedMs: 20_000, wrongGuesses: 0 })).toBe(90);
    expect(scoreForSpeedRun({ solved: true, elapsedMs: 20_000, wrongGuesses: 2 })).toBe(70);
    expect(scoreForSpeedRun({ solved: true, elapsedMs: 41_900, wrongGuesses: 3 })).toBe(50);
  });

  it("gives a slow solve a small score and a failed run zero", () => {
    expect(scoreForSpeedRun({ solved: true, elapsedMs: 600_000, wrongGuesses: 5 })).toBe(5);
    expect(scoreForSpeedRun({ solved: false, elapsedMs: 5_000, wrongGuesses: 6 })).toBe(0);
  });

  it("uses only words players can also type as guesses", async () => {
    for (const word of SPEED_WORDS) expect(await isValidWord(word), word).toBe(true);
    expect(new Set(SPEED_WORDS).size).toBe(SPEED_WORDS.length);
  });

  it("ranks the best run by points, then by time", () => {
    const run = (id: string, points: number, elapsedMs: number): SpeedRun => ({
      id,
      word: "CRANE",
      guesses: ["CRANE"],
      solved: points > 0,
      elapsedMs,
      points,
      completedAt: "2026-12-11T00:00:00.000Z",
    });
    expect(bestSpeedRun([run("a", 70, 9000), run("b", 80, 30_000), run("c", 80, 12_000)])?.id).toBe("c");
    expect(bestSpeedRun([])).toBeNull();
  });
});

describe("daily player statistics", () => {
  const results = [1, 3, 3, 4, 4, 4, 6, null, null, 2].map((attempts) => ({ attempts }));

  it("counts solves per attempt, failures and the average attempts of solvers", () => {
    const summary = summarizeResults(results);
    expect(summary.total).toBe(10);
    expect(summary.distribution).toEqual([1, 1, 2, 3, 0, 1]);
    expect(summary.failed).toBe(2);
    expect(summary.averageAttempts).toBeCloseTo(27 / 8);
    expect(percentOf(summary.distribution[3] ?? 0, summary.total)).toBe(30);
    expect(percentOf(summary.failed, summary.total)).toBe(20);
  });

  it("ranks a player against those who needed more attempts or failed", () => {
    const summary = summarizeResults(results);
    expect(betterThanPercent(summary, 3)).toBe(60);
    expect(betterThanPercent(summary, 1)).toBe(90);
    expect(betterThanPercent(summary, null)).toBe(0);
  });

  it("counts exactly the players the server reports and invents nothing", () => {
    expect(getDailyResults([])).toEqual([]);
    const summary = summarizeResults(
      getDailyResults([
        { attempts: 2, players: 3 },
        { attempts: null, players: 1 },
      ]),
    );
    expect(summary.total).toBe(4);
    expect(summary.distribution[1]).toBe(3);
    expect(summary.failed).toBe(1);
  });

  it("withholds the breakdown by attempt until 10 games are finished", () => {
    expect(shareableCounts([{ attempts: 3, players: 9 }])).toEqual({ total: 9, counts: [] });
    const ten = [
      { attempts: 3, players: 9 },
      { attempts: null, players: 1 },
    ];
    expect(shareableCounts(ten)).toEqual({ total: 10, counts: ten });
  });
});

describe("free regular speed runs", () => {
  it("gives a free player 3 runs a day and never goes below zero", () => {
    expect([0, 1, 2, 3, 4].map((started) => freeRunsLeft(started, false))).toEqual([3, 2, 1, 0, 0]);
  });

  it("does not limit a Premium player", () => {
    expect(freeRunsLeft(0, true)).toBeNull();
    expect(freeRunsLeft(50, true)).toBeNull();
  });
});

describe("saving daily results to an account", () => {
  const now = new Date("2026-12-13T10:00:00Z");

  it("works out the result on the server from the guesses", () => {
    expect(checkDailyGame({ puzzleId: "2026-12-13", guesses: ["crane", "BLAZE"] }, now)).toMatchObject({
      puzzleId: "2026-12-13",
      puzzleNumber: 3,
      guesses: ["CRANE", "BLAZE"],
      status: "won",
      points: 80,
    });
    const miss = ["CRANE", "STONE", "HOUSE", "LIGHT", "MUSIC", "PLANT"];
    expect(checkDailyGame({ puzzleId: "2026-12-13", guesses: miss }, now)).toMatchObject({ status: "lost", points: 0 });
  });

  it("rejects unfinished, future, malformed and tampered games", () => {
    expect(checkDailyGame({ puzzleId: "2026-12-13", guesses: ["CRANE"] }, now)).toBeNull();
    expect(checkDailyGame({ puzzleId: "2026-12-14", guesses: ["BLAZE"] }, now)).toBeNull();
    expect(checkDailyGame({ puzzleId: "2026-12-10", guesses: ["BLAZE"] }, now)).toBeNull();
    expect(checkDailyGame({ puzzleId: "yesterday", guesses: ["BLAZE"] }, now)).toBeNull();
    expect(checkDailyGame({ puzzleId: "2026-12-13", guesses: ["BLAZE", "CRANE"] }, now)).toBeNull();
    expect(checkDailyGame({ puzzleId: "2026-12-13", guesses: ["BLAZ3"] }, now)).toBeNull();
  });

  it("does not accept a game for an earlier day, whose word is no longer secret", () => {
    expect(checkDailyGame({ puzzleId: "2026-12-12", guesses: ["BLAZE"] }, now)).toBeNull();
  });
});

describe("daily word checked on the server", () => {
  const now = new Date("2026-12-13T10:00:00Z");
  const today = "2026-12-13";

  it("returns tile colours for a guess and keeps the word back while the game is on", async () => {
    const result = await playDaily(null, { puzzleId: today, guesses: [], guess: "crane" }, now);
    expect(result).toMatchObject({ ok: true, game: { guesses: ["CRANE"], status: "playing", answer: null, points: 0 } });
    expect(result.ok && result.game.marks).toEqual([evaluateGuess("CRANE", "BLAZE")]);
    expect(JSON.stringify(result)).not.toContain("BLAZE");
  });

  it("reveals the word only when the game is won or the attempts run out", async () => {
    const win = await playDaily(null, { puzzleId: today, guesses: ["CRANE"], guess: "BLAZE" }, now);
    expect(win).toMatchObject({ ok: true, game: { status: "won", points: 80, answer: "BLAZE" } });
    const five = ["CRANE", "STONE", "HOUSE", "LIGHT", "MUSIC"];
    expect(dailyView(today, five)?.answer).toBeNull();
    const lost = await playDaily(null, { puzzleId: today, guesses: five, guess: "PLANT" }, now);
    expect(lost).toMatchObject({ ok: true, game: { status: "lost", points: 0, answer: "BLAZE" } });
  });

  it("refuses made-up words, repeats and guesses for another day", async () => {
    expect(await playDaily(null, { puzzleId: today, guesses: [], guess: "QWERT" }, now)).toEqual({ ok: false, reason: "invalid" });
    expect(await playDaily(null, { puzzleId: today, guesses: ["CRANE"], guess: "CRANE" }, now)).toEqual({ ok: false, reason: "duplicate" });
    expect(await playDaily(null, { puzzleId: "2026-12-12", guesses: [], guess: "CRANE" }, now)).toEqual({ ok: false, reason: "stale" });
    expect(await playDaily(null, { puzzleId: "2026-12-14", guesses: [], guess: null }, now)).toEqual({ ok: false, reason: "stale" });
  });

  it("gives no seventh attempt and nothing after the word was found", async () => {
    const six = ["CRANE", "STONE", "HOUSE", "LIGHT", "MUSIC", "PLANT"];
    const after = await playDaily(null, { puzzleId: today, guesses: six, guess: "BLAZE" }, now);
    expect(after).toMatchObject({ ok: true, game: { status: "lost", guesses: six } });
    expect(dailyView(today, ["BLAZE", "CRANE"])).toBeNull();
  });
});

describe("daily speed rush", () => {
  it("uses one word per day that changes the next day and differs from the daily word", () => {
    expect(getDailySpeedWord(5)).toBe(getDailySpeedWord(5));
    expect(getDailySpeedWord(5)).not.toBe(getDailySpeedWord(6));
    const year = new Set(Array.from({ length: SPEED_WORDS.length }, (_, i) => getDailySpeedWord(i + 1)));
    expect(year.size).toBe(SPEED_WORDS.length);
    expect(year.has(getDailyAnswer(getDailyPuzzle().id))).toBe(false);
  });

  it("totals daily runs separately from regular runs", () => {
    const run = (points: number, elapsedMs: number, n: number) => ({
      id: `${n}`,
      word: "CRANE",
      guesses: ["CRANE"],
      solved: points > 0,
      elapsedMs,
      points,
      completedAt: "2026-12-11T00:00:00.000Z",
      puzzleId: `d${n}`,
      puzzleNumber: n,
    });
    const stats = summarizeSpeedRuns(
      [run(80, 20_000, 1), run(0, 50_000, 2), run(90, 12_000, 3)],
      [run(60, 30_000, 9), run(60, 25_000, 10), run(0, 5_000, 11)],
    );
    // Totals only: what every signed-in player receives holds no word and no guesses.
    expect(JSON.stringify(stats)).not.toContain("CRANE");
    expect(stats).toEqual({
      dailyPlayed: 3,
      dailySolved: 2,
      dailyPoints: 170,
      bestDailyTimeMs: 12_000,
      freeRuns: 3,
      bestFreePoints: 60,
      bestFree: { id: "10", points: 60, elapsedMs: 25_000, solved: true },
    });
  });
});

describe("premium insights", () => {
  const game = (over: Partial<HistoryGame>): HistoryGame => ({
    id: Math.random().toString(36),
    mode: "daily",
    word: "BLAZE",
    date: "2026-12-11",
    solved: true,
    guesses: ["BLAZE"],
    elapsedMs: null,
    points: 100,
    ...over,
  });
  const games = [
    game({ date: "2026-12-11", guesses: ["CRANE", "BLAZE"], points: 80 }),
    game({ date: "2026-12-12", guesses: ["CRANE", "SLATE", "MOUTH", "BLAZE"], points: 50 }),
    game({ date: "2026-12-12", mode: "dailySpeed", guesses: ["APPLE"], elapsedMs: 20_000, points: 90 }),
    game({ date: "2026-12-12", mode: "speed", guesses: ["A", "B", "C"], elapsedMs: 40_000, points: 60 }),
    game({ date: "2026-12-12", mode: "speed", solved: false, guesses: ["A", "B", "C", "D", "E", "F"], elapsedMs: 90_000, points: 0 }),
  ];

  it("works out win rate, average attempts, average time and daily completion for a period", () => {
    const week = summarizePeriod(games, 7, "2026-12-12");
    expect(week.days).toHaveLength(7);
    expect(week.played).toBe(5);
    expect(week.winRate).toBe(80);
    expect(week.averageAttempts).toBe(2.5);
    expect(week.averageTimeMs).toBe(30_000);
    expect(week.points).toBe(280);
    // The first puzzle was on 11 Dec, so only two days of the week had a Daily Word.
    expect([week.dailyCompleted, week.dailyDays, week.completionRate]).toEqual([2, 2, 100]);
    expect(week.days.at(-1)).toMatchObject({ date: "2026-12-12", played: 4, solved: 3, points: 200 });
  });

  it("leaves out games before the period", () => {
    expect(summarizePeriod(games, 1, "2026-12-13").played).toBe(0);
    expect(summarizePeriod([], 30, "2026-12-12").winRate).toBeNull();
  });

  it("finds the fastest solve, best score, longest daily streak and best week", () => {
    const records = personalRecords([
      ...games,
      game({ date: "2026-12-14", points: 100 }),
      game({ date: "2026-12-15", solved: false, guesses: ["A", "B", "C", "D", "E", "F"], points: 0 }),
    ]);
    expect(records.fastest?.elapsedMs).toBe(20_000);
    expect(records.bestScore).toMatchObject({ points: 100, date: "2026-12-14" });
    expect(records.longestDailyStreak).toBe(2);
    // 11–12 Dec fall in the week starting Monday 7 Dec.
    expect(records.bestWeek).toEqual({ start: "2026-12-07", points: 280, played: 5 });
  });

  it("gives players without Premium the standard look, whatever is saved", () => {
    const saved = { theme: "violet", tileStyle: "round" };
    expect(appearanceFor(false, saved)).toEqual({ theme: "navy", tileStyle: "classic" });
    expect(appearanceFor(true, saved)).toEqual({ theme: "violet", tileStyle: "round" });
    expect(appearanceFor(true, { theme: "hacked", tileStyle: null })).toEqual({ theme: "navy", tileStyle: "classic" });
  });
});

describe("daily word rotation", () => {
  it("gives every day from launch its own word, the same for everyone", () => {
    const day = (d: string) => getDailyPuzzle(new Date(`${d}T12:00:00Z`));
    expect(getDailyAnswer("2026-12-13")).toBe("BLAZE");
    expect(getDailyAnswer("2026-12-14")).toBe(DAILY_WORDS[0]);
    expect(getDailyAnswer("2026-12-15")).toBe(DAILY_WORDS[1]);
    expect(day("2026-12-14").number).toBe(4);
    expect(day("2026-12-14")).toEqual(getDailyPuzzle(new Date("2026-12-14T23:59:00Z")));
  });

  it("uses only real dictionary words, none repeated and none shared with Speed Rush", async () => {
    expect(DAILY_WORDS.length).toBeGreaterThan(365);
    expect(new Set(DAILY_WORDS).size).toBe(DAILY_WORDS.length);
    const speed = new Set<string>(SPEED_WORDS);
    for (const word of DAILY_WORDS) {
      expect(word).toMatch(/^[A-Z]{5}$/);
      expect(speed.has(word)).toBe(false);
      expect(await isValidWord(word)).toBe(true);
    }
  });
});

describe("leaderboard names", () => {
  it("tidies a display name and refuses one that is too short", () => {
    expect(cleanDisplayName("  Luka   T.  ")).toBe("Luka T.");
    expect(cleanDisplayName("<b>x</b>")).toBe("bxb");
    expect(cleanDisplayName("a")).toBeNull();
    expect(cleanDisplayName("abcdefghijklmnopqrstuvwxyz")).toHaveLength(20);
  });
});
