// ============================================================
// GET /api/superadmin/upgrade-requests
//
// Returns all upgrade requests with account and user details.
// Query params: ?status=pending (default) | approved | rejected | all
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'

export async function GET(request: Request) {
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

  const url = new URL(request.url)
  const status = url.searchParams.get('status') ?? 'pending'

  let query = supabaseAdmin()
    .from('upgrade_requests')
    .select(
      `id, current_plan, requested_plan, billing_period, status, created_at, resolved_at, notes, account_id, user_id`,
    )
    .order('created_at', { ascending: false })

  if (status !== 'all') {
    query = query.eq('status', status)
  }

  const { data, error } = await query

  if (error) {
    console.error('[superadmin/upgrade-requests] error:', error)
    return NextResponse.json({ error: 'Failed to fetch' }, { status: 500 })
  }

  // Fetch account and user details separately
  const accountIds = [...new Set((data ?? []).map((r) => r.account_id))]
  const userIds = [...new Set((data ?? []).map((r) => r.user_id))]

  const { data: accounts } = await supabaseAdmin()
    .from('accounts')
    .select('id, name, subdomain, plan')
    .in('id', accountIds)

  const { data: users } = await supabaseAdmin()
    .from('profiles')
    .select('user_id, full_name, email')
    .in('user_id', userIds)

  const accountMap = new Map((accounts ?? []).map((a) => [a.id, a]))
  const userMap = new Map((users ?? []).map((u) => [u.user_id, u]))

  const result = (data ?? []).map((r) => ({
    ...r,
    account: accountMap.get(r.account_id) ?? null,
    user: userMap.get(r.user_id) ?? null,
  }))

  return NextResponse.json({ requests: result })
}
