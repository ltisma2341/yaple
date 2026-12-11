import { describe, expect, it } from "vitest";

import { betterThanPercent, getDailyResults, percentOf, summarizeResults } from "@/lib/game/community";
import { buildShareText, evaluateGuess, keyStatuses, scoreForAttempt, scoreForSpeedRun } from "@/lib/game/engine";
import { SPEED_WORDS, bestSpeedRun, freeRunsLeft, getDailySpeedWord } from "@/lib/game/speed";
import { computeSpeedStats } from "@/lib/game/stats";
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

  it("leaves unfinished games out and invents nothing", () => {
    const base = { puzzleId: "d1", puzzleNumber: 1, points: 0, completedAt: null };
    const playing = { ...EMPTY_STATE, games: { d1: { ...base, guesses: ["CRANE"], status: "playing" as const } } };
    const won = { ...EMPTY_STATE, games: { d1: { ...base, guesses: ["CRANE", "BLAZE"], status: "won" as const } } };
    expect(getDailyResults(playing, "d1")).toEqual([]);
    expect(getDailyResults(EMPTY_STATE, "d1")).toEqual([]);
    expect(getDailyResults(won, "d1")).toEqual([{ attempts: 2 }]);
  });
});

describe("free regular speed runs", () => {
  const day = Date.UTC(2026, 11, 11);
  const runAt = (startedAt: number): SpeedRun => ({
    id: `${startedAt}`,
    word: "CRANE",
    guesses: ["CRANE"],
    solved: true,
    elapsedMs: 4000,
    points: 98,
    completedAt: new Date(startedAt + 4000).toISOString(),
  });
  const noon = day + 12 * 3_600_000;

  it("gives a free player 3 runs a day", () => {
    expect(freeRunsLeft(EMPTY_STATE, noon)).toBe(3);
    expect(freeRunsLeft({ ...EMPTY_STATE, speedRuns: [runAt(day + 1000)] }, noon)).toBe(2);
    const three = { ...EMPTY_STATE, speedRuns: [runAt(day + 1000), runAt(day + 2000), runAt(day + 3000)] };
    expect(freeRunsLeft(three, noon)).toBe(0);
  });

  it("counts a run still in progress and never goes below zero", () => {
    const open = { word: "CRANE", startedAt: day + 9000, guesses: [] };
    const state = { ...EMPTY_STATE, speedRuns: [runAt(day + 1000), runAt(day + 2000)], speedActive: open };
    expect(freeRunsLeft(state, noon)).toBe(0);
    expect(freeRunsLeft({ ...state, speedRuns: [...state.speedRuns, runAt(day + 3000)] }, noon)).toBe(0);
  });

  it("starts fresh the next day", () => {
    const three = { ...EMPTY_STATE, speedRuns: [runAt(day + 1000), runAt(day + 2000), runAt(day + 3000)] };
    expect(freeRunsLeft(three, noon + 86_400_000)).toBe(3);
  });
});

describe("daily speed rush", () => {
  it("uses one word per day that changes the next day and differs from the daily word", () => {
    expect(getDailySpeedWord(5)).toBe(getDailySpeedWord(5));
    expect(getDailySpeedWord(5)).not.toBe(getDailySpeedWord(6));
    const year = new Set(Array.from({ length: SPEED_WORDS.length }, (_, i) => getDailySpeedWord(i + 1)));
    expect(year.size).toBe(SPEED_WORDS.length);
    expect(year.has(getDailyPuzzle().answer)).toBe(false);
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
    const stats = computeSpeedStats({
      dailySpeedRuns: { d1: run(80, 20_000, 1), d2: run(0, 50_000, 2), d3: run(90, 12_000, 3) },
      speedRuns: [run(60, 30_000, 9)],
    });
    expect(stats).toEqual({
      dailyPlayed: 3,
      dailySolved: 2,
      dailyPoints: 170,
      bestDailyTimeMs: 12_000,
      freeRuns: 1,
      bestFreePoints: 60,
    });
  });
});
