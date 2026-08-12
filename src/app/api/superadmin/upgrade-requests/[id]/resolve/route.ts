// ============================================================
// POST /api/superadmin/upgrade-requests/{id}/resolve
//
// Approve or reject an upgrade request. On approve, the account
// plan is updated to the requested plan.
//
// Body: { action: 'approve' | 'reject', notes?: string }
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { changePlan } from '@/lib/billing/plan-change'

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
  const body = await request.json().catch(() => null) as
    | { action?: string; notes?: string }
    | null

  if (!body || !body.action || !['approve', 'reject'].includes(body.action)) {
    return NextResponse.json(
      { error: "action must be 'approve' or 'reject'" },
      { status: 400 },
    )
  }

  // Get the request
  const { data: req } = await supabaseAdmin()
    .from('upgrade_requests')
    .select('id, account_id, requested_plan, status')
    .eq('id', id)
    .maybeSingle()

  if (!req) {
    return NextResponse.json({ error: 'Request not found' }, { status: 404 })
  }

  if (req.status !== 'pending') {
    return NextResponse.json(
      { error: `Request is already ${req.status}` },
      { status: 400 },
    )
  }

  if (body.action === 'approve') {
    // Use the plan change handler to properly handle all scenarios
    const result = await changePlan(
      req.account_id,
      req.requested_plan,
      'monthly',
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
  }

  // Mark the request as resolved
  const { error: updateError } = await supabaseAdmin()
    .from('upgrade_requests')
    .update({
      status: body.action === 'approve' ? 'approved' : 'rejected',
      resolved_at: new Date().toISOString(),
      resolved_by: user.id,
      notes: body.notes ?? null,
    })
    .eq('id', id)

  if (updateError) {
    console.error('[superadmin/resolve] error:', updateError)
    return NextResponse.json({ error: 'Failed to update' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
