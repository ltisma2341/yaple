import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

/**
 * The one place that decides whether a player has Premium.
 * PAYMENTS: a player is Premium only when a row in user_plans says so. A payment provider's
 * webhook will write that row; nothing in the app can set it from the browser.
 */
export async function isPremium(db: SupabaseClient<Database>, userId: string): Promise<boolean> {
  const { data } = await db.from("user_plans").select("plan").eq("user_id", userId).maybeSingle();
  return data?.plan === "premium";
}
