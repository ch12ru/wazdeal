"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Shield, LogOut, Users, BarChart3, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function SuperadminShell({ children }: { children: React.ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [isSa, setIsSa] = useState(false);
  const pathname = usePathname();

  const isLoginPage = pathname === "/superadmin/login";

  useEffect(() => {
    if (isLoginPage) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const supabase = createClient();

    void supabase.auth.getUser().then(({ data: { user } }) => {
      if (!mounted) return;
      if (!user) {
        window.location.href = "/superadmin/login";
        return;
      }
      setUserEmail(user.email ?? null);

      void supabase.rpc("is_superadmin", { p_user_id: user.id }).then(
        ({ data, error }) => {
          if (!mounted) return;
          if (error || !data) {
            window.location.href = "/";
          } else {
            setIsSa(true);
            setLoading(false);
          }
        }
      );
    });

    return () => {
      mounted = false;
    };
  }, [isLoginPage]);

  const handleSignOut = useCallback(async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.href = "/superadmin/login";
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  // Login page — render children directly, no sidebar
  if (isLoginPage) {
    return <>{children}</>;
  }

  if (!isSa) {
    return <>{children}</>;
  }

  const navItems = [
    { href: "/superadmin", label: "Accounts", icon: Users },
    { href: "/superadmin/analytics", label: "Analytics", icon: BarChart3 },
    { href: "/superadmin/plans", label: "Plans", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="w-64 border-r border-border bg-card p-4">
        <div className="mb-6 flex items-center gap-3 px-2 py-3">
          <img src="/wazdeallogo.png" alt="WazDeal" className="h-7 w-7 object-contain" />
          <span className="font-semibold text-foreground">Superadmin</span>
        </div>
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                  active
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-border mt-6 pt-4">
          <button
            onClick={handleSignOut}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
          {userEmail && (
            <p className="mt-2 truncate px-3 text-xs text-muted-foreground">
              {userEmail}
            </p>
          )}
        </div>
      </aside>
      <main className="flex-1 overflow-y-auto p-6">{children}</main>
    </div>
  );
}
