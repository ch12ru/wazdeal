"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function SuspendedPage() {
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-lg border-border bg-card">
        <CardHeader className="items-center text-center">
          <img src="/wazdeallogo.png" alt="WazDeal" className="mb-2 h-12 w-12 object-contain" />
          <CardTitle className="text-xl text-foreground">
            Account suspended
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            Your account has been suspended due to non-payment. Your data is
            safe and preserved.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="rounded-lg border border-amber-500/20 bg-amber-500/10 px-4 py-3 text-sm text-amber-400">
            <p>
              To restore access to your CRM, please contact our billing team.
              Once payment is received, your account will be reactivated
              immediately.
            </p>
          </div>

          <Button asChild className="w-full">
            <Link href="mailto:billing@wazdeal.com">
              <Mail className="mr-2 h-4 w-4" />
              Contact billing
            </Link>
          </Button>

          <Button variant="outline" asChild className="w-full">
            <Link href="/login">Back to login</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
