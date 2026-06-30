// Drop-in webhook parser — mirrors the shape from startale-docs/miniapps/notifications.mdx

export const NS_WEBHOOK_EVENTS = {
  MINIAPP_ADDED:          'miniapp_added',
  NOTIFICATIONS_ENABLED:  'notifications_enabled',
  NOTIFICATIONS_DISABLED: 'notifications_disabled',
  MINIAPP_REMOVED:        'miniapp_removed',
} as const

type EventWithToken = {
  event: 'miniapp_added' | 'notifications_enabled'
  senderId: string
  userAddress?: string
  notificationDetails: { url: string; token: string }
}

type EventWithoutToken = {
  event: 'notifications_disabled' | 'miniapp_removed'
  senderId: string
  userAddress?: string
}

export type NsWebhookPayload = EventWithToken | EventWithoutToken

export function parseWebhookPayload(rawBody: string): NsWebhookPayload {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawBody)
  } catch {
    throw new Error('invalid JSON')
  }

  if (typeof parsed !== 'object' || parsed === null) throw new Error('body is not an object')

  const body = parsed as Record<string, unknown>

  if (typeof body.senderId !== 'string') throw new Error('missing senderId')
  if (body.userAddress !== undefined && typeof body.userAddress !== 'string') {
    throw new Error('userAddress must be a string when present')
  }

  const event = body.event
  if (
    event === NS_WEBHOOK_EVENTS.MINIAPP_ADDED ||
    event === NS_WEBHOOK_EVENTS.NOTIFICATIONS_ENABLED
  ) {
    const nd = body.notificationDetails
    if (typeof nd !== 'object' || nd === null) throw new Error('missing notificationDetails')
    const details = nd as Record<string, unknown>
    if (typeof details.url !== 'string') throw new Error('notificationDetails.url must be string')
    if (typeof details.token !== 'string') throw new Error('notificationDetails.token must be string')

    return {
      event,
      senderId: body.senderId as string,
      userAddress: body.userAddress as string | undefined,
      notificationDetails: { url: details.url, token: details.token },
    }
  }

  if (
    event === NS_WEBHOOK_EVENTS.NOTIFICATIONS_DISABLED ||
    event === NS_WEBHOOK_EVENTS.MINIAPP_REMOVED
  ) {
    return {
      event,
      senderId: body.senderId as string,
      userAddress: body.userAddress as string | undefined,
    }
  }

  throw new Error(`unknown event: ${String(event)}`)
}
