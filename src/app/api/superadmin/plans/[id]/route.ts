// ============================================================
// PATCH /api/superadmin/plans/{id}
//
// Updates editable plan settings. Currently supports:
//   { trial_days: number | null }  — set null to disable trial
//
// Only superadmins can call this. The plan row is patched in place;
// changes only affect NEW accounts created on that plan (existing
// accounts keep their already-set trial_ends_at).
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'

export async function PATCH(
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

  // Verify the plan exists
  const { data: existing, error: fetchError } = await supabaseAdmin()
    .from('plans')
    .select('id')
    .eq('id', id)
    .maybeSingle()

  if (fetchError) {
    console.error('[superadmin/plans] fetch error:', fetchError)
    return NextResponse.json({ error: 'Failed to fetch plan' }, { status: 500 })
  }

  if (!existing) {
    return NextResponse.json({ error: 'Plan not found' }, { status: 404 })
  }

  const body = await request.json().catch(() => null) as
    | { trial_days?: number | null }
    | null

  if (!body) {
    return NextResponse.json(
      { error: 'Request body must be a JSON object' },
      { status: 400 },
    )
  }

  // Build the update object — only patch fields that are present.
  const updates: Record<string, unknown> = {}
  if ('trial_days' in body) {
    if (body.trial_days === null) {
      updates.trial_days = null
    } else if (typeof body.trial_days === 'number' && body.trial_days >= 0) {
      updates.trial_days = body.trial_days
    } else {
      return NextResponse.json(
        { error: 'trial_days must be a non-negative integer or null' },
        { status: 400 },
      )
    }
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ plan: existing }, { status: 200 })
  }

  const { data: plan, error: updateError } = await supabaseAdmin()
    .from('plans')
    .update(updates)
    .eq('id', id)
    .select()
    .maybeSingle()

  if (updateError) {
    console.error('[superadmin/plans] update error:', updateError)
    return NextResponse.json({ error: 'Failed to update plan' }, { status: 500 })
  }

  return NextResponse.json({ plan })
}
