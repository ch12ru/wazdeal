"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CalendarClock,
  AlertCircle,
  CheckCircle,
} from "lucide-react";
import Link from "next/link";

function daysBetween(date: string | null): number | null {
  if (!date) return null;
  const ms = new Date(date).getTime() - Date.now();
  if (ms <= 0) return 0;
  return Math.ceil(ms / (1000 * 60 * 60 * 24));
}

function isTrialExpired(trialEndsAt: string | null): boolean {
  if (!trialEndsAt) return false;
  return new Date(trialEndsAt) < new Date();
}

export default function BillingPage() {
  const { account, profileLoading } = useAuth();
  const router = useRouter();

  if (profileLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="mt-2 text-sm text-muted-foreground">
            Loading billing...
          </p>
        </div>
      </div>
    );
  }

  function getStatusBadge(status: string): React.ReactNode {
    switch (status) {
      case "trial":
        return (
          <Badge variant="outline" className="border-yellow-500/30 text-yellow-500">
            Trial
          </Badge>
        );
      case "active":
        return (
          <Badge variant="outline" className="border-green-500/30 text-green-500">
            Active
          </Badge>
        );
      case "canceled":
        return (
          <Badge variant="outline" className="border-red-500/30 text-red-500">
            Canceled
          </Badge>
        );
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  }

  if (!account) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="text-center">
          <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
          <p className="mt-2 text-muted-foreground">
            Account information not found.
          </p>
        </div>
      </div>
    );
  }

  const days = daysBetween(account.trial_ends_at ?? null);
  const showTrialExpired =
    account.subscription_status === "trial" &&
    isTrialExpired(account.trial_ends_at);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-lg border-border bg-card">
        <CardHeader className="items-center text-center">
          <img src="/wazdeallogo.png" alt="WazDeal" className="mb-2 h-12 w-12 object-contain" />
          <CardTitle className="text-xl text-foreground">
            Account billing
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {showTrialExpired
              ? "Your trial has expired. Upgrade to keep using WazDeal."
              : account.subscription_status === "canceled"
                ? "Your subscription has been canceled. Upgrade to restore access."
                : "Manage your subscription and billing information."}
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Plan</span>
            <span className="font-medium text-foreground capitalize">
              {account.plan}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-sm text-muted-foreground">Status</span>
            {getStatusBadge(account.subscription_status)}
          </div>

          {days !== null && account.subscription_status === "trial" && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                {showTrialExpired ? "Trial expired" : "Trial days remaining"}
              </span>
              <span
                className={`font-medium ${
                  showTrialExpired
                    ? "text-red-500"
                    : days <= 3
                      ? "text-yellow-500"
                      : "text-green-500"
                }`}
              >
                {showTrialExpired ? "Expired" : `${days} day${days !== 1 ? "s" : ""}`}
              </span>
            </div>
          )}

          <div className="mt-4 rounded-lg border border-muted bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
            {showTrialExpired || account.subscription_status === "canceled" ? (
              <p>
                {showTrialExpired
                  ? "Your 14-day trial has expired. Upgrade now to restore access to your CRM."
                  : "Your subscription has been canceled. Upgrade to restore access."}{" "}
                Visit the{" "}
                <Link
                  href="/subscription"
                  className="underline font-medium text-foreground"
                >
                  subscription page
                </Link>{" "}
                to pick a plan.
              </p>
            ) : (
              <p>
                You are on the <strong>{account.plan}</strong> plan. Visit the{" "}
                <Link
                  href="/subscription"
                  className="underline font-medium text-foreground"
                >
                  subscription page
                </Link>{" "}
                to change your plan.
              </p>
            )}
          </div>

          {(showTrialExpired || account.subscription_status === "canceled") && (
            <div className="flex items-start gap-3 rounded-lg border border-green-500/20 bg-green-500/10 px-4 py-3 text-sm text-green-400">
              <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Once your subscription is reactivated, refresh this page or
                click below to return to your dashboard.
              </span>
            </div>
          )}

          <Button
            onClick={() => router.push("/subscription")}
            className="mt-2 h-10 w-full"
          >
            {showTrialExpired || account.subscription_status === "canceled"
              ? "Upgrade now"
              : "Manage subscription"}
          </Button>

          <Button
            variant="outline"
            onClick={() => router.push("/dashboard")}
            className="h-10 w-full"
          >
            Go to dashboard
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
