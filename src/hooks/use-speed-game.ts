import { useCallback, useEffect, useMemo, useState } from "react";

import { MAX_ATTEMPTS, SPEED_STALE_RUN_MS, WORD_LENGTH } from "@/lib/game/config";
import { isValidWord, preloadDictionary } from "@/lib/game/dictionary";
import { evaluateGuess, keyStatuses, scoreForSpeedRun } from "@/lib/game/engine";
import { bestSpeedRun, discardSpeedRun, startSpeedRun } from "@/lib/game/speed";
import { getState, updateState, useAppState, useHydrated, type SpeedRun } from "@/lib/game/store";

const NO_GUESSES: readonly string[] = [];
const REVEAL_MS = 4 * 220 + 520 + 80;

type Notice = { id: number; text: string };
export type SpeedPhase = "idle" | "playing" | "finished";

export function useSpeedGame() {
  const hydrated = useHydrated();
  const state = useAppState();
  const active = hydrated ? state.speedActive : null;
  /** The run that just ended in this visit, kept on screen until the player starts another. */
  const [finishedRun, setFinishedRun] = useState<SpeedRun | null>(null);

  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const [revealingRow, setRevealingRow] = useState<number | null>(null);
  const [checking, setChecking] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  const phase: SpeedPhase = active ? "playing" : finishedRun ? "finished" : "idle";
  const answer = active?.word ?? finishedRun?.word ?? "";
  const guesses = active?.guesses ?? finishedRun?.guesses ?? NO_GUESSES;

  useEffect(() => {
    preloadDictionary();
  }, []);

  // A run left open long ago is dropped rather than resumed with a huge time on the clock.
  useEffect(() => {
    const run = getState().speedActive;
    if (run && Date.now() - run.startedAt > SPEED_STALE_RUN_MS) discardSpeedRun();
  }, []);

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

  const locked = phase !== "playing" || revealingRow !== null || checking;

  const start = useCallback(() => {
    setFinishedRun(null);
    setCurrent("");
    setRevealingRow(null);
    setCelebrate(false);
    setShakeNonce(0);
    startSpeedRun();
  }, []);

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
    // The clock stops the moment the guess is submitted, not after the word check.
    const pressedAt = Date.now();
    const guess = current;
    if (guess.length < WORD_LENGTH) return reject("Not enough letters");
    if (guesses.includes(guess)) return reject("You already tried that word");

    setChecking(true);
    let valid: boolean;
    try {
      valid = guess === answer || (await isValidWord(guess));
    } catch {
      setChecking(false);
      return say("Couldn't check that word. Try again.");
    }
    setChecking(false);
    if (!valid) return reject("Not in word list");

    const run = getState().speedActive;
    if (!run) return;
    const next = [...run.guesses, guess];
    const solved = guess === run.word;

    if (!solved && next.length < MAX_ATTEMPTS) {
      updateState((s) => ({ ...s, speedActive: { ...run, guesses: next } }));
    } else {
      const elapsedMs = Math.max(0, pressedAt - run.startedAt);
      const record: SpeedRun = {
        id: `${run.startedAt}`,
        word: run.word,
        guesses: next,
        solved,
        elapsedMs,
        points: scoreForSpeedRun({ solved, elapsedMs, wrongGuesses: solved ? next.length - 1 : next.length }),
        completedAt: new Date(pressedAt).toISOString(),
      };
      setFinishedRun(record);
      updateState((s) => ({ ...s, speedActive: null, speedRuns: [...s.speedRuns, record] }));
    }
    setCurrent("");
    setRevealingRow(next.length - 1);
    setCelebrate(solved);
  }, [locked, current, guesses, answer, reject, say]);

  const marks = useMemo(() => guesses.map((g) => evaluateGuess(g, answer)), [guesses, answer]);
  const settled = revealingRow === null ? guesses.length : revealingRow;
  const statuses = useMemo(() => keyStatuses(guesses.slice(0, settled), answer), [guesses, settled, answer]);
  const best = useMemo(() => (hydrated ? bestSpeedRun(state.speedRuns) : null), [hydrated, state.speedRuns]);

  return {
    hydrated,
    phase,
    startedAt: active?.startedAt ?? null,
    finishedRun,
    /** True once the last row has finished flipping and the result can be shown. */
    showResult: phase === "finished" && revealingRow === null,
    guesses,
    marks,
    current,
    notice,
    shakeNonce,
    revealingRow,
    winRow: celebrate && finishedRun?.solved ? guesses.length - 1 : null,
    statuses,
    best,
    runsPlayed: hydrated ? state.speedRuns.length : 0,
    start,
    addLetter,
    removeLetter,
    submit,
  };
}
