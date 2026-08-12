"use client";

import { useAuth } from "@/hooks/use-auth";
import { canUseFeature, type Feature } from "@/lib/billing/features";

/**
 * Hook to check if the current account's plan allows a given feature.
 * Usage: const { canUse } = usePlanFeatures(); if (canUse("ai_drafts")) { ... }
 */
export function usePlanFeatures() {
  const { account } = useAuth();

  const canUse = (feature: Feature): boolean => {
    return canUseFeature((account?.plan as never) ?? null, feature);
  };

  return {
    canUse,
    plan: account?.plan ?? null,
    isStarter: account?.plan === "starter",
    isProfessional: account?.plan === "professional",
    isBusiness: account?.plan === "business",
  };
}
