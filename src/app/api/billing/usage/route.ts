// ============================================================
// GET /api/billing/usage
//
// Returns current usage vs plan limits for the authenticated
// account. Used by the subscription page to show usage meters.
// ============================================================
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'
import { getUsageWithLimits } from '@/lib/billing/limits'

export async function GET() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // Get the user's account
  const { data: profile } = await supabaseAdmin()
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile?.account_id) {
    return NextResponse.json({ error: 'No account found' }, { status: 404 })
  }

  const usage = await getUsageWithLimits(profile.account_id)
  if (!usage) {
    return NextResponse.json({ error: 'Failed to load usage' }, { status: 500 })
  }

  return NextResponse.json({ usage })
}
