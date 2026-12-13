export const WORD_LENGTH = 5;
export const MAX_ATTEMPTS = 6;

/** Points by the attempt the puzzle was solved on (index 0 = first attempt). A failed puzzle scores 0. */
export const SCORE_BY_ATTEMPT = [100, 80, 65, 50, 35, 20] as const;

/** The word used on the days before the daily rotation started; kept so those results stay correct. */
export const TEST_WORD = "BLAZE";
/** Shows the replay and reset controls used while testing. Off for players. */
export const TEST_MODE = false;
/** First UTC day that takes its word from the daily word list. */
export const DAILY_ROTATION_START = "2026-12-14";

/** UTC date of puzzle #1. */
export const FIRST_PUZZLE_DATE = "2026-12-11";

/** Daily player statistics stay hidden until this many completed games exist for the puzzle. */
export const MIN_RESULTS_FOR_STATS = 10;

/** Speed Rush: start at the base score, lose points for time and wrong guesses. */
export const SPEED_BASE_SCORE = 100;
/** One point is lost for every this many full seconds on the clock. */
export const SPEED_SECONDS_PER_POINT = 2;
export const SPEED_WRONG_GUESS_PENALTY = 10;
/** A solved run never scores less than this; a failed run scores 0. */
export const SPEED_MIN_SOLVED_SCORE = 5;
/** An unfinished run older than this is dropped instead of resumed. */
export const SPEED_STALE_RUN_MS = 30 * 60 * 1000;

/** Regular Speed Rush runs a free player may start per UTC day; paying players are not limited. */
export const FREE_SPEED_RUNS_PER_DAY = 3;
