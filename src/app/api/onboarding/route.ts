// ============================================================
// POST /api/onboarding/create-account
//
// Creates the caller's first account via the
// create_new_account_for_user RPC (see migration 031). Requires
// an authenticated session and that the caller has no account yet.
//
// Returns the account_id + subdomain on success so the client can
// redirect to the dashboard.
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

  // Defense-in-depth: the middleware should have already redirected
  // users without accounts to /onboarding and users WITH accounts
  // to /dashboard. Reject here too. Uses the admin client because
  // the caller's profile may have account_id = NULL, and the RLS
  // is_account_member(NULL) policy can return false for the user's
  // own profile when account_id is null.
  const { data: profile } = await supabaseAdmin()
    .from('profiles')
    .select('account_id')
    .eq('user_id', user.id)
    .maybeSingle()

  if (!profile || profile.account_id) {
    return NextResponse.json(
      { error: 'Account already exists' },
      { status: 400 }
    )
  }

  const body = await request.json().catch(() => null) as
    | { account_name?: unknown; subdomain?: unknown }
    | null

  if (!body) {
    return NextResponse.json(
      { error: 'Request body must be a JSON object' },
      { status: 400 }
    )
  }

  const accountName = typeof body.account_name === 'string' ? body.account_name.trim() : ''
  const subdomain = typeof body.subdomain === 'string' ? body.subdomain.trim() : ''

  if (!accountName || accountName.length > 80) {
    return NextResponse.json(
      { error: 'Account name must be 1-80 characters' },
      { status: 400 }
    )
  }

  // Call the secure RPC with the USER's client so auth.uid() inside
  // the function correctly identifies this user. The function's own
  // checks (auth.uid() matches p_user_id, no existing account) provide
  // the security guarantees.
  const { data, error } = await supabase
    .rpc('create_new_account_for_user', {
      p_user_id: user.id,
      p_account_name: accountName,
      p_subdomain: subdomain,
    })

  if (error) {
    // Map common DB errors to friendly messages
    const msg = error.message
    if (msg.includes('not available')) {
      return NextResponse.json({ error: msg }, { status: 409 })
    }
    if (msg.includes('already belong')) {
      return NextResponse.json(
        { error: 'You already have an account' },
        { status: 400 }
      )
    }
    if (msg.includes('must be')) {
      return NextResponse.json({ error: msg }, { status: 400 })
    }
   console.error('[onboarding] create_new_account_for_user failed:', error)
    return NextResponse.json(
      { error: 'Failed to create account' },
      { status: 500 }
    )
  }

  return NextResponse.json({ account: data?.[0] ?? null }, { status: 201 })
}
