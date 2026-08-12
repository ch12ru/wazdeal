import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * GET /auth/callback
 *
 * Supabase OAuth + password-reset redirect target. The `code` query
 * param is a short-lived PKCE code that Supabase issues when it sends
 * the user back to the app after email verification, OAuth sign-in, or
 * password-reset email link clicks.
 *
 * We exchange it for a session here (server-side, so the session
 * cookies land securely), then bounce to whatever `next` the caller
 * encoded into the redirect URL — `/reset-password` for password
 * resets, the invite URL for signups, etc. Falls back to `/` when
 * `next` is absent.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");
  const next = requestUrl.searchParams.get("next");

  // Validate `next` — only allow same-origin, relative paths to
  // prevent open-redirect attacks. Reject anything that starts with
  // "//" (protocol-relative), "http", or is not a path.
  const safeNext =
    next && next.startsWith("/") && !next.startsWith("//")
      ? next
      : "/";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${requestUrl.origin}${safeNext}`);
    }
  }

  // No code or exchange failed — send back to login with an error
  // flag so the login page can surface a message.
  const loginUrl = new URL("/login", requestUrl.origin);
  loginUrl.searchParams.set("error", "auth_callback_failed");
  return NextResponse.redirect(loginUrl);
}
