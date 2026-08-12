"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, X, Sparkles, Zap, Crown, AlertTriangle } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

type Usage = {
  agents: number;
  contacts: number;
  broadcasts_this_month: number;
  limits: {
    agents: number | null;
    contacts: number | null;
    broadcasts_per_month: number | null;
  };
};

type Plan = {
  id: string;
  name: string;
  description: string | null;
  price_monthly: number;
  price_yearly: number;
  agents: number | null;
  max_contacts: number | null;
  broadcasts_per_month: number | null;
  ai_enabled: boolean;
  auto_translate: boolean;
  advanced_analytics: boolean;
  api_access: boolean;
  custom_domain: boolean;
  priority_support: boolean;
};

const FEATURES = [
  { key: "agents", label: "Team members" },
  { key: "contacts", label: "Contacts" },
  { key: "broadcasts", label: "Broadcasts/month" },
  { key: "ai_enabled", label: "AI drafts & auto-reply" },
  { key: "advanced_analytics", label: "Advanced analytics" },
  { key: "api_access", label: "API access" },
  { key: "custom_domain", label: "Custom domain" },
  { key: "priority_support", label: "Priority support" },
] as const;

const PLAN_ICONS: Record<string, React.ReactNode> = {
  starter: <Zap className="h-5 w-5" />,
  professional: <Sparkles className="h-5 w-5" />,
  business: <Crown className="h-5 w-5" />,
};

function UsageMeter({
  label,
  current,
  limit,
}: {
  label: string;
  current: number;
  limit: number | null;
}) {
  const isUnlimited = limit === null;
  const pct = isUnlimited ? 0 : Math.min((current / limit) * 100, 100);
  const isWarning = !isUnlimited && pct >= 70 && pct < 90;
  const isDanger = !isUnlimited && pct >= 90;

  return (
    <div className="rounded-lg border border-border bg-muted/30 p-3">
      <div className="mb-1 flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span
          className={cn(
            "font-medium",
            isDanger
              ? "text-red-400"
              : isWarning
                ? "text-amber-400"
                : "text-foreground",
          )}
        >
          {current.toLocaleString()}
          {isUnlimited ? " (unlimited)" : ` / ${limit?.toLocaleString()}`}
        </span>
      </div>
      {!isUnlimited && (
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              "h-full rounded-full transition-all",
              isDanger
                ? "bg-red-500"
                : isWarning
                  ? "bg-amber-500"
                  : "bg-primary",
            )}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
      {isDanger && (
        <p className="mt-1 text-xs text-red-400">
          Approaching limit. Upgrade for more capacity.
        </p>
      )}
    </div>
  );
}

export default function SubscriptionPage() {
  const { account, accountId } = useAuth();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [billingPeriod, setBillingPeriod] = useState<"monthly" | "yearly">(
    "monthly",
  );
  const [upgrading, setUpgrading] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState<Plan | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [downgradeWarning, setDowngradeWarning] = useState<string | null>(null);

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/billing/plans");
      if (!res.ok) throw new Error("Failed to fetch plans");
      const data = await res.json();
      setPlans(data.plans ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/usage");
      if (!res.ok) throw new Error("Failed to fetch usage");
      const data = await res.json();
      setUsage(data.usage ?? null);
    } catch {
      // non-critical
    }
  }, []);

  useEffect(() => {
    void fetchPlans();
    void fetchUsage();
  }, [fetchPlans, fetchUsage]);

  const handlePlanChange = useCallback(
    (plan: Plan) => {
      setError(null);
      setDowngradeWarning(null);
      if (plan.id === account?.plan) return;

      const order = ["starter", "professional", "business"];
      const isDowngrade =
        order.indexOf(plan.id) < order.indexOf(account?.plan ?? "");

      if (isDowngrade && usage) {
        const violations: string[] = [];
        if (plan.agents !== null && usage.agents > plan.agents) {
          violations.push(
            `You have ${usage.agents} agents but ${plan.name} allows ${plan.agents}`,
          );
        }
        if (plan.max_contacts !== null && usage.contacts > plan.max_contacts) {
          violations.push(
            `You have ${usage.contacts.toLocaleString()} contacts but ${plan.name} allows ${plan.max_contacts.toLocaleString()}`,
          );
        }
        if (violations.length > 0) {
          setDowngradeWarning(
            `Cannot downgrade: ${violations.join(". ")}. Please reduce before downgrading.`,
          );
          return;
        }
        const lostFeatures: string[] = [];
        if (!plan.ai_enabled && account?.plan !== "starter")
          lostFeatures.push("AI drafts & auto-reply");
        if (!plan.advanced_analytics)
          lostFeatures.push("Advanced analytics");
        if (!plan.api_access && account?.plan === "business")
          lostFeatures.push("API access");
        if (lostFeatures.length > 0) {
          setDowngradeWarning(`You will lose: ${lostFeatures.join(", ")}.`);
        }
      }
      setShowConfirm(plan);
    },
    [account?.plan, usage],
  );

  const [success, setSuccess] = useState(false);
  const [requestedPlan, setRequestedPlan] = useState<string | null>(null);

  const confirmUpgrade = useCallback(() => {
    if (!showConfirm) return;
    setRequestedPlan(showConfirm.name);
    setUpgrading(true);
    // Create an upgrade request for the superadmin to process
    void (async () => {
      try {
        const res = await fetch('/api/billing/request-upgrade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            account_id: accountId,
            new_plan: showConfirm.id,
            billing_period: billingPeriod,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || 'Failed to submit upgrade request');
        }
        setUpgrading(false);
        setShowConfirm(null);
        setSuccess(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Upgrade failed');
        setUpgrading(false);
      }
    })();
  }, [showConfirm, accountId, billingPeriod]);

  const currentPlan = plans.find((p) => p.id === account?.plan);

  const formatValue = (plan: Plan, key: string): string => {
    switch (key) {
      case "agents":
        return plan.agents ? String(plan.agents) : "Unlimited";
      case "contacts":
        return plan.max_contacts
          ? plan.max_contacts >= 1000
            ? `${plan.max_contacts / 1000}K`
            : String(plan.max_contacts)
          : "Unlimited";
      case "broadcasts":
        return plan.broadcasts_per_month
          ? plan.broadcasts_per_month >= 1000
            ? `${plan.broadcasts_per_month / 1000}K`
            : String(plan.broadcasts_per_month)
          : "Unlimited";
      default:
        return "";
    }
  };

  const isChecked = (plan: Plan, key: string): boolean => {
    if (key === "agents" || key === "contacts" || key === "broadcasts")
      return true;
    return (plan as Record<string, unknown>)[key] === true;
  };

  const isCurrentPlan = (planId: string) => planId === account?.plan;
  const isDowngrade = (planId: string) => {
    const order = ["starter", "professional", "business"];
    const currentIndex = order.indexOf(account?.plan ?? "");
    const targetIndex = order.indexOf(planId);
    return targetIndex < currentIndex;
  };

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading plans...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">
          Plans & Subscription
        </h1>
        <p className="text-sm text-muted-foreground">
          Upgrade or downgrade your plan anytime
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm text-green-400">
          <strong>Upgrade request received!</strong> Our team will contact you
          shortly to complete your upgrade to{" "}
          <strong className="text-green-300">
            {requestedPlan ?? "the new plan"}
          </strong>
          . Your plan will be activated once payment is arranged.
        </div>
      )}

      {/* Current plan summary */}
      {currentPlan && (
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">Current plan</p>
              <p className="text-lg font-semibold text-foreground">
                {currentPlan.name} — $
                {billingPeriod === "monthly"
                  ? currentPlan.price_monthly
                  : Math.round(currentPlan.price_yearly / 12)}
                /mo
              </p>
            </div>
            <Badge variant="outline" className="bg-primary/10 text-primary">
              {account?.subscription_status === "trial"
                ? "Trial"
                : account?.subscription_status ?? "Active"}
            </Badge>
          </div>
        </div>
      )}

      {/* Billing period toggle */}
      <div className="flex items-center justify-center gap-2">
        <button
          onClick={() => setBillingPeriod("monthly")}
          className={cn(
            "rounded-lg px-4 py-2 text-sm font-medium",
            billingPeriod === "monthly"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Monthly
        </button>
        <button
          onClick={() => setBillingPeriod("yearly")}
          className={cn(
            "rounded-lg px-4 py-2 text-sm font-medium",
            billingPeriod === "yearly"
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          Yearly
          <span className="ml-1 text-xs text-green-400">(save 17%)</span>
        </button>
      </div>

      {/* Downgrade warning */}
      {downgradeWarning && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 p-4 text-sm text-amber-400">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{downgradeWarning}</span>
        </div>
      )}

      {/* Usage meters */}
      {usage && (
        <div className="rounded-lg border border-border bg-card p-4">
          <h2 className="mb-3 text-sm font-semibold text-foreground">
            Current usage
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <UsageMeter
              label="Team members"
              current={usage.agents}
              limit={usage.limits.agents}
            />
            <UsageMeter
              label="Contacts"
              current={usage.contacts}
              limit={usage.limits.contacts}
            />
            <UsageMeter
              label="Broadcasts this month"
              current={usage.broadcasts_this_month}
              limit={usage.limits.broadcasts_per_month}
            />
          </div>
        </div>
      )}

      {/* Plan cards */}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => {
          const price =
            billingPeriod === "monthly"
              ? plan.price_monthly
              : Math.round(plan.price_yearly / 12);
          const isCurrent = isCurrentPlan(plan.id);
          const downgrade = isDowngrade(plan.id);

          return (
            <div
              key={plan.id}
              className={cn(
                "relative rounded-lg border bg-card p-5",
                isCurrent
                  ? "border-primary ring-1 ring-primary"
                  : "border-border",
                plan.id === "professional" &&
                  !isCurrent &&
                  "border-primary/50",
              )}
            >
              {plan.id === "professional" && (
                <Badge className="absolute -top-2 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground">
                  Popular
                </Badge>
              )}

              <div className="mb-4 flex items-center gap-2 text-foreground">
                {PLAN_ICONS[plan.id]}
                <h3 className="text-lg font-semibold">{plan.name}</h3>
              </div>

              <p className="mb-4 text-sm text-muted-foreground">
                {plan.description}
              </p>

              <div className="mb-4">
                <span className="text-3xl font-bold text-foreground">
                  ${price}
                </span>
                <span className="text-muted-foreground">/mo</span>
                {billingPeriod === "yearly" && (
                  <p className="text-xs text-muted-foreground">
                    ${plan.price_yearly}/year
                  </p>
                )}
              </div>

              <div className="mb-4 space-y-2 text-sm">
                <div className="flex items-center gap-2 text-foreground">
                  <Check className="h-4 w-4 text-green-400" />
                  {plan.agents ? `${plan.agents} agents` : "Unlimited agents"}
                </div>
                <div className="flex items-center gap-2 text-foreground">
                  <Check className="h-4 w-4 text-green-400" />
                  {plan.max_contacts
                    ? `${plan.max_contacts / 1000}K contacts`
                    : "Unlimited contacts"}
                </div>
                {plan.ai_enabled && (
                  <div className="flex items-center gap-2 text-foreground">
                    <Check className="h-4 w-4 text-green-400" />
                    AI drafts & auto-reply
                  </div>
                )}
                {plan.api_access && (
                  <div className="flex items-center gap-2 text-foreground">
                    <Check className="h-4 w-4 text-green-400" />
                    API access
                  </div>
                )}
              </div>

              <Button
                variant={isCurrent ? "outline" : "default"}
                className="w-full"
                disabled={isCurrent || upgrading === plan.id}
                onClick={() => handlePlanChange(plan)}
              >
                {upgrading === plan.id
                  ? "Processing..."
                  : isCurrent
                    ? "Current plan"
                    : downgrade
                      ? "Downgrade"
                      : "Upgrade"}
              </Button>
            </div>
          );
        })}
      </div>

      {/* Feature comparison table */}
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Feature comparison
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="pb-3 text-left text-muted-foreground">
                  Feature
                </th>
                {plans.map((plan) => (
                  <th
                    key={plan.id}
                    className="pb-3 text-center text-foreground"
                  >
                    {plan.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {FEATURES.map((feature) => (
                <tr
                  key={feature.key}
                  className="border-b border-border last:border-0"
                >
                  <td className="py-3 text-foreground">{feature.label}</td>
                  {plans.map((plan) => (
                    <td key={plan.id} className="py-3 text-center">
                      {feature.key === "agents" ? (
                        <span className="text-foreground">
                          {formatValue(plan, feature.key)}
                        </span>
                      ) : feature.key === "contacts" ? (
                        <span className="text-foreground">
                          {formatValue(plan, feature.key)}
                        </span>
                      ) : feature.key === "broadcasts" ? (
                        <span className="text-foreground">
                          {formatValue(plan, feature.key)}
                        </span>
                      ) : isChecked(plan, feature.key) ? (
                        <Check className="mx-auto h-4 w-4 text-green-400" />
                      ) : (
                        <X className="mx-auto h-4 w-4 text-muted-foreground" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* BYOK notice */}
      <div className="rounded-lg border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
        <strong className="text-foreground">Bring Your Own Key (BYOK):</strong>{" "}
        You connect your own WhatsApp Business API key. You pay Meta directly
        for messaging — we never mark it up. Your subscription covers the CRM
        platform only.
      </div>

      {/* Upgrade confirmation modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl">
            <h3 className="mb-2 text-lg font-semibold text-foreground">
              Upgrade to {showConfirm.name}
            </h3>
            <p className="mb-4 text-sm text-muted-foreground">
              You are upgrading from{" "}
              <strong className="text-foreground">
                {currentPlan?.name ?? "your current plan"}
              </strong>{" "}
              to{" "}
              <strong className="text-foreground">{showConfirm.name}</strong>.
            </p>

            <div className="mb-4 rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">
                  {billingPeriod === "monthly" ? "Monthly" : "Yearly"} price
                </span>
                <span className="font-semibold text-foreground">
                  $
                  {billingPeriod === "monthly"
                    ? showConfirm.price_monthly
                    : Math.round(showConfirm.price_yearly / 12)}
                  /mo
                </span>
              </div>
              {billingPeriod === "yearly" && (
                <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                  <span>Billed annually</span>
                  <span>${showConfirm.price_yearly}/year</span>
                </div>
              )}
            </div>

            <div className="mb-4 rounded-lg border border-blue-500/20 bg-blue-500/10 p-3 text-sm text-blue-400">
              <strong>Manual billing:</strong> After confirming, our team will
              contact you to arrange payment. Your plan will be activated once
              payment is received.
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setShowConfirm(null)}
                disabled={upgrading !== null}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={confirmUpgrade}
                disabled={upgrading !== null}
              >
                {upgrading ? "Processing..." : "Confirm upgrade"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
