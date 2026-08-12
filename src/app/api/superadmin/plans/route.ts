// ============================================================
// GET /api/superadmin/plans
//
// Returns all pricing plans with account counts per plan.
// Only accessible by superadmins.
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

  // Fetch all plans
  const { data: plans, error: plansError } = await supabaseAdmin()
    .from('plans')
    .select('*')
    .order('id')

  if (plansError) {
    console.error('[superadmin/plans] error:', plansError)
    return NextResponse.json({ error: 'Failed to fetch plans' }, { status: 500 })
  }

  // Count accounts per plan
  const { data: accountsByPlan, error: apError } = await supabaseAdmin()
    .from('accounts')
    .select('plan')
    .not('plan', 'is', null)

  const planCounts: Record<string, number> = {}
  if (accountsByPlan) {
    for (const row of accountsByPlan) {
      planCounts[row.plan] = (planCounts[row.plan] || 0) + 1
    }
  }

  const result = (plans ?? []).map((plan) => ({
    ...plan,
    account_count: planCounts[plan.id] || 0,
  }))

  return NextResponse.json({ plans: result })
}
