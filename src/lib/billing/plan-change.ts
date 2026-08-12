// ============================================================
// Plan change handler — manages all plan change scenarios:
// 1. Payment received after grace period → restore access
// 2. Downgrade (higher → lower) → block if over limits
// 3. Upgrade (lower → higher) → immediate feature access
// 4. Same plan renewal → extend period
// ============================================================
import { supabaseAdmin } from "@/lib/flows/admin-client";
import { getPlanLimits } from "./limits";

export interface PlanChangeResult {
  ok: boolean;
  error?: string;
  requires_action?: string;
  violations?: { resource: string; current: number; limit: number }[];
}

/**
 * Change an account's plan. Handles all scenarios:
 * - Downgrade: blocks if account exceeds new plan limits
 * - Upgrade: immediate feature access + new period
 * - Same plan renewal: extend period by 30 days
 * - Restore after grace period: reset period + activate
 */
export async function changePlan(
  accountId: string,
  newPlanId: string,
  billingPeriod: "monthly" | "yearly" = "monthly",
): Promise<PlanChangeResult> {
  // Get current account state
  const { data: account } = await supabaseAdmin()
    .from("accounts")
    .select("plan, subscription_status, trial_ends_at, period_starts_at, period_ends_at")
    .eq("id", accountId)
    .maybeSingle();

  if (!account) {
    return { ok: false, error: "Account not found" };
  }

  const currentPlanId = account.plan;
  const isDowngrade =
    ["starter", "professional", "business"].indexOf(newPlanId) <
    ["starter", "professional", "business"].indexOf(currentPlanId ?? "");

  const isUpgrade = newPlanId !== currentPlanId && !isDowngrade;
  const isSamePlan = newPlanId === currentPlanId;
  const isRestoreAfterExpiry =
    account.subscription_status === "trial" ||
    (account.period_ends_at && new Date(account.period_ends_at) < new Date());

  // For downgrades, check if account exceeds new plan limits
  if (isDowngrade) {
    const limits = await getPlanLimits(newPlanId);
    if (limits) {
      const violations: { resource: string; current: number; limit: number }[] = [];

      // Check agents
      if (limits.agents !== null) {
        const { count: agents } = await supabaseAdmin()
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("account_id", accountId);
        if ((agents ?? 0) > limits.agents) {
          violations.push({
            resource: "agents",
            current: agents ?? 0,
            limit: limits.agents,
          });
        }
      }

      // Check contacts
      if (limits.contacts !== null) {
        const { count: contacts } = await supabaseAdmin()
          .from("contacts")
          .select("*", { count: "exact", head: true })
          .eq("account_id", accountId);
        if ((contacts ?? 0) > limits.contacts) {
          violations.push({
            resource: "contacts",
            current: contacts ?? 0,
            limit: limits.contacts,
          });
        }
      }

      if (violations.length > 0) {
        return {
          ok: false,
          error: "Account exceeds new plan limits",
          requires_action: "reduce_usage",
          violations,
        };
      }
    }
  }

  // Calculate new period dates
  const now = new Date();
  const periodStart = now;
  const periodEnd = new Date(
    now.getTime() + 30 * 24 * 60 * 60 * 1000,
  ); // 30 days
  const gracePeriodEnd = new Date(
    periodEnd.getTime() + 7 * 24 * 60 * 60 * 1000,
  ); // 7 days grace

  // Update the account
  const { error: updateError } = await supabaseAdmin()
    .from("accounts")
    .update({
      plan: newPlanId,
      subscription_status: "active",
      period_starts_at: periodStart.toISOString(),
      period_ends_at: periodEnd.toISOString(),
      grace_period_ends_at: gracePeriodEnd.toISOString(),
      trial_ends_at: null, // Clear trial date
      suspended_at: null, // Clear suspension
      updated_at: now.toISOString(),
    })
    .eq("id", accountId);

  if (updateError) {
    return { ok: false, error: "Failed to update plan" };
  }

  return {
    ok: true,
    requires_action: isDowngrade
      ? "downgrade_complete"
      : isUpgrade
        ? "upgrade_complete"
        : isSamePlan
          ? "renewal_complete"
          : "restore_complete",
  };
}

/**
 * Check if a downgrade is allowed (account is within new plan limits).
 */
export async function canDowngradeToPlan(
  accountId: string,
  targetPlanId: string,
): Promise<PlanChangeResult> {
  const limits = await getPlanLimits(targetPlanId);
  if (!limits) {
    return { ok: false, error: "Plan not found" };
  }

  const violations: { resource: string; current: number; limit: number }[] = [];

  // Check agents
  if (limits.agents !== null) {
    const { count: agents } = await supabaseAdmin()
      .from("profiles")
      .select("*", { count: "exact", head: true })
      .eq("account_id", accountId);
    if ((agents ?? 0) > limits.agents) {
      violations.push({
        resource: "agents",
        current: agents ?? 0,
        limit: limits.agents,
      });
    }
  }

  // Check contacts
  if (limits.contacts !== null) {
    const { count: contacts } = await supabaseAdmin()
      .from("contacts")
      .select("*", { count: "exact", head: true })
      .eq("account_id", accountId);
    if ((contacts ?? 0) > limits.contacts) {
      violations.push({
        resource: "contacts",
        current: contacts ?? 0,
        limit: limits.contacts,
      });
    }
  }

  if (violations.length > 0) {
    return {
      ok: false,
      error: "Account exceeds new plan limits",
      requires_action: "reduce_usage",
      violations,
    };
  }

  return { ok: true };
}
