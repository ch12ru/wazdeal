import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Superadmin — WazDeal",
  robots: { index: false, follow: false, nocache: true },
};

// This layout just renders children directly. Auth-gated pages
// (the dashboard) wrap themselves in <SuperadminShell> in their
// own page.tsx. The login page gets no shell at all, so it renders
// immediately without a client-side auth check.
export default function SuperadminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
