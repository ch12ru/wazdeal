// ============================================================
// POST /api/billing/request-upgrade
//
// Creates an upgrade request. The customer confirms they want
// to upgrade, and a request is queued for the superadmin to
// review and process payment manually.
//
// Body: { account_id, new_plan, billing_period }
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'

export async function POST(request: Request) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null) as
    | { account_id?: string; new_plan?: string; billing_period?: string }
    | null

  if (!body || !body.account_id || !body.new_plan) {
    return NextResponse.json(
      { error: 'account_id and new_plan are required' },
      { status: 400 },
    )
  }

  // Verify the user is a member of the account
  const { data: profile } = await supabaseAdmin()
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile || profile.account_id !== body.account_id) {
    return NextResponse.json({ error: 'Not authorized' }, { status: 403 })
  }

  // Get current plan
  const { data: account } = await supabaseAdmin()
    .from('accounts')
    .select('plan')
    .eq('id', body.account_id)
    .maybeSingle()

  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 })
  }

  if (account.plan === body.new_plan) {
    return NextResponse.json(
      { error: 'You are already on this plan' },
      { status: 400 },
    )
  }

  // Create the upgrade request
  const { error: insertError } = await supabaseAdmin()
    .from('upgrade_requests')
    .insert({
      account_id: body.account_id,
      user_id: user.id,
      current_plan: account.plan,
      requested_plan: body.new_plan,
      billing_period: body.billing_period ?? 'monthly',
      status: 'pending',
    })

  if (insertError) {
    console.error('[billing/request-upgrade] error:', insertError)
    return NextResponse.json(
      { error: 'Failed to create upgrade request' },
      { status: 500 },
    )
  }

  return NextResponse.json({ ok: true })
}
