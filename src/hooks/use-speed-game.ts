import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useAuth } from "@/lib/auth";
import { getSpeedState, startSpeedRunFn, submitSpeedGuessFn } from "@/lib/game.functions";
import { WORD_LENGTH } from "@/lib/game/config";
import { isValidWord, preloadDictionary } from "@/lib/game/dictionary";
import { keyStatusesFromMarks } from "@/lib/game/engine";
import { getDailyPuzzle } from "@/lib/game/puzzle";
import { bestSpeedRun } from "@/lib/game/speed";
import type { SpeedState } from "@/lib/game/speed.server";
import { setSpeedHistory, useAppState, type SpeedRun } from "@/lib/game/store";

const NO_GUESSES: readonly string[] = [];
const REVEAL_MS = 4 * 220 + 520 + 80;

type Notice = { id: number; text: string };
export type SpeedPhase = "idle" | "playing" | "finished";
/** "daily": one shared word and one run per day. "free": regular runs on random words. */
export type SpeedKind = "daily" | "free";

/**
 * Speed Rush for a signed-in player. The server owns the word, the clock, the score and the
 * free-run limit; this hook only shows what the server returns and sends guesses to it.
 */
export function useSpeedGame(kind: SpeedKind) {
  const auth = useAuth();
  const userId = auth.user?.id;
  const serverKind = kind === "daily" ? "daily" : "regular";
  const queryClient = useQueryClient();
  const fetchState = useServerFn(getSpeedState);
  const startRun = useServerFn(startSpeedRunFn);
  const sendGuess = useServerFn(submitSpeedGuessFn);
  const saved = useAppState();

  const queryKey = useMemo(() => ["speed", serverKind, userId] as const, [serverKind, userId]);
  const query = useQuery({
    queryKey,
    queryFn: () => fetchState({ data: { kind: serverKind } }),
    enabled: userId !== undefined,
    refetchOnWindowFocus: false,
  });
  const data = userId === undefined ? undefined : query.data;

  const [current, setCurrent] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [shakeNonce, setShakeNonce] = useState(0);
  const [revealingRow, setRevealingRow] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [celebrate, setCelebrate] = useState(false);

  // Finished runs from the server feed the boards and statistics on this device.
  useEffect(() => {
    if (data) setSpeedHistory(data.history.regular, data.history.daily);
  }, [data]);

  const run = data?.current ?? null;
  const phase: SpeedPhase = !run ? "idle" : run.status === "playing" ? "playing" : "finished";
  const guesses = run?.guesses ?? NO_GUESSES;

  // The server reports time on the clock; the ticking display is anchored to this device's clock once per run.
  const anchor = useRef<{ id: string; startedAt: number } | null>(null);
  if (run && run.status === "playing" && anchor.current?.id !== run.id) {
    anchor.current = { id: run.id, startedAt: Date.now() - run.elapsedMs };
  }
  const startedAt = run && run.status === "playing" ? (anchor.current?.startedAt ?? null) : null;

  const finishedRun: SpeedRun | null = useMemo(
    () =>
      run && run.status !== "playing" && run.word
        ? {
            id: run.id,
            word: run.word,
            guesses: run.guesses,
            solved: run.status === "won",
            elapsedMs: run.elapsedMs,
            points: run.points,
            completedAt: run.completedAt ?? "",
          }
        : null,
    [run],
  );

  useEffect(() => {
    preloadDictionary();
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
  const show = useCallback(
    (state: SpeedState) => queryClient.setQueryData(queryKey, state),
    [queryClient, queryKey],
  );

  const locked = phase !== "playing" || revealingRow !== null || busy;

  const start = useCallback(async () => {
    if (busy || userId === undefined) return;
    setBusy(true);
    try {
      const result = await startRun({ data: { kind: serverKind } });
      setCurrent("");
      setRevealingRow(null);
      setCelebrate(false);
      setShakeNonce(0);
      show(result.state);
    } catch {
      say("Couldn't start the run. Try again.");
    } finally {
      setBusy(false);
    }
  }, [busy, userId, startRun, serverKind, show, say]);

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
    if (locked || !run) return;
    const guess = current;
    if (guess.length < WORD_LENGTH) return reject("Not enough letters");
    if (guesses.includes(guess)) return reject("You already tried that word");

    setBusy(true);
    try {
      // Checked here first so a typo costs no round trip; the server checks again.
      if (!(await isValidWord(guess))) return reject("Not in word list");
      const result = await sendGuess({ data: { runId: run.id, guess } });
      if (!result.ok) {
        if (result.reason === "invalid") return reject("Not in word list");
        if (result.reason === "duplicate") return reject("You already tried that word");
        say("This run has ended.");
        await query.refetch();
        return;
      }
      show(result.state);
      setCurrent("");
      setRevealingRow(guesses.length);
      setCelebrate(result.state.current?.status === "won");
    } catch {
      say("Couldn't reach the game server. Try again.");
    } finally {
      setBusy(false);
    }
  }, [locked, run, current, guesses, reject, say, sendGuess, show, query]);

  const marks = run?.marks ?? [];
  const settled = revealingRow === null ? guesses.length : revealingRow;
  const statuses = useMemo(
    () => keyStatusesFromMarks(guesses.slice(0, settled), marks),
    [guesses, settled, marks],
  );
  const best = useMemo(
    () => (userId ? bestSpeedRun(saved.speedRuns) : null),
    [userId, saved.speedRuns],
  );
  const puzzle = data?.puzzle ?? getDailyPuzzle();

  return {
    kind,
    /** "loading" until the account is known and the run has been fetched. */
    account:
      auth.status === "signedOut"
        ? ("signedOut" as const)
        : data
          ? ("ready" as const)
          : ("loading" as const),
    failed: query.isError,
    retry: () => void query.refetch(),
    busy,
    puzzle,
    phase,
    startedAt,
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
    /** Best regular run so far. */
    best,
    /** Regular runs left today; null when the plan has no limit. */
    runsLeft: data ? data.runsLeft : null,
    premium: data?.premium ?? false,
    dailyDone: data ? data.history.daily.some((r) => r.puzzleId === data.puzzle.id) : false,
    start: () => void start(),
    addLetter,
    removeLetter,
    submit,
  };
}
