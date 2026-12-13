import { MAX_ATTEMPTS } from "./config";
import { formatElapsed } from "./engine";

/**
 * The shape of the worldwide boards. Rows come only from the server (leaderboard.server.ts), which
 * ranks real finished games of signed-in players; nothing here invents a player.
 */
export const BOARDS = [
  "daily_today",
  "daily_all",
  "speed_daily_today",
  "speed_daily_all",
  "speed_regular",
] as const;
export type Board = (typeof BOARDS)[number];

export type BoardRow = {
  rank: number;
  /** The name the player chose; null when they have not picked one. */
  name: string | null;
  premium: boolean;
  isYou: boolean;
  points: number;
  /** Games behind the score: games added up, or runs played for the best-run board. */
  games: number;
  attempts: number | null;
  elapsedMs: number | null;
  solved: boolean | null;
};

export type BoardView = { puzzle: { id: string; number: number }; rows: BoardRow[] };

/** How many players a board lists; the viewer's own row is added when they rank lower. */
export const BOARD_SIZE = 50;
export const NAME_MIN = 2;
export const NAME_MAX = 20;

/** A display name fit to show publicly, or null when it is too short once tidied. */
export function cleanDisplayName(raw: string): string | null {
  const name = raw
    .replace(/[^\p{L}\p{N} _.\-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, NAME_MAX)
    .trim();
  return name.length >= NAME_MIN ? name : null;
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** The line under a player's name on a board. */
export function rowDetail(board: Board, row: BoardRow): string {
  const attempts = `${row.attempts ?? MAX_ATTEMPTS}/${MAX_ATTEMPTS}`;
  const time = formatElapsed(row.elapsedMs ?? 0);
  switch (board) {
    case "daily_today":
      return row.solved ? `Solved in ${attempts}` : "Not solved";
    case "daily_all":
      return `${plural(row.games, "puzzle", "puzzles")} played`;
    case "speed_daily_today":
      return row.solved ? `${time} · ${attempts} attempts` : "Not solved";
    case "speed_daily_all":
      return `${plural(row.games, "daily run", "daily runs")} played`;
    case "speed_regular":
      return row.solved
        ? `Best run: ${time} · ${attempts} attempts · ${plural(row.games, "run", "runs")}`
        : `No solve yet · ${plural(row.games, "run", "runs")}`;
  }
}
