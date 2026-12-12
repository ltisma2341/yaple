import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import { HistoryList } from "@/components/insights/HistoryList";
import { FIRST_PUZZLE_DATE } from "@/lib/game/config";
import { formatElapsed } from "@/lib/game/engine";
import {
  MODE_LABEL,
  activityByDate,
  personalRecords,
  summarizePeriod,
  type HistoryGame,
} from "@/lib/game/insights";
import { formatPuzzleDate } from "@/lib/game/puzzle";

const CARD = "rounded-2xl border border-border bg-surface/70 p-5";

function Stat({ label, value, note }: { label: string; value: ReactNode; note?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-muted/60 px-3 py-2.5">
      <dt className="truncate text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate font-display text-xl font-bold tabular-nums text-foreground">
        {value}
      </dd>
      {note && <dd className="truncate text-xs text-muted-foreground">{note}</dd>}
    </div>
  );
}

export function Records({ games }: { games: readonly HistoryGame[] }) {
  const records = useMemo(() => personalRecords(games), [games]);
  return (
    <section className={CARD}>
      <h2 className="text-lg font-semibold text-foreground">Personal records</h2>
      <dl className="mt-4 grid grid-cols-2 gap-2">
        <Stat
          label="Fastest solution"
          value={records.fastest ? formatElapsed(records.fastest.elapsedMs ?? 0) : "–"}
          {...(records.fastest
            ? { note: `${records.fastest.word} · ${formatPuzzleDate(records.fastest.date)}` }
            : {})}
        />
        <Stat
          label="Best score"
          value={records.bestScore ? records.bestScore.points : "–"}
          {...(records.bestScore
            ? {
                note: `${MODE_LABEL[records.bestScore.mode]} · ${formatPuzzleDate(records.bestScore.date)}`,
              }
            : {})}
        />
        <Stat
          label="Longest daily streak"
          value={records.longestDailyStreak}
          note={records.longestDailyStreak === 1 ? "day in a row" : "days in a row"}
        />
        <Stat
          label="Best week"
          value={records.bestWeek ? `${records.bestWeek.points} pts` : "–"}
          {...(records.bestWeek
            ? { note: `Week of ${formatPuzzleDate(records.bestWeek.start)}` }
            : {})}
        />
      </dl>
    </section>
  );
}

export function Performance({
  games,
  range,
  today,
  controls,
}: {
  games: readonly HistoryGame[];
  range: number;
  today: string;
  controls: ReactNode;
}) {
  const summary = useMemo(() => summarizePeriod(games, range, today), [games, range, today]);
  const max = Math.max(1, ...summary.days.map((day) => day.points));
  const first = summary.days[0];
  const number = (value: number | null, digits: number) =>
    value === null ? "–" : value.toFixed(digits);

  return (
    <section className={CARD}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 className="truncate text-lg font-semibold text-foreground">Performance</h2>
        {controls}
      </div>

      {summary.played === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No finished games in the last {range} days.
        </p>
      ) : (
        <>
          <div
            role="img"
            aria-label={`Points per day over the last ${range} days: ${summary.points} points in ${summary.played} games`}
            className="mt-4 flex h-32 items-end gap-px"
          >
            {summary.days.map((day) => (
              <div
                key={day.date}
                title={`${formatPuzzleDate(day.date)}: ${day.points} points, ${day.played} ${day.played === 1 ? "game" : "games"}`}
                className={`min-w-0 flex-1 rounded-t-sm ${day.played === 0 ? "bg-muted" : day.points > 0 ? "bg-correct" : "bg-absent"}`}
                style={{
                  height: day.played === 0 ? "2px" : `${Math.max(6, (day.points / max) * 100)}%`,
                }}
              />
            ))}
          </div>
          <div className="mt-1.5 flex justify-between text-xs text-muted-foreground">
            <span>{first ? formatPuzzleDate(first.date) : ""}</span>
            <span>Points per day</span>
            <span>Today</span>
          </div>
        </>
      )}

      <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Games" value={summary.played} />
        <Stat label="Win rate" value={summary.winRate === null ? "–" : `${summary.winRate}%`} />
        <Stat label="Avg. attempts" value={number(summary.averageAttempts, 1)} />
        <Stat
          label="Avg. solving time"
          value={summary.averageTimeMs === null ? "–" : formatElapsed(summary.averageTimeMs)}
        />
        <Stat label="Points" value={summary.points} />
        <Stat
          label="Daily Word completion"
          value={summary.completionRate === null ? "–" : `${summary.completionRate}%`}
          note={`${summary.dailyCompleted} of ${summary.dailyDays} ${summary.dailyDays === 1 ? "day" : "days"}`}
        />
      </dl>
    </section>
  );
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthOf = (date: string) => Number(date.slice(0, 4)) * 12 + Number(date.slice(5, 7)) - 1;

export function ActivityCalendar({
  games,
  today,
}: {
  games: readonly HistoryGame[];
  today: string;
}) {
  const [month, setMonth] = useState(() => monthOf(today));
  const [selected, setSelected] = useState(today);
  const activity = useMemo(() => activityByDate(games), [games]);

  const year = Math.floor(month / 12);
  const monthIndex = month % 12;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  // getUTCDay() counts from Sunday; the grid starts on Monday.
  const blanks = (new Date(Date.UTC(year, monthIndex, 1)).getUTCDay() + 6) % 7;
  const title = new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
  const selectedGames = games.filter((game) => game.date === selected);
  const arrow =
    "flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30";

  return (
    <section className={CARD}>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <h2 className="truncate text-lg font-semibold text-foreground">Activity calendar</h2>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous month"
            className={arrow}
            disabled={month <= monthOf(FIRST_PUZZLE_DATE)}
            onClick={() => setMonth(month - 1)}
          >
            <ChevronLeft className="size-5" />
          </button>
          <p className="w-32 text-center text-sm font-medium text-foreground">{title}</p>
          <button
            type="button"
            aria-label="Next month"
            className={arrow}
            disabled={month >= monthOf(today)}
            onClick={() => setMonth(month + 1)}
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((day) => (
          <span key={day} className="pb-1 text-xs text-muted-foreground">
            {day}
          </span>
        ))}
        {Array.from({ length: blanks }, (_, i) => (
          <span key={`blank-${i}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, i) => {
          const date = `${prefix}-${String(i + 1).padStart(2, "0")}`;
          const day = activity.get(date);
          const tone = !day
            ? "text-muted-foreground"
            : day.solved > 0
              ? "bg-correct text-correct-foreground font-bold"
              : "bg-absent text-absent-foreground font-bold";
          return (
            <button
              key={date}
              type="button"
              aria-pressed={selected === date}
              aria-label={`${formatPuzzleDate(date)}: ${day ? `${day.played} played, ${day.solved} solved, ${day.points} points` : "no games"}`}
              onClick={() => setSelected(date)}
              className={`flex aspect-square cursor-pointer items-center justify-center rounded-lg text-sm tabular-nums ${tone} ${selected === date ? "outline-2 outline-offset-1 outline-foreground" : ""}`}
            >
              {i + 1}
            </button>
          );
        })}
      </div>

      <h3 className="mt-5 text-sm font-semibold text-foreground">{formatPuzzleDate(selected)}</h3>
      <HistoryList key={selected} games={selectedGames} empty="No games on this day." />
    </section>
  );
}
