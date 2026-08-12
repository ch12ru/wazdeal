// ============================================================
// GET /api/superadmin/accounts
//
// Returns ALL accounts with complete details for manual billing
// management. Includes action items, usage vs limits, billing
// status, and what needs to be done.
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { getPlanLimits } from '@/lib/billing/limits'

export async function GET(request: Request) {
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

  const url = new URL(request.url)
  const filter = url.searchParams.get('filter') ?? 'all'

  // Fetch all accounts with owner info
  const { data: accounts, error: accountsError } = await supabaseAdmin()
    .from('accounts')
    .select(`
      id,
      name,
      subdomain,
      subscription_status,
      plan,
      trial_ends_at,
      period_starts_at,
      period_ends_at,
      grace_period_ends_at,
      suspended_at,
      suspension_reason,
      owner_user_id,
      created_at,
      updated_at,
      owner:profiles!inner(email)
    `)
    .order('created_at', { ascending: false })

  if (accountsError) {
    console.error('[superadmin/accounts] error:', accountsError)
    return NextResponse.json({ error: 'Failed to fetch accounts' }, { status: 500 })
  }

  // Fetch member counts for each account
  const accountIds = (accounts ?? []).map((a) => a.id)
  const { data: memberCounts } = await supabaseAdmin()
    .from('profiles')
    .select('account_id')
    .in('account_id', accountIds)
    .not('account_id', 'is', null)

  // Build member count map
  const memberCountMap = new Map<string, number>()
  if (memberCounts) {
    for (const row of memberCounts) {
      memberCountMap.set(row.account_id, (memberCountMap.get(row.account_id) ?? 0) + 1)
    }
  }

  // Fetch contact counts for each account
  const { data: contactCounts } = await supabaseAdmin()
    .from('contacts')
    .select('account_id')
    .in('account_id', accountIds)
    .not('account_id', 'is', null)

  const contactCountMap = new Map<string, number>()
  if (contactCounts) {
    for (const row of contactCounts) {
      contactCountMap.set(row.account_id, (contactCountMap.get(row.account_id) ?? 0) + 1)
    }
  }

  // Build detailed account list with action items
  const now = new Date()
  const result = await Promise.all(
    (accounts ?? []).map(async (account) => {
      const memberCount = memberCountMap.get(account.id) ?? 0
      const contactCount = contactCountMap.get(account.id) ?? 0
      const limits = await getPlanLimits(account.plan ?? 'starter')

      // Determine status and action needed
      let status = account.subscription_status ?? 'unknown'
      let actionNeeded: string | null = null
      let actionType: 'none' | 'contact' | 'upgrade' | 'payment' | 'suspend' = 'none'
      let statusColor = 'gray'

      // Check if suspended first
      if (account.suspended_at) {
        status = 'suspended'
        actionNeeded = 'Suspended - restore to grant access'
        actionType = 'none'
        statusColor = 'red'
      } else if (account.subscription_status === 'trial') {
        if (account.trial_ends_at && new Date(account.trial_ends_at) < now) {
          // Trial expired - check grace period
          if (account.grace_period_ends_at && new Date(account.grace_period_ends_at) > now) {
            status = 'grace_period'
            actionNeeded = 'Grace period - contact to upgrade'
            actionType = 'contact'
            statusColor = 'red'
          } else {
            status = 'expired'
            actionNeeded = 'Trial expired - suspend or contact'
            actionType = 'suspend'
            statusColor = 'red'
          }
        } else {
          // Trial active
          const daysLeft = account.trial_ends_at
            ? Math.ceil((new Date(account.trial_ends_at).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
            : 0
          if (daysLeft <= 3) {
            actionNeeded = `Trial ends in ${daysLeft}d - contact to convert`
            actionType = 'contact'
            statusColor = 'amber'
          } else {
            status = 'trial_active'
            statusColor = 'blue'
          }
        }
      } else if (account.subscription_status === 'active') {
        if (account.period_ends_at && new Date(account.period_ends_at) < now) {
          // Period ended - check grace period
          if (account.grace_period_ends_at && new Date(account.grace_period_ends_at) > now) {
            status = 'grace_period'
            actionNeeded = 'Payment overdue - contact customer'
            actionType = 'payment'
            statusColor = 'red'
          } else {
            status = 'payment_due'
            actionNeeded = 'Payment overdue - suspend or contact'
            actionType = 'suspend'
            statusColor = 'red'
          }
        } else {
          status = 'active'
          statusColor = 'green'
          // Check if period ending soon
          if (account.period_ends_at) {
            const daysLeft = Math.ceil((new Date(account.period_ends_at).getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
            if (daysLeft <= 7) {
              actionNeeded = `Period ends in ${daysLeft}d - remind payment`
              actionType = 'payment'
              statusColor = 'amber'
            }
          }
        }
      } else if (account.subscription_status === 'canceled') {
        status = 'canceled'
        actionNeeded = 'Canceled - no action needed'
        actionType = 'none'
        statusColor = 'gray'
      }

      // Check usage vs limits
      const overLimits: string[] = []
      if (limits) {
        if (limits.agents !== null && memberCount > limits.agents) {
          overLimits.push(`agents (${memberCount}/${limits.agents})`)
        }
        if (limits.contacts !== null && contactCount > limits.contacts) {
          overLimits.push(`contacts (${contactCount}/${limits.contacts})`)
        }
      }

      return {
        id: account.id,
        name: account.name,
        subdomain: account.subdomain,
        owner_email: account.owner?.email ?? null,
        plan: account.plan,
        status,
        statusColor,
        subscription_status: account.subscription_status,
        actionNeeded,
        actionType,
        trial_ends_at: account.trial_ends_at,
        period_starts_at: account.period_starts_at,
        period_ends_at: account.period_ends_at,
        grace_period_ends_at: account.grace_period_ends_at,
        member_count: memberCount,
        contact_count: contactCount,
        limits: limits ? {
          agents: limits.agents,
          contacts: limits.contacts,
          broadcasts_per_month: limits.broadcasts_per_month,
        } : null,
        over_limits: overLimits,
        created_at: account.created_at,
      }
    }),
  )

  // Apply filter
  let filtered = result
  if (filter === 'action_needed') {
    filtered = result.filter((a) => a.actionType !== 'none')
  } else if (filter === 'expired') {
    filtered = result.filter((a) => a.status === 'expired' || a.status === 'grace_period')
  } else if (filter === 'trial') {
    filtered = result.filter((a) => a.subscription_status === 'trial')
  } else if (filter === 'active') {
    filtered = result.filter((a) => a.status === 'active')
  }

  return NextResponse.json({ accounts: filtered })
}
