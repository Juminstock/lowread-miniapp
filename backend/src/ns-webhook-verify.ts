// Ed25519 / Svix signature verification — mirrors the reference implementation from
// startale-docs/miniapps/notifications.mdx
import * as crypto from 'node:crypto'
import { importJWK } from 'jose'

type Headers = {
  svixId?: string
  svixTimestamp?: string
  svixSignature?: string
}

export async function verifyWebhookSignature(
  rawBody: string,
  headers: Headers,
  { jwksUrl }: { jwksUrl: string },
): Promise<void> {
  const { svixId, svixTimestamp, svixSignature } = headers
  if (!svixId || !svixTimestamp || !svixSignature) {
    throw new Error('missing svix headers')
  }

  // Fetch all Ed25519 keys from JWKS
  const res = await fetch(jwksUrl)
  if (!res.ok) throw new Error(`JWKS fetch failed: ${res.status}`)
  const jwks = (await res.json()) as { keys: object[] }
  const keys: crypto.KeyObject[] = await Promise.all(
    jwks.keys.map(async (jwk) => {
      const cryptoKey = await importJWK(jwk as Parameters<typeof importJWK>[0], 'EdDSA')
      return crypto.KeyObject.from(cryptoKey as crypto.CryptoKey)
    }),
  )

  if (keys.length === 0) throw new Error('no keys in JWKS')

  // Reconstruct signed string: svix-id.svix-timestamp.rawBody
  const toSign = Buffer.from(`${svixId}.${svixTimestamp}.${rawBody}`)

  // Parse all v1a,<base64-std> entries from the header (key rotation may send multiple)
  const signatures = svixSignature
    .split(' ')
    .filter((s) => s.startsWith('v1a,'))
    .map((s) => Buffer.from(s.slice(4), 'base64'))

  if (signatures.length === 0) throw new Error('no v1a signatures in header')

  // Accept if any signature verifies against any key
  const accepted = signatures.some((sig) =>
    keys.some((key) => {
      try {
        return crypto.verify(null, toSign, key, sig)
      } catch {
        return false
      }
    }),
  )

  if (!accepted) throw new Error('no signature matched any JWKS key')
}
