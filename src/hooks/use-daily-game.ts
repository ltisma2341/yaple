import { useCallback, useEffect, useMemo, useState } from "react";

import { MAX_ATTEMPTS, WORD_LENGTH } from "@/lib/game/config";
import { isValidWord, preloadDictionary } from "@/lib/game/dictionary";
import { evaluateGuess, keyStatuses, scoreForAttempt } from "@/lib/game/engine";
import { getDailyPuzzle, puzzleIdFor } from "@/lib/game/puzzle";
import { getState, updateState, useAppState, useHydrated, type GameStatus } from "@/lib/game/store";

const NO_GUESSES: readonly string[] = [];
const REVEAL_MS = 4 * 220 + 520 + 80;

type Notice = { id: number; text: string };

export function useDailyGame() {
  const hydrated = useHydrated();
  const state = useAppState();
  const [puzzle, setPuzzle] = useState(() => getDailyPuzzle());
  const record = state.games[puzzle.id];
  const guesses = record?.guesses ?? NO_GUESSES;
  const status: GameStatus = record?.status ?? "playing";

  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const [revealingRow, setRevealingRow] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    preloadDictionary();
  }, []);

  // Roll over to the next puzzle when the UTC day changes while the page is open.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (puzzleIdFor(new Date()) !== puzzle.id) {
        setPuzzle(getDailyPuzzle());
        setCurrent("");
        setCelebrate(false);
      }
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [puzzle.id]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 1800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (revealingRow === null) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(() => setRevealingRow(null), reduced ? 0 : REVEAL_MS);
    return () => window.clearTimeout(timer);
  }, [revealingRow]);

  const say = useCallback((text: string) => setNotice({ id: Date.now(), text }), []);
  const reject = useCallback(
    (text: string) => {
      say(text);
      setShakeNonce((n) => n + 1);
    },
    [say],
  );

  const locked = !hydrated || status !== "playing" || revealingRow !== null || checking;

  const addLetter = useCallback(
    (letter: string) => {
      if (locked) return;
      setCurrent((prev) => (prev.length < WORD_LENGTH ? prev + letter.toUpperCase() : prev));
    },
    [locked],
  );

  const removeLetter = useCallback(() => {
    if (locked) return;
    setCurrent((prev) => prev.slice(0, -1));
  }, [locked]);

  const submit = useCallback(async () => {
    if (locked) return;
    const guess = current;
    if (guess.length < WORD_LENGTH) return reject("Not enough letters");
    if (guesses.includes(guess)) return reject("You already tried that word");

    setChecking(true);
    let valid: boolean;
    try {
      valid = guess === puzzle.answer || (await isValidWord(guess));
    } catch {
      setChecking(false);
      return say("Couldn't check that word. Try again.");
    }
    setChecking(false);
    if (!valid) return reject("Not in word list");

    const previous = getState().games[puzzle.id]?.guesses ?? [];
    const next = [...previous, guess];
    const won = guess === puzzle.answer;
    const nextStatus: GameStatus = won ? "won" : next.length >= MAX_ATTEMPTS ? "lost" : "playing";

    updateState((s) => ({
      ...s,
      games: {
        ...s.games,
        [puzzle.id]: {
          puzzleId: puzzle.id,
          puzzleNumber: puzzle.number,
          guesses: next,
          status: nextStatus,
          points: won ? scoreForAttempt(next.length) : 0,
          completedAt: nextStatus === "playing" ? null : new Date().toISOString(),
        },
      },
    }));
    setCurrent("");
    setRevealingRow(next.length - 1);
    setCelebrate(won);
  }, [locked, current, guesses, puzzle, reject, say]);

  const reset = useCallback(() => {
    setCurrent("");
    setRevealingRow(null);
    setCelebrate(false);
  }, []);

  const marks = useMemo(() => guesses.map((g) => evaluateGuess(g, puzzle.answer)), [guesses, puzzle.answer]);
  // Keyboard colours follow the tiles: a row counts only once its reveal has finished.
  const settled = revealingRow === null ? guesses.length : revealingRow;
  const statuses = useMemo(
    () => keyStatuses(guesses.slice(0, settled), puzzle.answer),
    [guesses, settled, puzzle.answer],
  );

  return {
    hydrated,
    puzzle,
    guesses,
    marks,
    status,
    points: record?.points ?? 0,
    current,
    notice,
    shakeNonce,
    revealingRow,
    winRow: celebrate && status === "won" ? guesses.length - 1 : null,
    finished: status !== "playing" && revealingRow === null,
    locked,
    statuses,
    addLetter,
    removeLetter,
    submit,
    reset,
  };
}
