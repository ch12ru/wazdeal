"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PartyPopper, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export function WelcomeBanner() {
  const { account } = useAuth();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!account?.created_at) return;
    const created = new Date(account.created_at)
    const now = new Date()
    const daysSinceSignup = Math.floor(
      (now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24),
    )
    // Show for 7 days after signup
    if (daysSinceSignup <= 7) {
      setShow(true)
    }
  }, [account?.created_at])

  if (!show) return null

  return (
    <div className="flex items-center gap-3 rounded-lg border border-blue-500/20 bg-blue-500/10 px-4 py-3">
      <PartyPopper className="h-5 w-5 shrink-0 text-blue-400" />
      <div className="flex-1 text-sm">
        <span className="text-blue-400">
              <strong>Welcome to WazDeal!</strong> Your 14-day free trial has
          started. Complete the setup steps below to get the most out of your
          account.
        </span>
      </div>
      <Button size="sm" variant="outline" className="border-blue-500/30" asChild>
        <Link href="/subscription">
          View plans <ArrowRight className="ml-1 h-3 w-3" />
        </Link>
      </Button>
    </div>
  );
}
