import { DAILY_ROTATION_START } from "./config";
import { DAILY_WORDS } from "./daily-words.server";

const DAY_MS = 86_400_000;
/** The word used on the days before the daily rotation started; kept so those results stay correct. */
const PRE_LAUNCH_WORD = "BLAZE";

/**
 * The single source of the Daily Word: a different word each UTC day, the same for every player,
 * taken in order from the daily word list (which starts again when it runs out).
 * Server-only, so a player cannot read the answer from the page.
 */
export function getDailyAnswer(puzzleId: string): string {
  if (puzzleId < DAILY_ROTATION_START) return PRE_LAUNCH_WORD;
  const sinceStart = Math.round(
    (Date.parse(`${puzzleId}T00:00:00Z`) - Date.parse(`${DAILY_ROTATION_START}T00:00:00Z`)) /
      DAY_MS,
  );
  return DAILY_WORDS[sinceStart % DAILY_WORDS.length] ?? PRE_LAUNCH_WORD;
}
