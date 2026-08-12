"use client";

import { Lock } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface UpgradePromptProps {
  feature: string;
  requiredPlan: "professional" | "business";
  description?: string;
}

export function UpgradePrompt({
  feature,
  requiredPlan,
  description,
}: UpgradePromptProps) {
  return (
    <div className="flex h-96 items-center justify-center p-4">
      <Card className="w-full max-w-md border-border bg-card">
        <CardHeader className="items-center text-center">
          <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
            <Lock className="h-6 w-6 text-primary" />
          </div>
          <CardTitle className="text-xl text-foreground">
            Upgrade to {requiredPlan}
          </CardTitle>
          <CardDescription className="text-muted-foreground">
            {description ??
              `${feature} is available on the ${requiredPlan} plan and above.`}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <Button asChild className="w-full">
            <Link href="/subscription">Upgrade plan</Link>
          </Button>
          <Button variant="outline" asChild className="w-full">
            <Link href="/subscription">View plans</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
