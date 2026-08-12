// ============================================================
// POST /api/superadmin/accounts/{id}/suspend
//
// Suspends an account. Agents cannot log in but data is preserved.
// Used when payment is overdue after grace period.
//
// Body: { reason?: string }
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'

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
  const body = await request.json().catch(() => ({})) as { reason?: string }

  const { error } = await supabaseAdmin()
    .from('accounts')
    .update({
      suspended_at: new Date().toISOString(),
      suspension_reason: body.reason ?? 'Payment overdue',
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) {
    return NextResponse.json({ error: 'Failed to suspend' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
