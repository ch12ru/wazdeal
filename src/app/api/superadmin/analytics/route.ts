// ============================================================
// GET /api/superadmin/analytics
//
// Returns platform-wide analytics: total accounts, members,
// subscription status distribution, plan distribution, recent
// signups, and trial expirations.
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'

export async function GET() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Verify superadmin status
  const { data: isSa, error: saError } = await supabase.rpc('is_superadmin', { p_user_id: user.id })
  if (saError || !isSa) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  }

  // Total accounts
  const { count: totalAccounts } = await supabaseAdmin()
    .from('accounts')
    .select('*', { count: 'exact', head: true })

  // Total members (profiles with account_id)
  const { count: totalMembers } = await supabaseAdmin()
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .not('account_id', 'is', null)

  // Accounts by status
  const { data: statusData } = await supabaseAdmin()
    .from('accounts')
    .select('subscription_status')

  const statusCounts: Record<string, number> = {}
  if (statusData) {
    for (const row of statusData) {
      statusCounts[row.subscription_status] = (statusCounts[row.subscription_status] || 0) + 1
    }
  }

  // Accounts by plan
  const { data: planData } = await supabaseAdmin()
    .from('accounts')
    .select('plan')

  const planCounts: Record<string, number> = {}
  if (planData) {
    for (const row of planData) {
      planCounts[row.plan] = (planCounts[row.plan] || 0) + 1
    }
  }

  // Trials expiring in the next 7 days
  const now = new Date()
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000)
  const { data: expiringTrials } = await supabaseAdmin()
    .from('accounts')
    .select('id, name, subdomain, trial_ends_at')
    .eq('subscription_status', 'trial')
    .not('trial_ends_at', 'is', null)
    .lte('trial_ends_at', nextWeek.toISOString())
    .gte('trial_ends_at', now.toISOString())
    .order('trial_ends_at', { ascending: true })

  // Expired trials (trial ended but not yet upgraded)
  const { data: expiredTrials } = await supabaseAdmin()
    .from('accounts')
    .select('id, name, subdomain, trial_ends_at')
    .eq('subscription_status', 'trial')
    .not('trial_ends_at', 'is', null)
    .lt('trial_ends_at', now.toISOString())
    .order('trial_ends_at', { ascending: false })
    .limit(20)

  // Recent signups (last 7 days)
  const lastWeek = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)
  const { data: recentSignups } = await supabaseAdmin()
    .from('accounts')
    .select('id, name, subdomain, created_at, plan, subscription_status')
    .gte('created_at', lastWeek.toISOString())
    .order('created_at', { ascending: false })
    .limit(10)

  return NextResponse.json({
    totals: {
      accounts: totalAccounts ?? 0,
      members: totalMembers ?? 0,
    },
    byStatus: statusCounts,
    byPlan: planCounts,
    expiringTrials: expiringTrials ?? [],
    expiredTrials: expiredTrials ?? [],
    recentSignups: recentSignups ?? [],
  })
}
