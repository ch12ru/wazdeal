// ============================================================
// POST /api/superadmin/accounts/{id}/restore
//
// Restores a suspended account. Handles downgrade edge cases:
// - If customer was on higher plan and wants lower plan
// - If they exceed the new plan's limits
// - Professional approach: restore but block new additions
//   until they reduce usage to comply with new plan
//
// Body: { new_plan?: string, billing_period?: 'monthly' | 'yearly' }
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { getPlanLimits } from '@/lib/billing/limits'

export async function POST(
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
  const body = await request.json().catch(() => ({})) as {
    new_plan?: string
    billing_period?: 'monthly' | 'yearly'
  }

  // Get current account
  const { data: account } = await supabaseAdmin()
    .from('accounts')
    .select('plan, suspended_at')
    .eq('id', id)
    .maybeSingle()

  if (!account) {
    return NextResponse.json({ error: 'Account not found' }, { status: 404 })
  }

  const now = new Date()
  const periodStart = now
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) // 30 days
  const gracePeriodEnd = new Date(periodEnd.getTime() + 7 * 24 * 60 * 60 * 1000) // 7 days grace

  const newPlan = body.new_plan ?? account.plan ?? 'starter'
  const limits = await getPlanLimits(newPlan)

  // Check if account exceeds new plan limits (downgrade edge case)
  const overLimits: { resource: string; current: number; limit: number }[] = []

  if (limits) {
    // Check agents
    if (limits.agents !== null) {
      const { count: agents } = await supabaseAdmin()
        .from('profiles')
        .select('*', { count: 'exact', head: true })
        .eq('account_id', id)
      if ((agents ?? 0) > limits.agents) {
        overLimits.push({
          resource: 'agents',
          current: agents ?? 0,
          limit: limits.agents,
        })
      }
    }

    // Check contacts
    if (limits.contacts !== null) {
      const { count: contacts } = await supabaseAdmin()
        .from('contacts')
        .select('*', { count: 'exact', head: true })
        .eq('account_id', id)
      if ((contacts ?? 0) > limits.contacts) {
        overLimits.push({
          resource: 'contacts',
          current: contacts ?? 0,
          limit: limits.contacts,
        })
      }
    }
  }

  // Restore the account
  const { error } = await supabaseAdmin()
    .from('accounts')
    .update({
      subscription_status: 'active',
      plan: newPlan,
      suspended_at: null,
      suspension_reason: null,
      period_starts_at: periodStart.toISOString(),
      period_ends_at: periodEnd.toISOString(),
      grace_period_ends_at: gracePeriodEnd.toISOString(),
      trial_ends_at: null,
      updated_at: now.toISOString(),
    })
    .eq('id', id)

  if (error) {
    return NextResponse.json({ error: 'Failed to restore' }, { status: 500 })
  }

  // If over limits, return warning so admin can inform customer
  if (overLimits.length > 0) {
    return NextResponse.json({
      ok: true,
      warning: 'restored_with_limits_exceeded',
      over_limits: overLimits,
      message: `Account restored but exceeds ${newPlan} plan limits. Customer must reduce usage.`,
    })
  }

  return NextResponse.json({ ok: true })
}
