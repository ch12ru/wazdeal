// ============================================================
// GET /api/billing/plans
//
// Returns all pricing plans for the billing/upgrade page.
// Requires an authenticated session.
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

  const { data: plans, error } = await supabaseAdmin()
    .from('plans')
    .select('*')
    .order('price_monthly', { ascending: true })

  if (error) {
    console.error('[billing/plans] error:', error)
    return NextResponse.json({ error: 'Failed to fetch plans' }, { status: 500 })
  }

  return NextResponse.json({ plans: plans ?? [] })
}
