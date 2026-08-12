"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { SuperadminShell } from "../superadmin-shell";
import {
  Users,
  Radio,
  Check,
  X,
  DollarSign,
  Zap,
  Crown,
  Sparkles,
  Shield,
} from "lucide-react";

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
  advanced_analytics: boolean;
  api_access: boolean;
  custom_domain: boolean;
  priority_support: boolean;
  trial_days: number | null;
  account_count: number;
};

const PLAN_ICONS: Record<string, React.ReactNode> = {
  starter: <Zap className="h-5 w-5" />,
  professional: <Sparkles className="h-5 w-5" />,
  business: <Crown className="h-5 w-5" />,
};

function PlansContent() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Track per-plan pending trial_days edits so we can show a live
  // preview before the user hits "save".
  const [trialDraft, setTrialDraft] = useState<Record<string, number | null>>({});
  const [saving, setSaving] = useState<Record<string, boolean>>({});

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/superadmin/plans");
      if (!res.ok) throw new Error("Failed to fetch plans");
      const data = await res.json();
      setPlans(data.plans ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPlans();
  }, [fetchPlans]);

  const handleTrialToggle = useCallback((planId: string, enabled: boolean) => {
    setTrialDraft((prev) => ({
      ...prev,
      [planId]: enabled ? (prev[planId] ?? 14) : null,
    }));
  }, []);

  const handleTrialDaysChange = useCallback((planId: string, days: string) => {
    setTrialDraft((prev) => ({
      ...prev,
      [planId]: days === "" ? null : parseInt(days, 10) || 0,
    }));
  }, []);

  const saveTrialSettings = useCallback(async (planId: string) => {
    setSaving((prev) => ({ ...prev, [planId]: true }));
    try {
      const res = await fetch(`/api/superadmin/plans/${planId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trial_days: trialDraft[planId] ?? null }),
      });
      if (!res.ok) throw new Error("Failed to update plan");
      const data = await res.json();
      setPlans((prev) =>
        prev.map((p) =>
          p.id === planId ? { ...p, trial_days: data.plan.trial_days } : p,
        ),
      );
      setTrialDraft((prev) => {
        const next = { ...prev };
        delete next[planId];
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setSaving((prev) => ({ ...prev, [planId]: false }));
    }
  }, [trialDraft]);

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
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Plans & Pricing</h1>
        <p className="text-sm text-muted-foreground">
          {plans.length} pricing tier{plans.length !== 1 ? "s" : ""} configured
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <div
            key={plan.id}
            className={`relative rounded-lg border bg-card p-5 ${
              plan.id === "professional"
                ? "border-primary ring-1 ring-primary"
                : "border-border"
            }`}
          >
            {plan.id === "professional" && (
              <Badge className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground">
                Popular
              </Badge>
            )}

            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-foreground">
                {PLAN_ICONS[plan.id]}
                <h3 className="text-lg font-semibold">{plan.name}</h3>
              </div>
              <Badge variant="outline" className="bg-primary/10 text-primary">
                {plan.account_count} account
                {plan.account_count !== 1 ? "s" : ""}
              </Badge>
            </div>

            <p className="mb-4 text-sm text-muted-foreground">
              {plan.description}
            </p>

            {/* Pricing */}
            <div className="mb-4">
              <div className="flex items-baseline gap-1">
                <span className="text-3xl font-bold text-foreground">
                  ${plan.price_monthly}
                </span>
                <span className="text-muted-foreground">/mo</span>
              </div>
              <p className="text-xs text-muted-foreground">
                ${plan.price_yearly}/year (save 17%)
              </p>
            </div>

            {/* Limits */}
            <div className="mb-4 space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Agents:</span>
                <span className="text-foreground">
                  {plan.agents ?? "Unlimited"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Contacts:</span>
                <span className="text-foreground">
                  {plan.max_contacts
                    ? plan.max_contacts >= 1000
                      ? `${plan.max_contacts / 1000}K`
                      : plan.max_contacts
                    : "Unlimited"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Broadcasts/mo:</span>
                <span className="text-foreground">
                  {plan.broadcasts_per_month
                    ? plan.broadcasts_per_month >= 1000
                      ? `${plan.broadcasts_per_month / 1000}K`
                      : plan.broadcasts_per_month
                    : "Unlimited"}
                </span>
              </div>
            </div>

            {/* Features */}
            <div className="flex flex-wrap gap-2">
              <FeatureBadge enabled={plan.ai_enabled} label="AI" />
              <FeatureBadge enabled={plan.advanced_analytics} label="Analytics" />
              <FeatureBadge enabled={plan.api_access} label="API" />
              <FeatureBadge enabled={plan.custom_domain} label="Custom Domain" />
              <FeatureBadge
                enabled={plan.priority_support}
                label="Priority Support"
              />
            </div>

            {/* Trial toggle */}
            <div className="mt-4 border-t border-border pt-4">
              <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-foreground">
                  Free trial
                </label>
                <Switch
                  checked={trialDraft[plan.id] !== undefined ? trialDraft[plan.id] !== null : (plan.trial_days ?? null) !== null}
                  onCheckedChange={(checked) => handleTrialToggle(plan.id, checked)}
                />
              </div>
              {(trialDraft[plan.id] !== undefined
                ? trialDraft[plan.id]
                : plan.trial_days) !== null && (
                <div className="mt-2 flex items-center gap-2">
                  <Input
                    type="number"
                    min={0}
                    placeholder="Days"
                    value={
                      trialDraft[plan.id] !== undefined
                        ? trialDraft[plan.id]?.toString() ?? ""
                        : plan.trial_days?.toString() ?? ""
                    }
                    onChange={(e) => handleTrialDaysChange(plan.id, e.target.value)}
                    className="w-20 border-border bg-muted text-foreground"
                  />
                  <span className="text-sm text-muted-foreground">
                    days trial
                  </span>
                </div>
              )}
              <Button
                size="sm"
                variant="outline"
                className="mt-2 w-full border-border text-muted-foreground hover:bg-muted hover:text-foreground"
                disabled={
                  trialDraft[plan.id] === undefined || saving[plan.id]
                }
                onClick={() => saveTrialSettings(plan.id)}
              >
                {saving[plan.id] ? "Saving..." : "Save trial settings"}
              </Button>
            </div>
          </div>
        ))}
      </div>

      {plans.length === 0 && !error && (
        <div className="rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">
          No plans configured yet.
        </div>
      )}

      {/* Summary table */}
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Feature Comparison
        </h2>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Feature</TableHead>
                {plans.map((plan) => (
                  <TableHead key={plan.id} className="text-center">
                    {plan.name}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <TableCell className="font-medium">Price/mo</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    ${plan.price_monthly}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Price/year</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    ${plan.price_yearly}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Agents</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    {plan.agents ?? "∞"}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Contacts</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    {plan.max_contacts
                      ? plan.max_contacts >= 1000
                        ? `${plan.max_contacts / 1000}K`
                        : plan.max_contacts
                      : "∞"}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Broadcasts/mo</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    {plan.broadcasts_per_month
                      ? plan.broadcasts_per_month >= 1000
                        ? `${plan.broadcasts_per_month / 1000}K`
                        : plan.broadcasts_per_month
                      : "∞"}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Trial</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    {plan.trial_days ? `${plan.trial_days}d` : "—"}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">AI Features</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    {plan.ai_enabled ? (
                      <Check className="mx-auto h-4 w-4 text-green-400" />
                    ) : (
                      <X className="mx-auto h-4 w-4 text-muted-foreground" />
                    )}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">API Access</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    {plan.api_access ? (
                      <Check className="mx-auto h-4 w-4 text-green-400" />
                    ) : (
                      <X className="mx-auto h-4 w-4 text-muted-foreground" />
                    )}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Custom Domain</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    {plan.custom_domain ? (
                      <Check className="mx-auto h-4 w-4 text-green-400" />
                    ) : (
                      <X className="mx-auto h-4 w-4 text-muted-foreground" />
                    )}
                  </TableCell>
                ))}
              </TableRow>
              <TableRow>
                <TableCell className="font-medium">Priority Support</TableCell>
                {plans.map((plan) => (
                  <TableCell key={plan.id} className="text-center">
                    {plan.priority_support ? (
                      <Check className="mx-auto h-4 w-4 text-green-400" />
                    ) : (
                      <X className="mx-auto h-4 w-4 text-muted-foreground" />
                    )}
                  </TableCell>
                ))}
              </TableRow>
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
}

function FeatureBadge({ enabled, label }: { enabled: boolean; label: string }) {
  return (
    <Badge
      variant="outline"
      className={
        enabled
          ? "bg-green-500/10 text-green-400 border-green-500/20"
          : "bg-red-500/10 text-red-400 border-red-500/20"
      }
    >
      {enabled ? (
        <Check className="mr-1 h-3 w-3" />
      ) : (
        <X className="mr-1 h-3 w-3" />
      )}
      {label}
    </Badge>
  );
}

export default function SuperadminPlansPage() {
  return (
    <SuperadminShell>
      <PlansContent />
    </SuperadminShell>
  );
}
