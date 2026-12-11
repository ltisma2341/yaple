/**
 * What the player's plan allows. Every plan check goes through this module.
 * PAYMENTS: nobody can pay yet, so every player is on the free plan. When payments and
 * accounts are added, return true here for a player with an active paid plan.
 */
export function hasUnlimitedSpeedRuns(): boolean {
  return false;
}
