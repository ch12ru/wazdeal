// GET /api/onboarding/check-subdomain?subdomain=xxx
// POST /api/onboarding/check-subdomain { subdomain: "xxx" }
//
// Checks if a subdomain is available. Used by the onboarding form's
// live-availability field. Returns { available: boolean, suggestion?: string }
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'

export async function POST(request: Request) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await request.json().catch(() => null) as
    | { subdomain?: unknown }
    | null

  if (!body || typeof body.subdomain !== 'string') {
    return NextResponse.json(
      { error: 'subdomain is required' },
      { status: 400 }
    )
  }

  return await checkAndRespond(body.subdomain)
}

export async function GET(request: Request) {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const url = new URL(request.url)
  const subdomain = url.searchParams.get('subdomain')

  if (!subdomain) {
    return NextResponse.json(
      { error: 'subdomain query parameter is required' },
      { status: 400 }
    )
  }

  return await checkAndRespond(subdomain)
}

async function checkAndRespond(rawSubdomain: string) {
  const subdomain = rawSubdomain.toLowerCase().trim()

  // Validate format first
  if (subdomain.length < 3 || subdomain.length > 30) {
    return NextResponse.json({
      available: false,
      error: 'Subdomain must be 3-30 characters',
    })
  }

  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(subdomain)) {
    return NextResponse.json({
      available: false,
      error: 'Subdomain must start/end with a letter or number, and contain only lowercase letters, numbers, and hyphens',
    })
  }

  // Reserved subdomains
  const reserved = ['app', 'api', 'admin', 'www', 'mail', 'billing', 'signup', 'login', 'onboarding', 'docs']
  if (reserved.includes(subdomain)) {
    return NextResponse.json({
      available: false,
      error: 'This subdomain is reserved',
      suggestion: `${subdomain}-hq`,
    })
  }

  // Check the database
  const { data, error } = await supabaseAdmin()
    .from('accounts')
    .select('subdomain')
    .eq('subdomain', subdomain)
    .maybeSingle()

  if (error) {
    console.error('[check-subdomain] error:', error)
    return NextResponse.json({
      available: false,
      error: 'Could not check availability',
    })
  }

  if (data) {
    return NextResponse.json({
      available: false,
      error: 'Not available',
      suggestion: `${subdomain}-${Math.floor(10 + Math.random() * 90)}`,
    })
  }

  return NextResponse.json({ available: true })
}
