export interface SharedInboxEntry {
  token: string
  kind: 'folder' | 'file'
  name: string
  ownerLabel: string
  addedAt: number
  url: string
}

const SHARED_INBOX_KEY = 'pails_shared_inbox_v1'
export const SHARED_INBOX_EVENT = 'pails-shared-inbox-updated'

export function extractShareTokenFromInput(rawInput: string): {
  token: string
  folderId?: string
} | null {
  const trimmed = rawInput.trim()
  if (!trimmed) return null

  if (/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(trimmed)) {
    return { token: trimmed }
  }

  try {
    const normalized = trimmed.startsWith('unifieddrive://')
      ? trimmed.replace('unifieddrive://', 'https://unified.local/')
      : trimmed.startsWith('/')
        ? `https://unified.local${trimmed}`
        : trimmed
    const url = new URL(normalized)
    const match = url.pathname.match(/\/share\/([^/]+)/)
    if (match?.[1]) {
      return {
        token: decodeURIComponent(match[1]),
        folderId: url.searchParams.get('folder') || undefined,
      }
    }
  } catch {
    const match = trimmed.match(/\/share\/([^/?#]+)/)
    if (match?.[1]) {
      return { token: decodeURIComponent(match[1]) }
    }
  }
  return null
}

export function readSharedInbox(): SharedInboxEntry[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(SHARED_INBOX_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as SharedInboxEntry[]
    return Array.isArray(parsed) ? parsed.filter((e) => Boolean(e?.token && e?.name)) : []
  } catch {
    return []
  }
}

export function saveToSharedInbox(
  entry: Omit<SharedInboxEntry, 'addedAt' | 'url'> & { url?: string },
): SharedInboxEntry[] {
  if (typeof window === 'undefined') return []
  const origin = window.location.origin.startsWith('http')
    ? window.location.origin
    : 'https://unified-drive-storage.vercel.app'
  const canonicalUrl = entry.url || `${origin}/share/${entry.token}`
  const full: SharedInboxEntry = {
    ...entry,
    url: canonicalUrl,
    addedAt: Date.now(),
  }
  const existing = readSharedInbox().filter((item) => item.token !== entry.token)
  const next = [full, ...existing].slice(0, 30)
  try {
    window.localStorage.setItem(SHARED_INBOX_KEY, JSON.stringify(next))
    window.dispatchEvent(new Event(SHARED_INBOX_EVENT))
  } catch {
    // ignore storage quota errors
  }
  return next
}

export function removeFromSharedInbox(token: string): SharedInboxEntry[] {
  if (typeof window === 'undefined') return []
  const next = readSharedInbox().filter((item) => item.token !== token)
  try {
    window.localStorage.setItem(SHARED_INBOX_KEY, JSON.stringify(next))
    window.dispatchEvent(new Event(SHARED_INBOX_EVENT))
  } catch {
    // ignore
  }
  return next
}
