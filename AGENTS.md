<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Game rules are pure functions in `src/lib/game/engine.ts` and constants in `config.ts`; UI never re-implements them. Why: one tested source for scoring and tile colours.
- The puzzle day comes only from `getDailyPuzzle()` in `src/lib/game/puzzle.ts`; the Daily Word itself comes only from `getDailyAnswer()` in `daily-word.server.ts` (list in `daily-words.server.ts`, appended to only) and is checked by `playDaily()` in `daily.server.ts`. No browser-reachable module imports the word, and a response carries it only once that game is over. Why: the answer cannot be read from the page, and past days never change.
- Saved player data is read and written only through `src/lib/game/store.ts`. Why: moving from device storage to Supabase accounts touches one module.
- Leaderboard rows come only from `loadBoard()` in `src/lib/game/leaderboard.server.ts` (ranked in the database) and are never invented; the browser gets names, scores and ranks, never account ids. Why: no fake players and no leaked identities.
- The word list is loaded with a dynamic import in `dictionary.ts`. Why: keeps it out of the first load and the server bundle.
- The app is dark-only; tile, key and animation styles live in `src/styles.css` as tokens and classes. Why: flip keyframes need shared CSS variables.
- Speed Rush words come only from `src/lib/game/speed.ts`, and each must be in the guess dictionary. Why: one place to swap for server-provided words; a test checks the list.
- Other players' daily results come only from `getDailyResults()` in `src/lib/game/community.ts`, fed by the server's counts, never invented. Why: one place decides what counts.
- Daily Word and Speed Rush keep separate hooks (`use-daily-game`, `use-speed-game`) and separate saved data; daily and regular Speed Rush share `use-speed-game(kind)` and `SpeedGameScreen`. Why: changing one mode must not affect the other, and the two speed variants differ only in where the word and the run are stored.
- Whether a player has Premium is decided only by `isPremium()` in `src/lib/game/plan.server.ts`, and every Premium-only server function checks it itself; the browser never decides. Why: connecting payments means one webhook writing `user_plans`, and locked features can't be opened from the client.
- Premium history, analytics and records are pure functions in `src/lib/game/insights.ts` over games loaded by `account.server.ts`; themes and tile styles are listed in `appearance.ts` and applied as `data-theme`/`data-tiles` on `<html>`. Why: one tested source for the numbers, and looks stay CSS-only so they cannot change gameplay.
- Speed Rush server functions return the current run and totals (`summary`) only, never a list of finished runs; past games reach the browser only through `loadHistory()` in `account.server.ts`. Why: reviewing past games is Premium, so no other response may carry them.
