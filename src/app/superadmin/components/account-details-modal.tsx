"use client";

import { useEffect, useCallback, useState } from "react";
import {
  X,
  Mail,
  Users,
  Calendar,
  CreditCard,
  Globe,
  MessageSquare,
  AlertTriangle,
  CheckCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDistanceToNow, format } from "date-fns";

type AccountDetails = {
  id: string;
  name: string;
  subdomain: string | null;
  plan: string | null;
  subscription_status: string | null;
  trial_ends_at: string | null;
  period_starts_at: string | null;
  period_ends_at: string | null;
  owner_email: string | null;
  member_count: number;
  created_at: string;
  usage: {
    agents: number;
    contacts: number;
    broadcasts_this_month: number;
    limits: {
      agents: number | null;
      contacts: number | null;
      broadcasts_per_month: number | null;
    };
  } | null;
};

export function AccountDetailsModal({
  accountId,
  onClose,
}: {
  accountId: string | null;
  onClose: () => void;
}) {
  const [account, setAccount] = useState<AccountDetails | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDetails = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/superadmin/accounts/${accountId}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setAccount(data.account ?? null);
    } catch {
      setAccount(null);
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    void fetchDetails();
  }, [fetchDetails]);

  if (!accountId) return null;

  const getStatus = () => {
    if (!account) return { label: "—", color: "bg-muted" };
    const { subscription_status, trial_ends_at } = account;
    if (subscription_status === "trial") {
      if (trial_ends_at && new Date(trial_ends_at) < new Date()) {
        return { label: "Trial Expired", color: "bg-red-500/10 text-red-400" };
      }
      return { label: "Trial", color: "bg-blue-500/10 text-blue-400" };
    }
    if (subscription_status === "active")
      return { label: "Active", color: "bg-green-500/10 text-green-400" };
    if (subscription_status === "canceled")
      return { label: "Canceled", color: "bg-red-500/10 text-red-400" };
    return { label: subscription_status, color: "bg-muted" };
  };

  const status = getStatus();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-lg border border-border bg-card p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-foreground">
            Account Details
          </h3>
          <button
            onClick={onClose}
            className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="flex h-32 items-center justify-center">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        ) : account ? (
          <div className="space-y-4">
            {/* Header */}
            <div>
              <h4 className="text-xl font-bold text-foreground">
                {account.name}
              </h4>
              <div className="mt-1 flex items-center gap-2">
                <Badge variant="outline" className={status.color}>
                  {status.label}
                </Badge>
                {account.plan && (
                  <Badge variant="outline" className="bg-primary/10 text-primary capitalize">
                    {account.plan}
                  </Badge>
                )}
              </div>
            </div>

            {/* Contact info */}
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <Mail className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Owner:</span>
                <span className="text-foreground">{account.owner_email ?? "—"}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Globe className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Subdomain:</span>
                <span className="text-foreground">
                  {account.subdomain
                    ? `${account.subdomain}.app.wazdeal.com`
                    : "—"}
                </span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Members:</span>
                <span className="text-foreground">{account.member_count}</span>
              </div>
            </div>

            {/* Billing */}
            <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
              <h5 className="text-sm font-medium text-foreground">Billing</h5>
              <div className="flex items-center gap-2 text-sm">
                <CreditCard className="h-4 w-4 text-muted-foreground" />
                <span className="text-muted-foreground">Created:</span>
                <span className="text-foreground">
                  {format(new Date(account.created_at), "MMM d, yyyy")}
                </span>
              </div>
              {account.period_ends_at && (
                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Period ends:</span>
                  <span className="text-foreground">
                    {format(new Date(account.period_ends_at), "MMM d, yyyy")}
                    {" "}
                    <span className="text-muted-foreground">
                      ({formatDistanceToNow(new Date(account.period_ends_at), { addSuffix: true })})
                    </span>
                  </span>
                </div>
              )}
              {account.subscription_status === "trial" && account.trial_ends_at && (
                <div className="flex items-center gap-2 text-sm">
                  {new Date(account.trial_ends_at) < new Date() ? (
                    <AlertTriangle className="h-4 w-4 text-red-400" />
                  ) : (
                    <CheckCircle className="h-4 w-4 text-blue-400" />
                  )}
                  <span className="text-muted-foreground">Trial ends:</span>
                  <span className={new Date(account.trial_ends_at) < new Date() ? "text-red-400" : "text-blue-400"}>
                    {format(new Date(account.trial_ends_at), "MMM d, yyyy")}
                    {" "}
                    ({formatDistanceToNow(new Date(account.trial_ends_at), { addSuffix: true })})
                  </span>
                </div>
              )}
            </div>

            {/* Usage */}
            {account.usage && (
              <div className="rounded-lg border border-border bg-muted/30 p-3 space-y-2">
                <h5 className="text-sm font-medium text-foreground">Usage</h5>
                <UsageRow
                  label="Agents"
                  current={account.usage.agents}
                  limit={account.usage.limits.agents}
                />
                <UsageRow
                  label="Contacts"
                  current={account.usage.contacts}
                  limit={account.usage.limits.contacts}
                />
                <UsageRow
                  label="Broadcasts (this month)"
                  current={account.usage.broadcasts_this_month}
                  limit={account.usage.limits.broadcasts_per_month}
                />
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() =>
                  window.open(
                    `https://${account.subdomain}.app.wazdeal.com/login`,
                    "_blank",
                  )
                }
                disabled={!account.subdomain}
              >
                <MessageSquare className="mr-1 h-3 w-3" />
                Open account
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Account not found.</p>
        )}
      </div>
    </div>
  );
}

function UsageRow({
  label,
  current,
  limit,
}: {
  label: string;
  current: number;
  limit: number | null;
}) {
  const pct = limit === null ? 0 : Math.min((current / limit) * 100, 100);
  const isOver = limit !== null && current > limit;
  const isNear = limit !== null && pct >= 90 && !isOver;

  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span
          className={
            isOver ? "text-red-400" : isNear ? "text-amber-400" : "text-foreground"
          }
        >
          {current.toLocaleString()}
          {limit === null ? " (∞)" : ` / ${limit.toLocaleString()}`}
        </span>
      </div>
      {limit !== null && (
        <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className={
              isOver
                ? "h-full bg-red-500"
                : isNear
                  ? "h-full bg-amber-500"
                  : "h-full bg-primary"
            }
            style={{ width: `${Math.min(pct, 100)}%` }}
          />
        </div>
      )}
    </div>
  );
}

