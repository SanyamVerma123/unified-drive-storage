/**
 * Edge-compatible AES-256-GCM decryptor & Google Drive token helpers.
 * Byte-for-byte compatible with encryptPayload() in google-drive.ts so
 * media streaming routes can execute on Vercel Edge POPs nearest the user.
 */

export const GOOGLE_ACCOUNTS_COOKIE_EDGE = 'pails_google_accounts'

export interface EdgeStoredGoogleAccount {
  id: string
  email: string
  label: string
  accessToken: string
  refreshToken?: string
  expiresAt: number
  color: string
  isPrimary?: boolean
}

export interface EdgeShareGrantPayload {
  v: 1
  kind: 'folder' | 'file'
  itemId: string
  name: string
  ownerLabel: string
  rt?: string
  at?: string
  exp: number
}

export interface EdgeExternalOpenGrant {
  v: 1
  fileId: string
  mimeType: string
  name: string
  rt?: string
  at?: string
  exp: number
}

function base64UrlToBytes(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((input.length + 3) % 4)
  const binary = atob(padded)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i)
  }
  return out
}

async function getEdgeAesKey(): Promise<CryptoKey> {
  const raw =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    'pails-unified-drive-local-dev-key'
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['decrypt'])
}

export async function decryptPayloadEdge(token: string): Promise<string | null> {
  try {
    const [ivB64, tagB64, dataB64] = token.split('.')
    if (!ivB64 || !tagB64 || !dataB64) return null
    const iv = base64UrlToBytes(ivB64)
    const tag = base64UrlToBytes(tagB64)
    const data = base64UrlToBytes(dataB64)

    const combined = new Uint8Array(data.length + tag.length)
    combined.set(data, 0)
    combined.set(tag, data.length)

    const key = await getEdgeAesKey()
    const ivCopy = new Uint8Array(iv)
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivCopy }, key, combined)
    return new TextDecoder().decode(decrypted)
  } catch {
    return null
  }
}

export async function refreshGoogleAccessTokenEdge(refreshToken: string): Promise<{
  accessToken: string
  expiresAt: number
} | null> {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim()
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
  if (!refreshToken || !clientId || !clientSecret) return null

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  })
  if (!res.ok) return null
  const json = (await res.json()) as { access_token?: string; expires_in?: number }
  if (!json.access_token) return null
  return {
    accessToken: json.access_token,
    expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
  }
}

export async function resolveEdgeAccountAccessToken(
  acc: EdgeStoredGoogleAccount,
): Promise<string | null> {
  if (Date.now() < acc.expiresAt - 60_000) return acc.accessToken
  if (!acc.refreshToken) return acc.accessToken
  const refreshed = await refreshGoogleAccessTokenEdge(acc.refreshToken)
  return refreshed?.accessToken ?? acc.accessToken
}

export async function fetchDriveThumbnailEdge(
  accessToken: string,
  fileId: string,
): Promise<{ body: ReadableStream<Uint8Array> | null; contentType: string } | null> {
  const metaUrl = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=thumbnailLink`
  const metaRes = await fetch(metaUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!metaRes.ok) return null
  const meta = (await metaRes.json()) as { thumbnailLink?: string }
  if (!meta.thumbnailLink) return null
  const sizedUrl = meta.thumbnailLink.replace(/=s\d+$/, '=s640')

  const authTry = await fetch(sizedUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (authTry.ok && authTry.body) {
    return {
      body: authTry.body,
      contentType: authTry.headers.get('content-type') || 'image/jpeg',
    }
  }
  const publicTry = await fetch(sizedUrl)
  if (publicTry.ok && publicTry.body) {
    return {
      body: publicTry.body,
      contentType: publicTry.headers.get('content-type') || 'image/jpeg',
    }
  }
  return null
}

export async function verifyItemInsideSharedTreeEdge(
  accessToken: string,
  rootFolderId: string,
  targetId: string,
): Promise<boolean> {
  if (targetId === rootFolderId) return true
  let cursorId: string | undefined = targetId
  for (let depth = 0; depth < 10 && cursorId; depth += 1) {
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(cursorId)}?fields=id,parents`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    )
    if (!res.ok) return false
    const item = (await res.json()) as { parents?: string[] }
    const parentId = item.parents?.[0]
    if (!parentId) return false
    if (parentId === rootFolderId) return true
    cursorId = parentId
  }
  return false
}
