import type { DriveFile } from './drive-data'

export interface DirectAccountToken {
  accessToken: string
  expiresAt: number
}

export interface UploadedGoogleFileResult {
  id: string
  name: string
  mimeType: string
  size?: string
  modifiedTime?: string
  webViewLink?: string
}

const MAX_CACHED_BLOBS = 36
const mediaBlobUrlCache = new Map<string, string>()
const mediaInFlight = new Map<string, Promise<string | null>>()

export function getValidDirectToken(
  directTokens: Record<string, DirectAccountToken> | undefined,
  accountId: string,
): string | null {
  const entry = directTokens?.[accountId]
  if (!entry?.accessToken) return null
  if (Date.now() >= entry.expiresAt - 60_000) return null
  return entry.accessToken
}

function setCachedBlobUrl(key: string, url: string) {
  if (mediaBlobUrlCache.has(key)) {
    mediaBlobUrlCache.delete(key)
  }
  mediaBlobUrlCache.set(key, url)
  while (mediaBlobUrlCache.size > MAX_CACHED_BLOBS) {
    const oldestKey = mediaBlobUrlCache.keys().next().value
    if (!oldestKey) break
    const oldestUrl = mediaBlobUrlCache.get(oldestKey)
    mediaBlobUrlCache.delete(oldestKey)
    if (oldestUrl?.startsWith('blob:')) {
      URL.revokeObjectURL(oldestUrl)
    }
  }
}

export function getCachedMediaUrl(cacheKey: string): string | null {
  return mediaBlobUrlCache.get(cacheKey) ?? null
}

/**
 * Fetches a file directly from Google Drive's closest CDN edge (skipping Vercel proxy hops)
 * for authenticated account files, or falls back cleanly to the Edge proxy URL for shared items.
 */
export async function fetchFastMediaBlobUrl(
  file: DriveFile,
  directTokens?: Record<string, DirectAccountToken>,
): Promise<string | null> {
  const cacheKey = `${file.accountId}:${file.externalId || file.id}:${file.mimeType || ''}`
  const existing = mediaBlobUrlCache.get(cacheKey)
  if (existing) {
    // Refresh LRU order
    mediaBlobUrlCache.delete(cacheKey)
    mediaBlobUrlCache.set(cacheKey, existing)
    return existing
  }

  const inflight = mediaInFlight.get(cacheKey)
  if (inflight) return inflight

  const task = (async (): Promise<string | null> => {
    try {
      const token = getValidDirectToken(directTokens, file.accountId)
      const isGoogleWorkspaceDoc = Boolean(
        file.mimeType?.startsWith('application/vnd.google-apps.'),
      )

      if (token && file.externalId && !isGoogleWorkspaceDoc) {
        const res = await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(file.externalId)}?alt=media`,
          {
            headers: { Authorization: `Bearer ${token}` },
          },
        )
        if (res.ok) {
          const blob = await res.blob()
          const typedBlob =
            file.mimeType && !blob.type ? new Blob([blob], { type: file.mimeType }) : blob
          const url = URL.createObjectURL(typedBlob)
          setCachedBlobUrl(cacheKey, url)
          return url
        }
      }

      if (file.previewUrl) {
        if (file.previewUrl.startsWith('blob:') || file.previewUrl.startsWith('data:')) {
          return file.previewUrl
        }
        const res = await fetch(file.previewUrl)
        if (res.ok) {
          const blob = await res.blob()
          const url = URL.createObjectURL(blob)
          setCachedBlobUrl(cacheKey, url)
          return url
        }
      }
      return null
    } catch {
      return null
    } finally {
      mediaInFlight.delete(cacheKey)
    }
  })()

  mediaInFlight.set(cacheKey, task)
  return task
}

export function prefetchAdjacentMedia(
  siblings: DriveFile[],
  currentIndex: number,
  directTokens?: Record<string, DirectAccountToken>,
) {
  const neighborIndexes = [currentIndex + 1, currentIndex - 1]
  for (const idx of neighborIndexes) {
    if (idx < 0 || idx >= siblings.length) continue
    const neighbor = siblings[idx]
    if (!neighbor) continue
    // Only eagerly prefetch photos/vectors (videos use fast Edge byte-range streaming)
    const lower = neighbor.name.toLowerCase()
    const isImage =
      neighbor.kind === 'Photos' ||
      neighbor.kind === 'Vectors' ||
      Boolean(neighbor.mimeType?.startsWith('image/')) ||
      /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(lower)
    if (!isImage || neighbor.sizeMb > 18) continue
    void fetchFastMediaBlobUrl(neighbor, directTokens)
  }
}

/**
 * Streams a file directly from browser/phone to Google Drive's closest edge POP:
 * - <= 5 MB: single-request `uploadType=multipart` using zero-copy Blob assembly (no session round-trip!)
 * - > 5 MB: direct browser-initiated `uploadType=resumable` + direct `PUT`
 */
export async function uploadDirectToGoogleDrive({
  file,
  accessToken,
  parentExternalId,
  onProgress,
  onXhr,
}: {
  file: File
  accessToken: string
  parentExternalId?: string
  onProgress: (pct: number) => void
  onXhr?: (xhr: XMLHttpRequest) => void
}): Promise<UploadedGoogleFileResult> {
  const mimeType = file.type || 'application/octet-stream'
  const metadata: Record<string, unknown> = {
    name: file.name,
  }
  if (parentExternalId) {
    metadata.parents = [parentExternalId]
  }

  // Fast 1-round-trip direct multipart upload for <= 5 MB files
  if (file.size <= 5 * 1024 * 1024) {
    const boundary = `pails_direct_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    const metaPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`
    const mediaHeader = `--${boundary}\r\nContent-Type: ${mimeType}\r\n\r\n`
    const closing = `\r\n--${boundary}--`
    const bodyBlob = new Blob([metaPart, mediaHeader, file, closing])

    return new Promise<UploadedGoogleFileResult>((resolve, reject) => {
      const xhr = new XMLHttpRequest()
      onXhr?.(xhr)
      xhr.open(
        'POST',
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
      )
      xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`)
      xhr.setRequestHeader('Content-Type', `multipart/related; boundary=${boundary}`)
      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable) {
          onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)))
        }
      }
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            resolve(JSON.parse(xhr.responseText) as UploadedGoogleFileResult)
          } catch {
            reject(new Error('Invalid Google Drive response'))
          }
        } else {
          reject(new Error(`Direct multipart HTTP ${xhr.status}`))
        }
      }
      xhr.onabort = () => reject(new DOMException('Upload aborted', 'AbortError'))
      xhr.onerror = () => reject(new Error('Direct multipart network error'))
      xhr.send(bodyBlob)
    })
  }

  // Direct resumable session initiation straight from browser -> Google Edge
  const sessionRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        ...(file.size > 0 ? { 'X-Upload-Content-Length': String(file.size) } : {}),
      },
      body: JSON.stringify(metadata),
    },
  )

  if (!sessionRes.ok) {
    throw new Error(`Direct resumable session HTTP ${sessionRes.status}`)
  }

  const uploadUrl = sessionRes.headers.get('location')
  if (!uploadUrl) {
    throw new Error('Missing Google resumable Location header')
  }

  return new Promise<UploadedGoogleFileResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    onXhr?.(xhr)
    xhr.open('PUT', uploadUrl)
    xhr.setRequestHeader('Content-Type', mimeType)
    xhr.upload.onprogress = (ev) => {
      if (ev.lengthComputable) {
        onProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)))
      }
    }
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as UploadedGoogleFileResult)
        } catch {
          reject(new Error('Invalid Google Drive resumable completion response'))
        }
      } else {
        reject(new Error(`Direct resumable PUT HTTP ${xhr.status}`))
      }
    }
    xhr.onabort = () => reject(new DOMException('Upload aborted', 'AbortError'))
    xhr.onerror = () => reject(new Error('Direct resumable network error'))
    xhr.send(file)
  })
}

export async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<void>,
) {
  let nextIdx = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIdx < items.length) {
      const current = nextIdx
      nextIdx += 1
      await worker(items[current], current)
    }
  })
  await Promise.all(runners)
}
