export const WORD_LENGTH = 5;
export const MAX_ATTEMPTS = 6;

/** Points by the attempt the puzzle was solved on (index 0 = first attempt). A failed puzzle scores 0. */
export const SCORE_BY_ATTEMPT = [100, 80, 65, 50, 35, 20] as const;

/** Fixed word used while the game runs in test mode (no server-side daily word yet). */
export const TEST_WORD = "BLAZE";
export const TEST_MODE = true;

/** UTC date of puzzle #1. */
export const FIRST_PUZZLE_DATE = "2026-12-11";
