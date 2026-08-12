import type { Metadata } from 'next'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export const metadata: Metadata = {
  title: 'Onboarding — WazDeal',
  robots: { index: false, follow: false, nocache: true },
}

// Server layout guard: ensures only authenticated users with NO
// account reach the onboarding page. The middleware handles the
// primary redirect, but this is defense-in-depth — a user could
// navigate to /onboarding while already having an account.
export default async function OnboardingLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    // Unauthenticated — send to login.
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (profile?.account_id) {
    // Already has an account — send to dashboard.
    redirect('/dashboard')
  }

  return <>{children}</>
}
