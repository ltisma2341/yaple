import { describe, expect, it } from "vitest";

import { buildShareText, evaluateGuess, keyStatuses, scoreForAttempt } from "@/lib/game/engine";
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
    expect(text).toContain("WORD RUSH #3 · 2/6 · 80 pts");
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
