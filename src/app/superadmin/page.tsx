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
import { Input } from "@/components/ui/input";
import { Search, ExternalLink, Check, X, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { SuperadminShell } from "./superadmin-shell";
import { AccountDetailsModal } from "./components/account-details-modal";
import { Button } from "@/components/ui/button";

type UpgradeRequest = {
  id: string;
  current_plan: string;
  requested_plan: string;
  billing_period: string;
  status: string;
  created_at: string;
  account: { id: string; name: string; subdomain: string | null; plan: string };
  user: { full_name: string; email: string };
};

type Account = {
  id: string;
  name: string;
  subdomain: string | null;
  plan: string | null;
  status: string;
  statusColor: string;
  subscription_status: string | null;
  actionNeeded: string | null;
  actionType: "none" | "contact" | "upgrade" | "payment" | "suspend";
  trial_ends_at: string | null;
  period_starts_at: string | null;
  period_ends_at: string | null;
  grace_period_ends_at: string | null;
  owner_email: string | null;
  member_count: number;
  contact_count: number;
  limits: {
    agents: number | null;
    contacts: number | null;
    broadcasts_per_month: number | null;
  } | null;
  over_limits: string[];
  created_at: string;
};

const STATUS_COLORS = {
  trial: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  active: "bg-green-500/10 text-green-400 border-green-500/20",
  canceled: "bg-red-500/10 text-red-400 border-red-500/20",
};

const PLAN_BADGES = {
  starter: { label: "Starter", class: "bg-purple-500/10 text-purple-400" },
  professional: { label: "Pro", class: "bg-indigo-500/10 text-indigo-400" },
  business: { label: "Business", class: "bg-amber-500/10 text-amber-400" },
};

function UpgradeRequestsPanel() {
  const [requests, setRequests] = useState<UpgradeRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolving, setResolving] = useState<string | null>(null);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/superadmin/upgrade-requests?status=pending");
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setRequests(data.requests ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchRequests();
  }, [fetchRequests]);

  const [confirmApprove, setConfirmApprove] = useState<UpgradeRequest | null>(
    null,
  );

  const handleResolve = useCallback(
    async (requestId: string, action: "approve" | "reject") => {
      if (action === "approve") {
        const req = requests.find((r) => r.id === requestId);
        if (req) {
          setConfirmApprove(req);
          return;
        }
      }
      await doResolve(requestId, action);
    },
    [requests],
  );

  const doResolve = useCallback(
    async (requestId: string, action: "approve" | "reject") => {
      setResolving(requestId);
      setConfirmApprove(null);
      setError(null);
      try {
        const res = await fetch(
          `/api/superadmin/upgrade-requests/${requestId}/resolve`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action }),
          },
        );
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Failed to process");
        }
        setRequests((prev) => prev.filter((r) => r.id !== requestId));
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
      } finally {
        setResolving(null);
      }
    },
    [],
  );

  if (loading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (requests.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="h-4 w-4" />
          No pending upgrade requests
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card">
      <div className="border-b border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-amber-400" />
          <h2 className="text-sm font-semibold text-foreground">
            Pending Upgrade Requests
          </h2>
          <Badge variant="outline" className="bg-amber-500/10 text-amber-400">
            {requests.length}
          </Badge>
        </div>
      </div>
      <div className="divide-y divide-border">
        {requests.map((req) => (
          <div key={req.id} className="flex items-center gap-4 p-4">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-foreground">
                  {req.account.name}
                </span>
                <Badge variant="outline" className="text-xs">
                  {req.user.email}
                </Badge>
              </div>
              <div className="mt-1 flex items-center gap-2 text-sm">
                <span className="text-muted-foreground">
                  {req.current_plan} → {req.requested_plan}
                </span>
                <span className="text-muted-foreground">•</span>
                <span className="text-muted-foreground">
                  {req.billing_period}
                </span>
                <span className="text-muted-foreground">•</span>
                <span className="text-muted-foreground">
                  {formatDistanceToNow(new Date(req.created_at), {
                    addSuffix: true,
                  })}
                </span>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                className="border-green-500/30 text-green-400 hover:bg-green-500/10"
                disabled={resolving === req.id}
                onClick={() => handleResolve(req.id, "approve")}
              >
                <Check className="mr-1 h-3 w-3" />
                Approve
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                disabled={resolving === req.id}
                onClick={() => handleResolve(req.id, "reject")}
              >
                <X className="mr-1 h-3 w-3" />
                Reject
              </Button>
            </div>
          </div>
        ))}
      </div>
      {/* Approve confirmation modal */}
      {confirmApprove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="mx-4 w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xl">
            <h3 className="mb-2 text-lg font-semibold text-foreground">
              Confirm Upgrade Approval
            </h3>
            <p className="mb-4 text-sm text-muted-foreground">
              Approve upgrade for{" "}
              <strong className="text-foreground">
                {confirmApprove.account.name}
              </strong>{" "}
              from{" "}
              <strong className="text-foreground">
                {confirmApprove.current_plan}
              </strong>{" "}
              to{" "}
              <strong className="text-foreground">
                {confirmApprove.requested_plan}
              </strong>
              ?
            </p>

            <div className="mb-4 rounded-lg border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-amber-400">
              <strong>Manual billing reminder:</strong> Only approve after you
              have confirmed payment has been received from the customer. This
              will immediately activate their new plan.
            </div>

            <div className="mb-4 rounded-lg border border-border bg-muted/30 p-3">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Customer</span>
                <span className="text-foreground">
                  {confirmApprove.user.email}
                </span>
              </div>
              <div className="mt-1 flex justify-between text-sm">
                <span className="text-muted-foreground">Billing</span>
                <span className="text-foreground capitalize">
                  {confirmApprove.billing_period}
                </span>
              </div>
            </div>

            <div className="flex gap-3">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setConfirmApprove(null)}
                disabled={resolving !== null}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                onClick={() => doResolve(confirmApprove.id, "approve")}
                disabled={resolving !== null}
              >
                {resolving ? "Processing..." : "Confirm payment & approve"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function AccountsContent({
  onSelectAccount,
}: {
  onSelectAccount: (id: string) => void;
}) {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [error, setError] = useState<string | null>(null);

  const fetchAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/superadmin/accounts?filter=${filter}`);
      if (!res.ok) throw new Error("Failed to fetch accounts");
      const data = await res.json();
      setAccounts(data.accounts ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    void fetchAccounts();
  }, [fetchAccounts]);

  const filtered = accounts.filter((a) => {
    const q = search.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      (a.subdomain ?? "").toLowerCase().includes(q) ||
      (a.owner_email ?? "").toLowerCase().includes(q)
    );
  });

  const statusBadge = (status: string, color: string) => {
    const colorClasses: Record<string, string> = {
      green: "bg-green-500/10 text-green-400 border-green-500/20",
      blue: "bg-blue-500/10 text-blue-400 border-blue-500/20",
      amber: "bg-amber-500/10 text-amber-400 border-amber-500/20",
      red: "bg-red-500/10 text-red-400 border-red-500/20",
      gray: "bg-muted text-muted-foreground border-border",
    };
    return (
      <Badge variant="outline" className={colorClasses[color] || colorClasses.gray}>
        {status}
      </Badge>
    );
  };

  const handleSuspend = useCallback(async (accountId: string) => {
    if (!confirm("Suspend this account? Agents will not be able to log in."))
      return;
    try {
      const res = await fetch(
        `/api/superadmin/accounts/${accountId}/suspend`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: "Payment overdue" }),
        },
      );
      if (!res.ok) throw new Error("Failed to suspend");
      await fetchAccounts();
    } catch {
      setError("Failed to suspend account");
    }
  }, [fetchAccounts]);

  const handleRestore = useCallback(async (accountId: string) => {
    if (!confirm("Restore this account? This will grant full access."))
      return;
    try {
      const res = await fetch(
        `/api/superadmin/accounts/${accountId}/restore`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        },
      );
      if (!res.ok) throw new Error("Failed to restore");
      await fetchAccounts();
    } catch {
      setError("Failed to restore account");
    }
  }, [fetchAccounts]);

  if (loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading accounts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-foreground">All Accounts</h1>
        <p className="text-sm text-muted-foreground">
          {accounts.length} account{accounts.length !== 1 ? "s" : ""} on the
          platform
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Filter tabs */}
      <div className="flex gap-2">
        {["all", "action_needed", "expired", "trial", "active"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              filter === f
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            {f === "all"
              ? "All"
              : f === "action_needed"
                ? "Action Needed"
                : f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name, subdomain, or owner email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="border-border bg-background pl-10 text-foreground"
        />
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Account</TableHead>
              <TableHead>Plan</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Period Ends</TableHead>
              <TableHead>Usage</TableHead>
              <TableHead>Action Needed</TableHead>
              <TableHead>Actions</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center text-muted-foreground"
                >
                  {search ? "No matching accounts" : "No accounts found"}
                </TableCell>
              </TableRow>
            ) : (
              filtered.map((account) => (
                <TableRow key={account.id}>
                  <TableCell>
                    <button
                      onClick={() => onSelectAccount(account.id)}
                      className="text-left"
                    >
                      <div className="font-medium text-foreground hover:text-primary hover:underline">
                        {account.name}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {account.owner_email}
                      </div>
                    </button>
                  </TableCell>
                  <TableCell>
                    {account.plan ? (
                      <Badge
                        variant="outline"
                        className={
                          PLAN_BADGES[
                            account.plan as keyof typeof PLAN_BADGES
                          ]?.class || "bg-muted"
                        }
                      >
                        {PLAN_BADGES[
                          account.plan as keyof typeof PLAN_BADGES
                        ]?.label || account.plan}
                      </Badge>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>
                    {statusBadge(account.status, account.statusColor)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {account.period_ends_at
                      ? formatDistanceToNow(new Date(account.period_ends_at), {
                          addSuffix: true,
                        })
                      : account.trial_ends_at
                        ? formatDistanceToNow(new Date(account.trial_ends_at), {
                            addSuffix: true,
                          })
                        : "—"}
                  </TableCell>
                  <TableCell className="text-sm">
                    <div className="text-muted-foreground">
                      {account.member_count} members
                    </div>
                    <div className="text-muted-foreground">
                      {account.contact_count.toLocaleString()} contacts
                    </div>
                    {account.over_limits.length > 0 && (
                      <div className="text-xs text-red-400">
                        Over: {account.over_limits.join(", ")}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="text-sm">
                    {account.actionNeeded ? (
                      <span
                        className={
                          account.actionType === "suspend"
                            ? "text-red-400"
                            : account.actionType === "contact" ||
                                account.actionType === "payment"
                              ? "text-amber-400"
                              : "text-muted-foreground"
                        }
                      >
                        {account.actionNeeded}
                      </span>
                    ) : (
                      <span className="text-green-400">None</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      {account.status === "suspended" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-green-500/30 text-green-400 hover:bg-green-500/10"
                          onClick={() => handleRestore(account.id)}
                        >
                          Restore
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-500/30 text-red-400 hover:bg-red-500/10"
                          onClick={() => handleSuspend(account.id)}
                          disabled={
                            account.status === "trial" &&
                            account.statusColor === "blue"
                          }
                        >
                          Suspend
                        </Button>
                      )}
                      <button
                        onClick={() =>
                          window.open(
                            `https://${account.subdomain}.app.wazdeal.com/login`,
                            "_blank",
                          )
                        }
                        className="rounded p-1 text-muted-foreground hover:text-foreground hover:bg-muted"
                        title="Open account"
                        disabled={!account.subdomain}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

export default function SuperadminAccountsPage() {
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  return (
    <SuperadminShell>
      <div className="space-y-6">
        <UpgradeRequestsPanel />
        <AccountsContent
          onSelectAccount={setSelectedAccountId}
        />
      </div>
      <AccountDetailsModal
        accountId={selectedAccountId}
        onClose={() => setSelectedAccountId(null)}
      />
    </SuperadminShell>
  );
}

