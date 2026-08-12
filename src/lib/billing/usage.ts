// ============================================================
// Usage counters for SaaS metering.
//
// Each call atomically increments a counter on the account_usage
// row for the current period (month). Uses a SECURITY DEFINER
// RPC so server-side paths (webhook, automation engine, AI) can
// increment without an auth.uid() session.
//
// All increments are fire-and-forget — a usage counter lagging
// behind by a few seconds or failing entirely is acceptable; it
// must never block the operation that triggered it (inbound message,
// AI draft, automation run).
// ============================================================
import { supabaseAdmin } from '@/lib/flows/admin-client'

export type UsageColumn =
  | 'messages_sent'
  | 'messages_received'
  | 'automation_runs'
  | 'ai_drafts'
  | 'broadcast_sends'

/**
 * Atomically increment a usage counter for the given account.
 * Failures are logged and swallowed — the caller should not
 * branch on the return value; this is best-effort metering.
 */
export function incrementUsage(
  accountId: string,
  column: UsageColumn,
  amount = 1
): void {
  void supabaseAdmin()
    .rpc('increment_account_usage', {
      p_account_id: accountId,
      p_column: column,
      p_amount: amount,
    })
    .then(({ error }) => {
      if (error) {
        console.warn(
          `[usage] increment ${column} for account ${accountId} failed:`,
          error.message
        )
      }
    })
}
