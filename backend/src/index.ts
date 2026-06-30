import { Hono } from 'hono'
import { serve } from '@hono/node-server'
import { parseWebhookPayload, NS_WEBHOOK_EVENTS } from './ns-webhook.js'
import { verifyWebhookSignature } from './ns-webhook-verify.js'

const app = new Hono()

const NS_JWKS_URL = process.env.NS_JWKS_URL
const PORT = parseInt(process.env.PORT ?? '3000', 10)
const MINI_APP_URL = process.env.MINI_APP_URL ?? 'https://lowread.app'

// In-memory token store (swap for Postgres/Redis in production — see notifications.mdx warning)
type TokenRecord = { url: string; token: string }
const tokensByAddress = new Map<string, TokenRecord>()

function tokenPreview(token: string) {
  return '…' + token.slice(-8)
}

// -------------------------------------------------------------------------
// Webhook endpoint — receives NS lifecycle events
// -------------------------------------------------------------------------
app.post('/api/webhook', async (c) => {
  const rawBody = await c.req.text() // read once; reuse for both verify and parse

  if (!NS_JWKS_URL) {
    console.error('NS_JWKS_URL not set')
    return c.json({ success: false, error: 'server misconfigured' }, 500)
  }

  // 1. Verify Svix Ed25519 signature — reject forged requests before parsing
  try {
    await verifyWebhookSignature(
      rawBody,
      {
        svixId:        c.req.header('svix-id'),
        svixTimestamp: c.req.header('svix-timestamp'),
        svixSignature: c.req.header('svix-signature'),
      },
      { jwksUrl: NS_JWKS_URL },
    )
  } catch (err) {
    console.error('Signature verification failed:', err)
    return c.json({ success: false, error: 'invalid signature' }, 401)
  }

  // 2. Parse the trusted body
  let payload: ReturnType<typeof parseWebhookPayload>
  try {
    payload = parseWebhookPayload(rawBody)
  } catch (err) {
    console.error('Payload parse error:', err)
    return c.json({ success: false, error: 'invalid payload' }, 400)
  }

  const userAddress = payload.userAddress?.toLowerCase()

  // 3. Store / rotate / delete the token keyed by userAddress
  switch (payload.event) {
    case NS_WEBHOOK_EVENTS.MINIAPP_ADDED:
    case NS_WEBHOOK_EVENTS.NOTIFICATIONS_ENABLED: {
      if (!userAddress) {
        console.error('miniapp_added/notifications_enabled without userAddress')
        return c.json({ success: false, error: 'missing userAddress' }, 400)
      }
      tokensByAddress.set(userAddress, payload.notificationDetails)
      console.log(`[${payload.event}] stored token ${tokenPreview(payload.notificationDetails.token)} for ${userAddress}`)
      break
    }
    case NS_WEBHOOK_EVENTS.NOTIFICATIONS_DISABLED:
    case NS_WEBHOOK_EVENTS.MINIAPP_REMOVED: {
      if (userAddress) {
        tokensByAddress.delete(userAddress)
        console.log(`[${payload.event}] removed token for ${userAddress}`)
      }
      break
    }
  }

  return c.json({ success: true })
})

// -------------------------------------------------------------------------
// Helper: send a notification to a user by address
// -------------------------------------------------------------------------
async function sendNotification(
  userAddress: string,
  { title, body, notificationId }: { title: string; body: string; notificationId: string },
) {
  const record = tokensByAddress.get(userAddress.toLowerCase())
  if (!record) return { sent: false, reason: 'no token' }

  const res = await fetch(record.url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      notificationId,
      title,
      body,
      targetUrl: MINI_APP_URL,
      tokens: [record.token],
    }),
  })

  if (!res.ok) return { sent: false, reason: `NS returned ${res.status}` }

  const result = (await res.json()) as {
    successfulTokens: string[]
    invalidTokens: string[]
    rateLimitedTokens: string[]
  }

  // Clean up dead tokens
  if (result.invalidTokens.includes(record.token)) {
    tokensByAddress.delete(userAddress.toLowerCase())
    console.log(`[notify] token invalidated for ${userAddress}`)
  }

  return { sent: result.successfulTokens.includes(record.token) }
}

// -------------------------------------------------------------------------
// Internal endpoint to send "pool resolved" notifications
// Called by your resolver script after calling resolvePool() on-chain
// -------------------------------------------------------------------------
app.post('/internal/notify-resolution', async (c) => {
  const secret = c.req.header('x-internal-secret')
  if (secret !== process.env.INTERNAL_SECRET) {
    return c.json({ error: 'unauthorized' }, 401)
  }

  const { userAddresses, poolQuestion, winner } = await c.req.json<{
    userAddresses: string[]
    poolQuestion: string
    winner: string
  }>()

  const results = await Promise.allSettled(
    userAddresses.map((addr) =>
      sendNotification(addr, {
        title: 'Pool resolved!',
        body: `"${poolQuestion}" — winner: ${winner}. Claim your winnings now.`,
        notificationId: `resolve-${poolQuestion.slice(0, 20)}-${Date.now()}`,
      }),
    ),
  )

  const sent = results.filter((r) => r.status === 'fulfilled' && (r.value as { sent: boolean }).sent).length
  return c.json({ sent, total: userAddresses.length })
})

// -------------------------------------------------------------------------
// Health
// -------------------------------------------------------------------------
app.get('/health', (c) => c.json({ ok: true, tokens: tokensByAddress.size }))

serve({ fetch: app.fetch, port: PORT }, () => {
  console.log(`Backend running on http://localhost:${PORT}`)
})
