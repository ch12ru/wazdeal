// ============================================================
// Feature gate helpers — check if the current account's plan
// allows a given feature. Used by both API routes and UI.
// ============================================================

export type PlanId = "starter" | "professional" | "business";

export interface Plan {
  id: PlanId;
  name: string;
  description: string | null;
  price_monthly: number;
  price_yearly: number;
  agents: number | null; // null = unlimited
  max_contacts: number | null; // null = unlimited
  broadcasts_per_month: number | null; // null = unlimited
  ai_enabled: boolean;
  advanced_analytics: boolean;
  api_access: boolean;
  custom_domain: boolean;
  priority_support: boolean;
}

export type Feature =
  | "ai_drafts"
  | "advanced_analytics"
  | "api_access"
  | "custom_domain"
  | "priority_support";

const FEATURE_PLAN_MAP: Record<Feature, PlanId[]> = {
  ai_drafts: ["professional", "business"],
  advanced_analytics: ["professional", "business"],
  api_access: ["business"],
  custom_domain: ["business"],
  priority_support: ["business"],
};

/**
 * Check if a plan has access to a given feature.
 */
export function canUseFeature(planId: PlanId | null, feature: Feature): boolean {
  if (!planId) return false;
  return FEATURE_PLAN_MAP[feature].includes(planId);
}

/**
 * Return the minimum plan required for a feature.
 */
export function minPlanForFeature(feature: Feature): PlanId {
  return FEATURE_PLAN_MAP[feature][0];
}

/**
 * Get all features available for a plan.
 */
export function featuresForPlan(planId: PlanId): Feature[] {
  return (Object.keys(FEATURE_PLAN_MAP) as Feature[]).filter((f) =>
    FEATURE_PLAN_MAP[f].includes(planId),
  );
}

/**
 * Compare two plans: returns positive if `a` is higher than `b`.
 */
export function comparePlans(a: PlanId, b: PlanId): number {
  const order: PlanId[] = ["starter", "professional", "business"];
  return order.indexOf(a) - order.indexOf(b);
}
