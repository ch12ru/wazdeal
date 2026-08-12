"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Circle, MessageSquare, Users, Radio, Zap } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";

type ChecklistItem = {
  id: string;
  label: string;
  description: string;
  href: string;
  completed: boolean;
  icon: React.ReactNode;
};

export function SetupChecklist() {
  const { accountId } = useAuth();
  const [items, setItems] = useState<ChecklistItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchStatus = useCallback(async () => {
    if (!accountId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard/setup-status");
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setItems(data.items ?? []);
    } catch {
      // non-critical
    } finally {
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  if (loading) return null;

  const completedCount = items.filter((i) => i.completed).length;
  const totalCount = items.length;

  // Hide if everything is completed
  if (completedCount === totalCount) return null;

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-foreground">
          Getting started
        </h3>
        <span className="text-xs text-muted-foreground">
          {completedCount}/{totalCount} completed
        </span>
      </div>
      <div className="space-y-2">
        {items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted/50"
          >
            {item.completed ? (
              <Check className="h-4 w-4 shrink-0 text-green-400" />
            ) : (
              <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
            )}
            <div className="flex-1">
              <p
                className={`text-sm ${
                  item.completed
                    ? "text-muted-foreground line-through"
                    : "text-foreground"
                }`}
              >
                {item.label}
              </p>
              <p className="text-xs text-muted-foreground">
                {item.description}
              </p>
            </div>
            {item.icon}
          </Link>
        ))}
      </div>
    </div>
  );
}
