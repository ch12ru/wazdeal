import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseAdmin } from '@/lib/flows/admin-client'

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  let user = null
  try {
    const { data: { user: u } } = await supabase.auth.getUser()
    user = u
  } catch {
    user = null
  }

  // getUser() transparently refreshes an expired access token, which
  // ROTATES the refresh token and writes the new cookies onto
  // `supabaseResponse` via setAll() above. Any response we return in
  // place of `supabaseResponse` (every redirect / JSON branch below)
  // is a fresh object that does NOT carry those Set-Cookie headers, so
  // the rotated token never reaches the browser. The next request then
  // replays the old, now-consumed refresh token, the refresh fails, and
  // the session wedges — the user gets a broken reload after idling and
  // can only recover by manually clearing cookies (issue #288). Copy the
  // refreshed cookies onto whatever response we hand back to fix that.
  const withRefreshedCookies = <T extends NextResponse>(response: T): T => {
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie)
    })
    return response
  }

  const isAuthPage =
    request.nextUrl.pathname === '/login' ||
    request.nextUrl.pathname === '/signup' ||
    request.nextUrl.pathname === '/forgot-password'

  // --------------------------------------------------------------------------
  // Check superadmin status (used by both superadmin + regular routes)
  // --------------------------------------------------------------------------
  let isSuperadmin = false
  if (user) {
    try {
      const { data } = await supabase.rpc('is_superadmin', { p_user_id: user.id })
      isSuperadmin = !!data
    } catch {
      isSuperadmin = false
    }
  }

  // --------------------------------------------------------------------------
  // Superadmin route protection
  // --------------------------------------------------------------------------
  if (request.nextUrl.pathname.startsWith('/superadmin')) {
    const isLoginPage = request.nextUrl.pathname === '/superadmin/login'

    if (!user) {
      // Unauthenticated users can access the login page; everything else
      // redirects back to superadmin login.
      if (!isLoginPage) {
        const url = request.nextUrl.clone()
        url.pathname = '/superadmin/login'
        url.search = `callbackUrl=${encodeURIComponent(request.nextUrl.pathname)}`
        return withRefreshedCookies(NextResponse.redirect(url))
      }
    } else if (!isLoginPage) {
      // Authenticated users on non-login superadmin routes: verify
      // they actually have the superadmin flag. Non-superadmins get
      // bounced to the regular app.
      if (!isSuperadmin) {
        const url = request.nextUrl.clone()
        url.pathname = '/'
        url.search = ''
        return withRefreshedCookies(NextResponse.redirect(url))
      }
    } else if (user) {
      // Authenticated user on login page
      if (isSuperadmin) {
        // Superadmin on login page — skip ahead to dashboard
        const url = request.nextUrl.clone()
        url.pathname = '/superadmin'
        url.search = ''
        return withRefreshedCookies(NextResponse.redirect(url))
      }
      // Non-superadmin on login page — redirect to regular app
      const url = request.nextUrl.clone()
      url.pathname = '/'
      url.search = ''
      return withRefreshedCookies(NextResponse.redirect(url))
    }
  }

  // --------------------------------------------------------------------------
  // Authenticated users: enforce account + subscription status.
  // --------------------------------------------------------------------------
  if (user) {
    // Auth pages: bounce logged-in users to their proper destination.
    if (isAuthPage) {
      const url = request.nextUrl.clone()
      const inviteToken = request.nextUrl.searchParams.get('invite')
      if (
        inviteToken &&
        (request.nextUrl.pathname === '/login' ||
          request.nextUrl.pathname === '/signup')
      ) {
        url.pathname = `/join/${encodeURIComponent(inviteToken)}`
        url.search = ''
      } else {
        url.pathname = await resolveUserDestination(user.id, isSuperadmin)
        url.search = ''
      }
      return withRefreshedCookies(NextResponse.redirect(url))
    }

    // Superadmin bypass — they don't need an account and shouldn't be
    // redirected to onboarding or billing.
    if (isSuperadmin) {
      return supabaseResponse
    }

    // Skip account/subscription enforcement on these paths — they
    // exist precisely to handle the no-account / canceled scenarios.
    const skipAccountCheck =
      request.nextUrl.pathname === '/onboarding' ||
      request.nextUrl.pathname === '/billing' ||
      request.nextUrl.pathname === '/subscription' ||
      request.nextUrl.pathname === '/reset-password' ||
      request.nextUrl.pathname === '/auth/callback' ||
      request.nextUrl.pathname.startsWith('/join/') ||
      request.nextUrl.pathname.startsWith('/api/') ||
      request.nextUrl.pathname === '/robots.txt'

    // Users who already have an account should not see the onboarding form.
    if (request.nextUrl.pathname === '/onboarding') {
      const { data: onboardingProfile } = await supabaseAdmin()
        .from('profiles')
        .select('account_id')
        .eq('user_id', user.id)
        .maybeSingle()
      if (onboardingProfile?.account_id) {
        const url = request.nextUrl.clone()
        url.pathname = await resolveUserDestination(user.id, isSuperadmin)
        url.search = ''
        return withRefreshedCookies(NextResponse.redirect(url))
      }
    }

    if (!skipAccountCheck) {
      const { data: profile } = await supabaseAdmin()
        .from('profiles')
        .select('account_id, account_role')
        .eq('user_id', user.id)
        .maybeSingle()

      if (!profile || !profile.account_id) {
        // No account yet — route to onboarding.
        const url = request.nextUrl.clone()
        url.pathname = '/onboarding'
        url.search = ''
        return withRefreshedCookies(NextResponse.redirect(url))
      }

      // Has an account — check subscription status.
      const { data: account } = await supabaseAdmin()
        .from('accounts')
        .select('subscription_status, trial_ends_at, period_ends_at, grace_period_ends_at, plan, suspended_at, suspension_reason')
        .eq('id', profile.account_id)
        .maybeSingle()

      // Check if account is suspended
      const isSuspended = !!account?.suspended_at

      if (isSuspended) {
        // Redirect to suspension page (unless already there)
        const url = request.nextUrl.clone()
        url.pathname = '/suspended'
        url.search = ''
        return withRefreshedCookies(NextResponse.redirect(url))
      }

      const isCanceled = account?.subscription_status === 'canceled'
      const isTrialExpired =
        account?.subscription_status === 'trial' &&
        !!account?.trial_ends_at &&
        new Date(account.trial_ends_at) < new Date()
      const isPeriodEnded =
        account?.subscription_status === 'active' &&
        !!account?.period_ends_at &&
        new Date(account.period_ends_at) < new Date()

      // Check if within grace period (7 days after trial/period ends)
      const isInGracePeriod =
        (isTrialExpired || isPeriodEnded) &&
        !!account?.grace_period_ends_at &&
        new Date(account.grace_period_ends_at) > new Date()

      // If canceled or expired (and not in grace period), redirect to billing
      if (isCanceled || (isTrialExpired && !isInGracePeriod) || (isPeriodEnded && !isInGracePeriod)) {
        // Only redirect if they're not already going somewhere safe.
        const url = request.nextUrl.clone()
        url.pathname = '/billing'
        url.search = ''
        return withRefreshedCookies(NextResponse.redirect(url))
      }
      // If in grace period, allow access but the UI will show a warning banner
    }
  }

  // --------------------------------------------------------------------------
  // Unauthenticated users: protect relevant paths.
  // Note: '/' (landing page) is public — accessible to everyone.
  // --------------------------------------------------------------------------
  const protectedPaths = [
    '/dashboard', '/inbox', '/contacts', '/pipelines',
    '/broadcasts', '/automations', '/settings',
    '/onboarding', '/billing', '/subscription',
  ]
  if (!user && protectedPaths.some(path => request.nextUrl.pathname.startsWith(path))) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = ''
    return withRefreshedCookies(NextResponse.redirect(url))
  }

  // API routes that need auth (not webhooks)
  if (!user && request.nextUrl.pathname.startsWith('/api/whatsapp/') &&
      !request.nextUrl.pathname.includes('/webhook')) {
    return withRefreshedCookies(
      NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    )
  }

  return supabaseResponse
}

/**
 * Resolve where an authenticated user should land after a redirect
 * from an auth page. Returns '/onboarding' if the user has no account,
 * '/billing' if their subscription is canceled/expired, or '/dashboard'
 * otherwise. Superadmins always go to '/superadmin'.
 */
async function resolveUserDestination(userId: string, isSuperadmin: boolean): Promise<string> {
  if (isSuperadmin) {
    return '/superadmin'
  }

  try {
    const { data: profile } = await supabaseAdmin()
      .from('profiles')
      .select('account_id, account_role')
      .eq('user_id', userId)
      .maybeSingle()

    if (!profile || !profile.account_id) {
      return '/onboarding'
    }

    const { data: account } = await supabaseAdmin()
      .from('accounts')
      .select('subscription_status, trial_ends_at, plan')
      .eq('id', profile.account_id)
      .maybeSingle()

    const isCanceled = account?.subscription_status === 'canceled'
    const isTrialExpired =
      account?.subscription_status === 'trial' &&
      !!account?.trial_ends_at &&
      new Date(account.trial_ends_at) < new Date()

    if (isCanceled || isTrialExpired) {
      return '/billing'
    }
  } catch {
    // On any DB error, let them through to /dashboard — they're
    // authenticated, and the dashboard will surface a proper error.
  }

  return '/dashboard'
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
