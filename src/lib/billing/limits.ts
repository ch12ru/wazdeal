// ============================================================
// Plan limit enforcement — check and enforce account limits
// based on the current plan. Used by API routes to reject
// actions that would exceed the plan's limits.
// ============================================================
import { supabaseAdmin } from "@/lib/flows/admin-client";

export interface PlanLimits {
  agents: number | null; // null = unlimited
  contacts: number | null; // null = unlimited
  broadcasts_per_month: number | null; // null = unlimited
}

export interface Usage {
  agents: number;
  contacts: number;
  broadcasts_this_month: number;
}

export interface UsageWithLimits extends Usage {
  limits: PlanLimits;
  plan: string | null;
  subscription_status: string | null;
  trial_ends_at: string | null;
  period_starts_at: string | null;
  period_ends_at: string | null;
  grace_period_ends_at: string | null;
  over_limits: { resource: string; current: number; limit: number }[];
}

/**
 * Get the plan limits for a given plan ID.
 */
export async function getPlanLimits(planId: string): Promise<PlanLimits | null> {
  const { data: plan } = await supabaseAdmin()
    .from("plans")
    .select("agents, max_contacts, broadcasts_per_month")
    .eq("id", planId)
    .maybeSingle();

  if (!plan) return null;

  return {
    agents: plan.agents,
    contacts: plan.max_contacts,
    broadcasts_per_month: plan.broadcasts_per_month,
  };
}

/**
 * Get current usage for an account.
 */
export async function getAccountUsage(accountId: string): Promise<Usage> {
  const { count: agents } = await supabaseAdmin()
    .from("profiles")
    .select("*", { count: "exact", head: true })
    .eq("account_id", accountId);

  const { count: contacts } = await supabaseAdmin()
    .from("contacts")
    .select("*", { count: "exact", head: true })
    .eq("account_id", accountId);

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const { count: broadcasts } = await supabaseAdmin()
    .from("broadcasts")
    .select("*", { count: "exact", head: true })
    .eq("account_id", accountId)
    .gte("created_at", startOfMonth.toISOString());

  return {
    agents: agents ?? 0,
    contacts: contacts ?? 0,
    broadcasts_this_month: broadcasts ?? 0,
  };
}

/**
 * Get usage with limits for an account. Returns current usage
 * and the plan limits so the UI can show progress meters.
 */
export async function getUsageWithLimits(
  accountId: string,
): Promise<UsageWithLimits | null> {
  const { data: account } = await supabaseAdmin()
    .from("accounts")
    .select("plan, subscription_status, trial_ends_at, period_starts_at, period_ends_at, grace_period_ends_at")
    .eq("id", accountId)
    .maybeSingle();

  if (!account) return null;

  const [usage, limits] = await Promise.all([
    getAccountUsage(accountId),
    getPlanLimits(account.plan),
  ]);

  if (!limits) return null;

  // Calculate over limits (downgrade edge case)
  const overLimits: { resource: string; current: number; limit: number }[] = []
  if (limits.agents !== null && usage.agents > limits.agents) {
    overLimits.push({ resource: "agents", current: usage.agents, limit: limits.agents })
  }
  if (limits.contacts !== null && usage.contacts > limits.contacts) {
    overLimits.push({ resource: "contacts", current: usage.contacts, limit: limits.contacts })
  }

  return {
    ...usage,
    limits,
    plan: account.plan,
    subscription_status: account.subscription_status,
    trial_ends_at: account.trial_ends_at,
    period_starts_at: account.period_starts_at,
    period_ends_at: account.period_ends_at,
    grace_period_ends_at: account.grace_period_ends_at,
    over_limits: overLimits,
  };
}

/**
 * Check if a downgrade to the target plan is allowed.
 * Returns blocked=true if the account exceeds the new plan's limits.
 */
export async function canDowngrade(
  accountId: string,
  targetPlanId: string,
): Promise<{
  allowed: boolean;
  reason: string | null;
  violations: { resource: string; current: number; limit: number }[];
}> {
  const usage = await getAccountUsage(accountId);
  const limits = await getPlanLimits(targetPlanId);

  if (!limits) {
    return { allowed: false, reason: "Plan not found", violations: [] };
  }

  const violations: { resource: string; current: number; limit: number }[] = [];

  if (limits.agents !== null && usage.agents > limits.agents) {
    violations.push({
      resource: "agents",
      current: usage.agents,
      limit: limits.agents,
    });
  }

  if (limits.contacts !== null && usage.contacts > limits.contacts) {
    violations.push({
      resource: "contacts",
      current: usage.contacts,
      limit: limits.contacts,
    });
  }

  if (violations.length > 0) {
    const parts = violations.map(
      (v) => `${v.current} ${v.resource} (limit: ${v.limit})`,
    );
    return {
      allowed: false,
      reason: `Your account exceeds the ${targetPlanId} plan limits: ${parts.join(", ")}. Please reduce before downgrading.`,
      violations,
    };
  }

  return { allowed: true, reason: null, violations: [] };
}

/**
 * Check if the account can add more agents.
 */
export async function canAddAgent(accountId: string): Promise<{
  allowed: boolean;
  limit: number | null;
  current: number;
}> {
  const { data: account } = await supabaseAdmin()
    .from("accounts")
    .select("plan, subscription_status, trial_ends_at, period_starts_at, period_ends_at, grace_period_ends_at")
    .eq("id", accountId)
    .maybeSingle();

  if (!account) return { allowed: false, limit: null, current: 0 };

  const limits = await getPlanLimits(account.plan);
  if (!limits) return { allowed: false, limit: null, current: 0 };

  const usage = await getAccountUsage(accountId);

  if (limits.agents === null) {
    return { allowed: true, limit: null, current: usage.agents };
  }

  return {
    allowed: usage.agents < limits.agents,
    limit: limits.agents,
    current: usage.agents,
  };
}

/**
 * Check if the account can add more contacts.
 */
export async function canAddContact(accountId: string): Promise<{
  allowed: boolean;
  limit: number | null;
  current: number;
}> {
  const { data: account } = await supabaseAdmin()
    .from("accounts")
    .select("plan, subscription_status, trial_ends_at, period_starts_at, period_ends_at, grace_period_ends_at")
    .eq("id", accountId)
    .maybeSingle();

  if (!account) return { allowed: false, limit: null, current: 0 };

  const limits = await getPlanLimits(account.plan);
  if (!limits) return { allowed: false, limit: null, current: 0 };

  const usage = await getAccountUsage(accountId);

  if (limits.contacts === null) {
    return { allowed: true, limit: null, current: usage.contacts };
  }

  return {
    allowed: usage.contacts < limits.contacts,
    limit: limits.contacts,
    current: usage.contacts,
  };
}

/**
 * Check if the account can send more broadcasts this month.
 */
export async function canSendBroadcast(accountId: string): Promise<{
  allowed: boolean;
  limit: number | null;
  current: number;
}> {
  const { data: account } = await supabaseAdmin()
    .from("accounts")
    .select("plan, subscription_status, trial_ends_at, period_starts_at, period_ends_at, grace_period_ends_at")
    .eq("id", accountId)
    .maybeSingle();

  if (!account) return { allowed: false, limit: null, current: 0 };

  const limits = await getPlanLimits(account.plan);
  if (!limits) return { allowed: false, limit: null, current: 0 };

  const usage = await getAccountUsage(accountId);

  if (limits.broadcasts_per_month === null) {
    return { allowed: true, limit: null, current: usage.broadcasts_this_month };
  }

  return {
    allowed: usage.broadcasts_this_month < limits.broadcasts_per_month,
    limit: limits.broadcasts_per_month,
    current: usage.broadcasts_this_month,
  };
}






