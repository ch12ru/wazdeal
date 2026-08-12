import crypto from 'node:crypto'

/**
 * Verify the HMAC-SHA256 signature Meta attaches to webhook POSTs.
 *
 * Meta signs the raw request body with the App Secret of the Meta App
 * that owns the webhook subscription, sending the result in the
 * `x-hub-signature-256: sha256=<hex>` header.
 *
 * Reference:
 *   https://developers.facebook.com/docs/graph-api/webhooks/getting-started#verify-payloads
 *
 * Backwards-compatibility strategy:
 *   `META_APP_SECRET` (global env var) is still the primary secret for
 *   the unified deployment model. When a per-account `app_secret` is
 *   stored (encrypted in whatsapp_config.app_secret), it is tried first;
 *   on mismatch the global secret is used as a fallback so existing
 *   deployments keep working during migration.
 *
 * Contract:
 *   - `secrets` array order matters: the first secret that verifies
 *     wins (accounts with per-account secrets take priority over the
 *     global fallback).
 *   - All comparison uses timingSafeEqual to prevent timing attacks.
 *   - Returns false for ANY error — never throws.
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secrets: string[] = [],
): boolean {
  if (!signatureHeader) return false
  if (!signatureHeader.startsWith('sha256=')) return false

  const provided = Buffer.from(signatureHeader)

  // Build the list of candidate secrets: per-account first, then
  // the global env var as a fallback for backwards compatibility.
  const globalSecret = process.env.META_APP_SECRET
  const candidateSecrets = [...secrets]
  if (globalSecret) candidateSecrets.push(globalSecret)

  for (const secret of candidateSecrets) {
    if (!secret) continue

    const expected =
      'sha256=' +
      crypto.createHmac('sha256', secret).update(rawBody).digest('hex')
    const expectedBuf = Buffer.from(expected)

    // Bail if lengths differ — timingSafeEqual throws otherwise.
    if (provided.length !== expectedBuf.length) continue

    if (crypto.timingSafeEqual(provided, expectedBuf)) {
      return true
    }
  }

  return false
}

/**
 * Convenience: verify a webhook signature using only the per-account
 * secret (no global fallback). Used by callers that have already
 * resolved a specific account's app_secret and want to ensure it
 * matches — e.g. diagnostic endpoints or strict mode.
 */
export function verifyMetaWebhookSignatureStrict(
  rawBody: string,
  signatureHeader: string | null,
  accountSecret: string,
): boolean {
  return verifyMetaWebhookSignature(rawBody, signatureHeader, [accountSecret])
}
