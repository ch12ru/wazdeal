// ============================================================
// Plan-based feature gating for API routes.
//
// After resolving the API key context, call `requireApiAccess` to
// verify the account's plan includes the requested feature.
// Throws a 403 ApiError if the plan doesn't include it.
// ============================================================
import { supabaseAdmin } from "@/lib/flows/admin-client";
import { forbidden } from "@/lib/api/v1/respond";

/**
 * Check if the account's plan includes API access (Business only).
 * Throws a 403 if not.
 */
export async function requireApiAccess(accountId: string): Promise<void> {
  const { data: account } = await supabaseAdmin()
    .from("accounts")
    .select("plan")
    .eq("id", accountId)
    .maybeSingle();

  if (!account || account.plan !== "business") {
    throw forbidden(
      "API access is available on the Business plan. Upgrade at /subscription.",
    );
  }
}
