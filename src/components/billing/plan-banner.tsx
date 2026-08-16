"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUp,
  CalendarClock,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";

const DAY_MS = 1000 * 60 * 60 * 24;

type PlanInfo = {
  plan: string | null;
  subscription_status: string | null;
  trial_ends_at: string | null;
  period_ends_at: string | null;
  grace_period_ends_at: string | null;
  over_limits?: { resource: string; current: number; limit: number }[];
};

export function PlanBanner() {
  const [planInfo, setPlanInfo] = useState<PlanInfo | null>(null);

  // Fetch on mount. setState happens in an async continuation (not
  // synchronously in the effect body) and is guarded against unmount races.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/billing/usage")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data?.usage) return;
        setPlanInfo({
          plan: data.usage.plan ?? null,
          subscription_status: data.usage.subscription_status ?? null,
          trial_ends_at: data.usage.trial_ends_at ?? null,
          period_ends_at: data.usage.period_ends_at ?? null,
          grace_period_ends_at: data.usage.grace_period_ends_at ?? null,
          over_limits: data.usage.over_limits ?? undefined,
        });
      })
      .catch(() => {
        // non-critical
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!planInfo) return null;

  const { plan, subscription_status, trial_ends_at, period_ends_at, grace_period_ends_at } = planInfo;
  const now = new Date();

  const trialEnd = trial_ends_at ? new Date(trial_ends_at) : null;
  const periodEnd = period_ends_at ? new Date(period_ends_at) : null;
  const graceEnd = grace_period_ends_at ? new Date(grace_period_ends_at) : null;

  // The grace-period buffer only exists AFTER the trial/billing period has
  // lapsed. We must not show a "period has ended" warning while the period
  // is still running (e.g. 30+ days on a fresh monthly subscription). This
  // mirrors the middleware's definition of an active grace period.
  const trialEnded =
    subscription_status === "trial" && !!trialEnd && trialEnd <= now;
  const periodEnded =
    subscription_status === "active" && !!periodEnd && periodEnd <= now;
  const inGracePeriod =
    (trialEnded || periodEnded) && !!graceEnd && graceEnd > now;

  // Grace period warning (trial or paid plan expired but within grace period)
  if (inGracePeriod) {
    const isTrial = subscription_status === "trial";
    const daysRemaining = Math.ceil(
      (graceEnd!.getTime() - now.getTime()) / DAY_MS,
    );
    return (
      <div className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3">
        <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
        <div className="flex-1 text-sm">
          <span className="text-red-400">
            <strong>
              {isTrial ? "Your trial has expired" : "Your plan period has ended"}.
            </strong>{" "}
            You have {daysRemaining} day{daysRemaining !== 1 ? "s" : ""} left in
            your grace period. Upgrade now to avoid service interruption.
          </span>
        </div>
        <Button size="sm" asChild>
          <Link href="/subscription">
            <ArrowUp className="mr-1 h-3 w-3" />
            Upgrade
          </Link>
        </Button>
      </div>
    );
  }

  // Active paid account — show subtle green banner
  if (subscription_status === "active") {
    // Check if over limits (downgrade edge case)
    const overLimits = planInfo.over_limits ?? []
    if (overLimits.length > 0) {
      const parts = overLimits.map(
        (v) => `${v.current.toLocaleString()} ${v.resource} (limit: ${v.limit.toLocaleString()})`,
      )
      return (
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <div className="flex-1 text-sm">
            <span className="text-amber-400">
              <strong>Action required:</strong> Your account exceeds the{" "}
              <strong className="capitalize">{plan}</strong> plan limits:{" "}
              {parts.join(", ")}. Please reduce usage or upgrade your plan.
            </span>
          </div>
          <Button size="sm" asChild>
            <Link href="/subscription">Manage plan</Link>
          </Button>
        </div>
      )
    }

    // Renewal nudge: only when the next billing date is approaching. A
    // fresh monthly subscription with ~30 days left stays quiet here.
    const daysToPeriodEnd =
      periodEnd && periodEnd > now
        ? Math.ceil((periodEnd.getTime() - now.getTime()) / DAY_MS)
        : null;

    if (daysToPeriodEnd !== null && daysToPeriodEnd <= 7) {
      return (
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3">
          <CalendarClock className="h-4 w-4 shrink-0 text-amber-400" />
          <div className="flex-1 text-sm">
            <span className="text-amber-400">
              <strong>Renewal upcoming:</strong> Your billing period ends in{" "}
              <strong>
                {daysToPeriodEnd} day{daysToPeriodEnd !== 1 ? "s" : ""}
              </strong>
              . Review your subscription before it renews.
            </span>
          </div>
          <Button size="sm" variant="outline" className="border-amber-500/30" asChild>
            <Link href="/subscription">Manage subscription</Link>
          </Button>
        </div>
      )
    }

    return (
      <div className="flex items-center gap-3 rounded-lg border border-green-500/20 bg-green-500/10 px-4 py-3">
        <CheckCircle className="h-4 w-4 shrink-0 text-green-400" />
        <div className="flex-1 text-sm">
          <span className="text-green-400">
            You are on the <strong className="capitalize">{plan}</strong>{" "}
            plan.
          </span>
        </div>
        <Button size="sm" variant="outline" className="border-green-500/30" asChild>
          <Link href="/subscription">Manage subscription</Link>
        </Button>
      </div>
    );
  }

  // Trial account
  if (subscription_status === "trial" && trial_ends_at) {
    const daysRemaining = Math.ceil(
      (trialEnd!.getTime() - now.getTime()) / DAY_MS,
    );

    if (daysRemaining <= 0) {
      // Trial expired
      return (
        <div className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
          <div className="flex-1 text-sm">
            <span className="text-red-400">
              <strong>Your trial has expired.</strong> Upgrade now to restore
              access to your CRM.
            </span>
          </div>
          <Button size="sm" asChild>
            <Link href="/subscription">
              <ArrowUp className="mr-1 h-3 w-3" />
              Upgrade
            </Link>
          </Button>
        </div>
      );
    }

    if (daysRemaining <= 3) {
      // Trial ending soon (urgent)
      return (
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          <div className="flex-1 text-sm">
            <span className="text-amber-400">
              Your trial ends in{" "}
              <strong>
                {daysRemaining} day{daysRemaining !== 1 ? "s" : ""}
              </strong>
              . Upgrade to keep your data and access.
            </span>
          </div>
          <Button size="sm" asChild>
            <Link href="/subscription">
              <ArrowUp className="mr-1 h-3 w-3" />
              Upgrade
            </Link>
          </Button>
        </div>
      );
    }

    // Trial active
    return (
      <div className="flex items-center gap-3 rounded-lg border border-blue-500/20 bg-blue-500/10 px-4 py-3">
        <CheckCircle className="h-4 w-4 shrink-0 text-blue-400" />
        <div className="flex-1 text-sm">
          <span className="text-blue-400">
            You are on a <strong className="capitalize">{plan}</strong> trial.
            <strong>
              {" "}
              {daysRemaining} day{daysRemaining !== 1 ? "s" : ""} remaining.
            </strong>
          </span>
        </div>
        <Button size="sm" variant="outline" className="border-blue-500/30" asChild>
          <Link href="/subscription">Upgrade now</Link>
        </Button>
      </div>
    );
  }

  // Canceled
  if (subscription_status === "canceled") {
    return (
      <div className="flex items-center gap-3 rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3">
        <AlertTriangle className="h-4 w-4 shrink-0 text-red-400" />
        <div className="flex-1 text-sm">
          <span className="text-red-400">
            <strong>Your subscription has been canceled.</strong> Reactivate to
            restore access.
          </span>
        </div>
        <Button size="sm" asChild>
          <Link href="/subscription">Reactivate</Link>
        </Button>
      </div>
    );
  }

  return null;
}
