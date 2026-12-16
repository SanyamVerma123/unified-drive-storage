import crypto from 'crypto'
import { cookies } from 'next/headers'
import type { NextRequest, NextResponse } from 'next/server'

export const GOOGLE_ACCOUNTS_COOKIE = 'pails_google_accounts'
export const GOOGLE_OAUTH_STATE_COOKIE = 'pails_google_oauth_state'

export const GOOGLE_DRIVE_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.file',
]

const ACCOUNT_PALETTE = ['#d96b27', '#3b82f6', '#9333ea', '#0d9488', '#ec4899', '#eab308']

export interface StoredGoogleAccount {
  id: string
  email: string
  label: string
  accessToken: string
  refreshToken?: string
  expiresAt: number
  color: string
  isPrimary?: boolean
}

export interface GoogleQuotaSummary {
  usedGb: number
  totalGb: number
  usedBytes: number
  totalBytes: number
  plan: string
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())
}

export function getPublicAppOrigin(request: NextRequest): string {
  const explicitSite = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (explicitSite) return explicitSite.replace(/\/$/, '')

  const prodHost = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim()
  if (prodHost) {
    return prodHost.startsWith('http') ? prodHost.replace(/\/$/, '') : `https://${prodHost}`
  }

  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https'
  if (forwardedHost && !forwardedHost.includes('localhost')) {
    return `${forwardedProto}://${forwardedHost}`
  }

  return request.nextUrl.origin
}

export function getGoogleRedirectUri(request: NextRequest): string {
  const explicit = process.env.GOOGLE_OAUTH_REDIRECT_URI?.trim()
  if (explicit) return explicit
  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https'
  if (forwardedHost) {
    return `${forwardedProto}://${forwardedHost}/api/google/callback`
  }
  return `${request.nextUrl.origin}/api/google/callback`
}

function getEncryptionKey(): Buffer {
  const raw =
    process.env.TOKEN_ENCRYPTION_KEY?.trim() ||
    process.env.GOOGLE_CLIENT_SECRET?.trim() ||
    'pails-unified-drive-local-dev-key'
  return crypto.createHash('sha256').update(raw).digest()
}

export function encryptPayload(value: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv)
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`
}

export function decryptPayload(token: string): string | null {
  try {
    const [ivB64, tagB64, dataB64] = token.split('.')
    if (!ivB64 || !tagB64 || !dataB64) return null
    const iv = Buffer.from(ivB64, 'base64url')
    const tag = Buffer.from(tagB64, 'base64url')
    const data = Buffer.from(dataB64, 'base64url')
    const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), iv)
    decipher.setAuthTag(tag)
    const decrypted = Buffer.concat([decipher.update(data), decipher.final()])
    return decrypted.toString('utf8')
  } catch {
    return null
  }
}

export async function readStoredGoogleAccounts(): Promise<StoredGoogleAccount[]> {
  const store = await cookies()
  const raw = store.get(GOOGLE_ACCOUNTS_COOKIE)?.value
  if (!raw) return []
  const decoded = decryptPayload(raw)
  if (!decoded) return []
  try {
    const parsed = JSON.parse(decoded)
    return Array.isArray(parsed) ? (parsed as StoredGoogleAccount[]) : []
  } catch {
    return []
  }
}

export function writeStoredGoogleAccounts(
  response: NextResponse,
  accounts: StoredGoogleAccount[],
): void {
  const secure = process.env.NODE_ENV === 'production'
  if (accounts.length === 0) {
    response.cookies.delete(GOOGLE_ACCOUNTS_COOKIE)
    return
  }
  response.cookies.set(GOOGLE_ACCOUNTS_COOKIE, encryptPayload(JSON.stringify(accounts)), {
    httpOnly: true,
    sameSite: 'lax',
    secure,
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  })
}

export function pickAccountColor(index: number): string {
  return ACCOUNT_PALETTE[index % ACCOUNT_PALETTE.length]
}

export async function ensureFreshAccessToken(
  account: StoredGoogleAccount,
): Promise<{ account: StoredGoogleAccount; refreshed: boolean }> {
  if (Date.now() < account.expiresAt - 60_000) {
    return { account, refreshed: false }
  }
  if (!account.refreshToken || !isGoogleOAuthConfigured()) {
    return { account, refreshed: false }
  }

  const body = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    client_secret: process.env.GOOGLE_CLIENT_SECRET!,
    refresh_token: account.refreshToken,
    grant_type: 'refresh_token',
  })

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  })

  if (!res.ok) {
    return { account, refreshed: false }
  }

  const json = (await res.json()) as { access_token?: string; expires_in?: number }
  if (!json.access_token) {
    return { account, refreshed: false }
  }

  return {
    account: {
      ...account,
      accessToken: json.access_token,
      expiresAt: Date.now() + (json.expires_in ?? 3600) * 1000,
    },
    refreshed: true,
  }
}

export interface ShareGrantPayload {
  v: 1
  kind: 'folder' | 'file'
  itemId: string
  name: string
  ownerLabel: string
  rt?: string
  at?: string
  exp: number
}

export function createShareToken(
  payload: Omit<ShareGrantPayload, 'v' | 'exp'>,
  ttlDays = 30,
): string {
  const full: ShareGrantPayload = {
    v: 1,
    ...payload,
    exp: Date.now() + ttlDays * 24 * 60 * 60 * 1000,
  }
  return encryptPayload(JSON.stringify(full))
}

export function parseShareToken(token: string): ShareGrantPayload | null {
  const decoded = decryptPayload(token)
  if (!decoded) return null
  try {
    const parsed = JSON.parse(decoded) as ShareGrantPayload
    if (parsed.v !== 1 || !parsed.itemId || Date.now() > parsed.exp) return null
    return parsed
  } catch {
    return null
  }
}

export async function resolveShareAccessToken(grant: ShareGrantPayload): Promise<string | null> {
  if (grant.rt && isGoogleOAuthConfigured()) {
    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID!,
        client_secret: process.env.GOOGLE_CLIENT_SECRET!,
        refresh_token: grant.rt,
        grant_type: 'refresh_token',
      }),
      cache: 'no-store',
    })
    if (res.ok) {
      const json = (await res.json()) as { access_token?: string }
      if (json.access_token) return json.access_token
    }
  }
  return grant.at ?? null
}

export interface MobileAuthHandoffPayload {
  v: 1
  account: StoredGoogleAccount
  exp: number
}

export function createMobileAuthHandoffToken(account: StoredGoogleAccount): string {
  const payload: MobileAuthHandoffPayload = {
    v: 1,
    account,
    exp: Date.now() + 10 * 60 * 1000,
  }
  return encryptPayload(JSON.stringify(payload))
}

export function parseMobileAuthHandoffToken(token: string): StoredGoogleAccount | null {
  const decoded = decryptPayload(token)
  if (!decoded) return null
  try {
    const parsed = JSON.parse(decoded) as MobileAuthHandoffPayload
    if (parsed.v !== 1 || !parsed.account?.email || Date.now() > parsed.exp) return null
    return parsed.account
  } catch {
    return null
  }
}

export interface ExternalOpenGrant {
  v: 1
  fileId: string
  mimeType: string
  name: string
  rt?: string
  at?: string
  exp: number
}

export function createExternalOpenToken(
  payload: Omit<ExternalOpenGrant, 'v' | 'exp'>,
  ttlMinutes = 15,
): string {
  const full: ExternalOpenGrant = {
    v: 1,
    ...payload,
    exp: Date.now() + ttlMinutes * 60 * 1000,
  }
  return encryptPayload(JSON.stringify(full))
}

export function parseExternalOpenToken(token: string): ExternalOpenGrant | null {
  const decoded = decryptPayload(token)
  if (!decoded) return null
  try {
    const parsed = JSON.parse(decoded) as ExternalOpenGrant
    if (parsed.v !== 1 || !parsed.fileId || Date.now() > parsed.exp) return null
    return parsed
  } catch {
    return null
  }
}

export async function verifyItemInsideSharedTree(
  accessToken: string,
  rootFolderId: string,
  targetId: string,
): Promise<{ ok: boolean; item: GoogleRawDriveItem | null }> {
  if (targetId === rootFolderId) {
    const rootItem = await fetchSingleDriveItem(accessToken, rootFolderId)
    return { ok: true, item: rootItem }
  }
  const targetItem = await fetchSingleDriveItem(accessToken, targetId)
  let cursor: GoogleRawDriveItem | null = targetItem
  for (let depth = 0; depth < 10 && cursor; depth += 1) {
    const parentId = cursor.parents?.[0]
    if (!parentId) break
    if (parentId === rootFolderId) {
      return { ok: true, item: targetItem }
    }
    cursor = await fetchSingleDriveItem(accessToken, parentId)
  }
  return { ok: false, item: null }
}

export async function fetchScopedFolderChildren(
  accessToken: string,
  folderId: string,
): Promise<GoogleRawDriveItem[]> {
  const collected: GoogleRawDriveItem[] = []
  let pageToken: string | undefined

  for (let page = 0; page < 3; page += 1) {
    const url = new URL('https://www.googleapis.com/drive/v3/files')
    url.searchParams.set('pageSize', '100')
    url.searchParams.set(
      'fields',
      'nextPageToken,files(id,name,mimeType,size,modifiedTime,starred,shared,thumbnailLink,webViewLink,parents,owners(displayName))',
    )
    url.searchParams.set('q', `'${folderId.replace(/'/g, "\\'")}' in parents and trashed = false`)
    url.searchParams.set('orderBy', 'folder,modifiedTime desc')
    if (pageToken) url.searchParams.set('pageToken', pageToken)

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    })
    if (!res.ok) break
    const json = (await res.json()) as { files?: GoogleRawDriveItem[]; nextPageToken?: string }
    if (json.files) collected.push(...json.files)
    if (!json.nextPageToken) break
    pageToken = json.nextPageToken
  }

  return collected
}

export async function fetchSingleDriveItem(
  accessToken: string,
  fileId: string,
): Promise<GoogleRawDriveItem | null> {
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`)
  url.searchParams.set(
    'fields',
    'id,name,mimeType,size,modifiedTime,starred,shared,thumbnailLink,webViewLink,parents,owners(displayName)',
  )
  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })
  if (!res.ok) return null
  return (await res.json()) as GoogleRawDriveItem
}

export async function fetchDriveThumbnail(
  accessToken: string,
  fileId: string,
): Promise<{ body: ReadableStream<Uint8Array> | null; contentType: string } | null> {
  const meta = await fetchSingleDriveItem(accessToken, fileId)
  if (!meta?.thumbnailLink) return null
  const sizedUrl = meta.thumbnailLink.replace(/=s\d+$/, '=s640')

  const authTry = await fetch(sizedUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })
  if (authTry.ok && authTry.body) {
    return {
      body: authTry.body,
      contentType: authTry.headers.get('content-type') || 'image/jpeg',
    }
  }

  const publicTry = await fetch(sizedUrl, { cache: 'no-store' })
  if (publicTry.ok && publicTry.body) {
    return {
      body: publicTry.body,
      contentType: publicTry.headers.get('content-type') || 'image/jpeg',
    }
  }

  return null
}

export async function fetchGoogleDriveAbout(accessToken: string): Promise<{
  email: string
  displayName: string
  quota: GoogleQuotaSummary
}> {
  const res = await fetch(
    'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress),storageQuota(limit,usage,usageInDrive)',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: 'no-store',
    },
  )

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Google Drive about failed (${res.status}): ${errText}`)
  }

  const data = (await res.json()) as {
    user?: { displayName?: string; emailAddress?: string }
    storageQuota?: { limit?: string; usage?: string; usageInDrive?: string }
  }

  const totalBytes = Number(data.storageQuota?.limit ?? 15 * 1024 ** 3)
  const usedBytes = Number(data.storageQuota?.usage ?? 0)
  const totalGb = Number((totalBytes / 1024 ** 3).toFixed(1))
  const usedGb = Number((usedBytes / 1024 ** 3).toFixed(2))
  const plan =
    totalGb >= 2000
      ? 'Google Workspace · 2 TB'
      : totalGb >= 100
        ? `Google One · ${Math.round(totalGb)} GB`
        : `Google Drive · ${Math.round(totalGb)} GB`

  return {
    email: data.user?.emailAddress ?? '',
    displayName: data.user?.displayName ?? 'Google Drive',
    quota: {
      usedGb,
      totalGb,
      usedBytes,
      totalBytes,
      plan,
    },
  }
}

export interface GoogleRawDriveItem {
  id: string
  name: string
  mimeType: string
  size?: string
  modifiedTime?: string
  starred?: boolean
  shared?: boolean
  webViewLink?: string
  thumbnailLink?: string
  parents?: string[]
  owners?: { displayName?: string }[]
}

export async function fetchGoogleDriveFiles(accessToken: string): Promise<GoogleRawDriveItem[]> {
  const url = new URL('https://www.googleapis.com/drive/v3/files')
  url.searchParams.set('pageSize', '60')
  url.searchParams.set(
    'fields',
    'files(id,name,mimeType,size,modifiedTime,starred,shared,webViewLink,thumbnailLink,parents,owners(displayName))',
  )
  url.searchParams.set('q', 'trashed = false')
  url.searchParams.set('orderBy', 'modifiedTime desc')

  const res = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Google Drive files list failed (${res.status}): ${errText}`)
  }

  const json = (await res.json()) as { files?: GoogleRawDriveItem[] }
  return json.files ?? []
}

function formatDriveRelativeTime(isoDate?: string): string {
  if (!isoDate) return 'Recently'
  const diffMs = Date.now() - new Date(isoDate).getTime()
  const mins = Math.max(1, Math.round(diffMs / 60_000))
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  return `${days}d ago`
}

function formatDriveByteSize(bytesStr?: string): { sizeMb: number; sizeLabel: string } {
  const bytes = Number(bytesStr ?? 0)
  if (!bytes || Number.isNaN(bytes)) return { sizeMb: 0.2, sizeLabel: 'Cloud Doc' }
  const mb = bytes / (1024 * 1024)
  if (mb < 1) {
    return {
      sizeMb: Number(mb.toFixed(2)),
      sizeLabel: `${Math.max(1, Math.round(bytes / 1024))} KB`,
    }
  }
  if (mb >= 1024) {
    return { sizeMb: Number(mb.toFixed(1)), sizeLabel: `${(mb / 1024).toFixed(2)} GB` }
  }
  return { sizeMb: Number(mb.toFixed(1)), sizeLabel: `${mb.toFixed(1)} MB` }
}

function inferDriveKind(
  mimeType: string,
  name: string,
): 'PDF' | 'Photos' | 'Vectors' | 'Notes' | 'Video' {
  const lower = name.toLowerCase()
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) return 'PDF'
  if (mimeType.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(lower)) return 'Video'
  if (mimeType === 'image/svg+xml' || /\.(svg|ai|eps|fig)$/i.test(lower)) return 'Vectors'
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|heic)$/i.test(lower)) {
    return 'Photos'
  }
  return 'Notes'
}

export function mapGoogleItemsForAccount(
  items: GoogleRawDriveItem[],
  acc: StoredGoogleAccount,
  accIndex: number,
): { folders: Record<string, unknown>[]; files: Record<string, unknown>[] } {
  const accents = ['pink', 'purple', 'blue', 'peach', 'emerald'] as const
  const folderIdsInDrive = new Set(
    items
      .filter((item) => item.mimeType === 'application/vnd.google-apps.folder')
      .map((item) => item.id),
  )

  const folders: Record<string, unknown>[] = []
  const files: Record<string, unknown>[] = []

  items.forEach((item, itemIdx) => {
    const isFolder = item.mimeType === 'application/vnd.google-apps.folder'
    const rawParent = item.parents?.[0]
    const parentFolderId =
      rawParent && folderIdsInDrive.has(rawParent) ? `gf-${acc.id}-${rawParent}` : null

    if (isFolder) {
      folders.push({
        id: `gf-${acc.id}-${item.id}`,
        externalId: item.id,
        parentId: parentFolderId,
        name: item.name,
        accountId: acc.id,
        accent: accents[(accIndex + itemIdx) % accents.length],
        collaborators: ['ME'],
        starred: Boolean(item.starred),
        updatedAgo: formatDriveRelativeTime(item.modifiedTime),
        previewTypes: ['PDF', 'Photos', 'Notes'],
        isLiveGoogleItem: true,
        webViewLink: item.webViewLink,
      })
      return
    }

    const kind = inferDriveKind(item.mimeType, item.name)
    const { sizeMb, sizeLabel } = formatDriveByteSize(item.size)
    const ownerName = item.owners?.[0]?.displayName || acc.label
    const contentProxyUrl = `/api/google/content?accountId=${encodeURIComponent(acc.id)}&fileId=${encodeURIComponent(item.id)}&mimeType=${encodeURIComponent(item.mimeType)}&name=${encodeURIComponent(item.name)}`

    files.push({
      id: `gfil-${acc.id}-${item.id}`,
      externalId: item.id,
      folderId: parentFolderId ?? `root-${acc.id}`,
      accountId: acc.id,
      name: item.name,
      kind,
      mimeType: item.mimeType,
      sizeMb,
      sizeLabel,
      uploadedAgo: formatDriveRelativeTime(item.modifiedTime),
      uploadedOrder: item.modifiedTime ? new Date(item.modifiedTime).getTime() : Date.now(),
      openedCount: 1,
      owner: ownerName,
      ownerInitials: ownerName.slice(0, 2).toUpperCase(),
      ownerColor: acc.color,
      starred: Boolean(item.starred),
      shared: Boolean(item.shared),
      summary: `Synced live from ${acc.email} (${item.mimeType})`,
      previewUrl: contentProxyUrl,
      webViewLink: item.webViewLink,
      thumbnailUrl:
        item.thumbnailLink || kind === 'Photos' || kind === 'Video' || kind === 'PDF'
          ? `${contentProxyUrl}&thumb=1`
          : undefined,
      isLiveGoogleItem: true,
    })
  })

  return { folders, files }
}
