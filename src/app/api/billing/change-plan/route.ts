// ============================================================
// POST /api/billing/change-plan
//
// Handles ALL plan change scenarios:
// 1. Payment received after grace period → restore access
// 2. Downgrade (higher → lower) → block if over limits
// 3. Upgrade (lower → higher) → immediate feature access
// 4. Same plan renewal → extend period by 30 days
//
// Body: { account_id, new_plan, billing_period }
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { changePlan } from '@/lib/billing/plan-change'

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
    return NextResponse.json(
      { error: 'Not authorized to modify this account' },
      { status: 403 },
    )
  }

  const result = await changePlan(
    body.account_id,
    body.new_plan,
    (body.billing_period as 'monthly' | 'yearly') ?? 'monthly',
  )

  if (!result.ok) {
    return NextResponse.json(
      {
        error: result.error,
        requires_action: result.requires_action,
        violations: result.violations,
      },
      { status: 400 },
    )
  }

  return NextResponse.json({ ok: true, action: result.requires_action })
}
