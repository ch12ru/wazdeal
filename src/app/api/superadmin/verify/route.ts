// ============================================================
// GET /api/superadmin/verify
//
// Checks whether the current session user is a superadmin.
// Returns 200 if yes, 403 if not. Used by the superadmin login
// flow to gate access.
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

  const { data: profile, error } = await supabaseAdmin()
    .from('profiles')
    .select('is_superadmin')
    .eq('user_id', user.id)
    .maybeSingle()

  if (error || !profile?.is_superadmin) {
    return NextResponse.json(
      { error: 'Not authorized as superadmin' },
      { status: 403 }
    )
  }

  return NextResponse.json({ ok: true })
}
