"use client";

import { useEffect, useState, useCallback } from "react";
import { SuperadminShell } from "../superadmin-shell";
import { formatDistanceToNow } from "date-fns";
import {
  Users,
  Building2,
  TrendingUp,
  Clock,
  AlertTriangle,
  ExternalLink,
} from "lucide-react";

type Analytics = {
  totals: {
    accounts: number;
    members: number;
  };
  byStatus: Record<string, number>;
  byPlan: Record<string, number>;
  expiringTrials: {
    id: string;
    name: string;
    subdomain: string | null;
    trial_ends_at: string;
  }[];
  expiredTrials: {
    id: string;
    name: string;
    subdomain: string | null;
    trial_ends_at: string;
  }[];
  recentSignups: {
    id: string;
    name: string;
    subdomain: string | null;
    created_at: string;
    plan: string;
    subscription_status: string;
  }[];
};

function AnalyticsContent() {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/superadmin/analytics");
      if (!res.ok) throw new Error("Failed to fetch analytics");
      const json = await res.json();
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
        {error}
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Analytics</h1>
        <p className="text-sm text-muted-foreground">
          Platform-wide overview
        </p>
      </div>

      {/* Totals */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Building2 className="h-5 w-5" />}
          label="Total Accounts"
          value={data.totals.accounts}
        />
        <StatCard
          icon={<Users className="h-5 w-5" />}
          label="Total Members"
          value={data.totals.members}
        />
        <StatCard
          icon={<TrendingUp className="h-5 w-5" />}
          label="Active Accounts"
          value={data.byStatus["active"] ?? 0}
        />
        <StatCard
          icon={<Clock className="h-5 w-5" />}
          label="Trial Accounts"
          value={data.byStatus["trial"] ?? 0}
        />
      </div>

      {/* Plan Distribution */}
      <div className="rounded-lg border border-border bg-card p-5">
        <h2 className="mb-4 text-lg font-semibold text-foreground">
          Plan Distribution
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(data.byPlan).map(([plan, count]) => (
            <div
              key={plan}
              className="rounded-lg border border-border bg-muted/30 p-3"
            >
              <p className="text-sm capitalize text-muted-foreground">
                {plan}
              </p>
              <p className="text-2xl font-bold text-foreground">{count}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Expiring Trials */}
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-400" />
          <h2 className="text-lg font-semibold text-foreground">
            Trials Expiring Soon (7 days)
          </h2>
        </div>
        {data.expiringTrials.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No trials expiring in the next 7 days.
          </p>
        ) : (
          <div className="space-y-2">
            {data.expiringTrials.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3"
              >
                <div>
                  <p className="font-medium text-foreground">{account.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {account.subdomain
                      ? `${account.subdomain}.app.wazdeal.com`
                      : "No subdomain"}
                  </p>
                </div>
                <span className="text-sm text-amber-400">
                  {formatDistanceToNow(new Date(account.trial_ends_at), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Expired Trials */}
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-red-400" />
          <h2 className="text-lg font-semibold text-foreground">
            Expired Trials
          </h2>
        </div>
        {data.expiredTrials.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No expired trials.
          </p>
        ) : (
          <div className="space-y-2">
            {data.expiredTrials.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3"
              >
                <div>
                  <p className="font-medium text-foreground">{account.name}</p>
                  <p className="text-sm text-muted-foreground">
                    {account.subdomain
                      ? `${account.subdomain}.app.wazdeal.com`
                      : "No subdomain"}
                  </p>
                </div>
                <span className="text-sm text-red-400">
                  Expired{" "}
                  {formatDistanceToNow(new Date(account.trial_ends_at), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Signups */}
      <div className="rounded-lg border border-border bg-card p-5">
        <div className="mb-4 flex items-center gap-2">
          <TrendingUp className="h-5 w-5 text-green-400" />
          <h2 className="text-lg font-semibold text-foreground">
            Recent Signups (7 days)
          </h2>
        </div>
        {data.recentSignups.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No new accounts in the last 7 days.
          </p>
        ) : (
          <div className="space-y-2">
            {data.recentSignups.map((account) => (
              <div
                key={account.id}
                className="flex items-center justify-between rounded-lg border border-border bg-muted/30 p-3"
              >
                <div>
                  <p className="font-medium text-foreground">{account.name}</p>
                  <p className="text-sm capitalize text-muted-foreground">
                    {account.plan} &middot; {account.subscription_status}
                  </p>
                </div>
                <span className="text-sm text-muted-foreground">
                  {formatDistanceToNow(new Date(account.created_at), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-2 flex items-center gap-2 text-muted-foreground">
        {icon}
        <span className="text-sm">{label}</span>
      </div>
      <p className="text-3xl font-bold text-foreground">{value}</p>
    </div>
  );
}

export default function SuperadminAnalyticsPage() {
  return (
    <SuperadminShell>
      <AnalyticsContent />
    </SuperadminShell>
  );
}

