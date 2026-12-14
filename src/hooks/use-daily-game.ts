import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/lib/auth";
import { playDailyFn, playMyDailyFn } from "@/lib/game.functions";
import { WORD_LENGTH } from "@/lib/game/config";
import { isValidWord, preloadDictionary } from "@/lib/game/dictionary";
import { keyStatusesFromMarks, type LetterMark } from "@/lib/game/engine";
import { getDailyPuzzle, puzzleIdFor } from "@/lib/game/puzzle";
import {
  getState,
  needsServerDetails,
  saveDailyGame,
  useAppState,
  useHydrated,
  type GameStatus,
} from "@/lib/game/store";

const NO_GUESSES: readonly string[] = [];
const NO_MARKS: readonly LetterMark[][] = [];
const REVEAL_MS = 4 * 220 + 520 + 80;

type Notice = { id: number; text: string };

/**
 * Daily Word. The server owns the word: this hook sends each guess to it and shows the colours
 * it returns. A signed-in player's guesses are kept in their account; a visitor's on the device.
 */
export function useDailyGame() {
  const hydrated = useHydrated();
  const auth = useAuth();
  const userId = auth.user?.id;
  const authReady = auth.status !== "loading";
  const playAsVisitor = useServerFn(playDailyFn);
  const playAsPlayer = useServerFn(playMyDailyFn);
  const state = useAppState();
  const [puzzle, setPuzzle] = useState(() => getDailyPuzzle());
  const record = state.games[puzzle.id];
  const guesses = record?.guesses ?? NO_GUESSES;
  const marks = record?.marks ?? NO_MARKS;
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

  /** Sends the device's guesses, and optionally a new one, to the server. */
  const play = useCallback(
    (guess: string | null) => {
      const data = {
        puzzleId: puzzle.id,
        guesses: [...(getState().games[puzzle.id]?.guesses ?? [])],
        guess,
      };
      return userId ? playAsPlayer({ data }) : playAsVisitor({ data });
    },
    [puzzle.id, userId, playAsPlayer, playAsVisitor],
  );

  // Fetch what only the server knows: a signed-in player's saved guesses (from any device), and
  // the tile colours of a game saved on this device before the server checked guesses.
  useEffect(() => {
    if (!hydrated || !authReady) return;
    const local = getState().games[puzzle.id];
    if (!userId && !(local && needsServerDetails(local))) return;
    let cancelled = false;
    play(null)
      .then((result) => {
        if (cancelled || !result.ok || result.game.puzzleId !== puzzle.id) return;
        if (result.game.guesses.length === 0 && !getState().games[puzzle.id]) return;
        saveDailyGame(result.game);
      })
      .catch(() => undefined); // Offline: the next guess reaches the server anyway.
    return () => {
      cancelled = true;
    };
  }, [hydrated, authReady, userId, puzzle.id, play]);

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
    try {
      if (!(await isValidWord(guess))) {
        setChecking(false);
        return reject("Not in word list");
      }
      const result = await play(guess);
      setChecking(false);
      if (!result.ok) {
        if (result.reason === "duplicate") return reject("You already tried that word");
        if (result.reason === "invalid") return reject("Not in word list");
        setPuzzle(getDailyPuzzle());
        setCurrent("");
        return say("A new puzzle has started");
      }
      saveDailyGame(result.game);
      setCurrent("");
      // The account may already hold a different game: then there is no new row to reveal.
      if (result.game.guesses.at(-1) !== guess) return;
      setRevealingRow(result.game.guesses.length - 1);
      setCelebrate(result.game.status === "won");
    } catch {
      setChecking(false);
      return say("Couldn't check that word. Try again.");
    }
  }, [locked, current, guesses, play, reject, say]);

  const reset = useCallback(() => {
    setCurrent("");
    setRevealingRow(null);
    setCelebrate(false);
  }, []);

  // Keyboard colours follow the tiles: a row counts only once its reveal has finished.
  const settled = revealingRow === null ? guesses.length : revealingRow;
  const statuses = useMemo(
    () => keyStatusesFromMarks(guesses.slice(0, settled), marks),
    [guesses, settled, marks],
  );

  return {
    hydrated,
    puzzle,
    guesses,
    marks,
    status,
    points: record?.points ?? 0,
    /** The word, known only once the game is over. */
    answer: record?.answer ?? null,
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
