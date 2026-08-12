// ============================================================
// GET /api/superadmin/accounts/{id}
//
// Returns complete account details including usage, billing dates,
// and owner info. Used by the account details modal.
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { getUsageWithLimits } from '@/lib/billing/limits'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Verify superadmin status
  const { data: isSa, error: saError } = await supabase.rpc('is_superadmin', {
    p_user_id: user.id,
  })
  if (saError || !isSa) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  }

  const { id } = await params

  const { data: account, error } = await supabaseAdmin()
    .from('accounts')
    .select(
      `
      id,
      name,
      subdomain,
      subscription_status,
      plan,
      trial_ends_at,
      period_starts_at,
      period_ends_at,
      owner_user_id,
      created_at,
      owner:profiles!inner(email)
    `,
    )
    .eq('id', id)
    .maybeSingle()

  if (error || !account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 })
  }

  // Fetch member count
  const { count: memberCount } = await supabaseAdmin()
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('account_id', id)

  // Fetch usage
  const usage = await getUsageWithLimits(id)

  return NextResponse.json({
    account: {
      id: account.id,
      name: account.name,
      subdomain: account.subdomain,
      plan: account.plan,
      subscription_status: account.subscription_status,
      trial_ends_at: account.trial_ends_at,
      period_starts_at: account.period_starts_at,
      period_ends_at: account.period_ends_at,
      owner_email: account.owner?.email ?? null,
      member_count: memberCount ?? 0,
      created_at: account.created_at,
      usage,
    },
  })
}
