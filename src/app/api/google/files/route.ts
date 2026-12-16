import { NextRequest, NextResponse } from 'next/server'
import {
  ensureFreshAccessToken,
  fetchGoogleDriveFiles,
  isGoogleOAuthConfigured,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
  type GoogleRawDriveItem,
} from '@/lib/google-drive'

function formatRelativeTime(isoDate?: string): string {
  if (!isoDate) return 'Recently'
  const diffMs = Date.now() - new Date(isoDate).getTime()
  const mins = Math.max(1, Math.round(diffMs / 60_000))
  if (mins < 60) return `${mins}m ago`
  const hours = Math.round(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  return `${days}d ago`
}

function formatSize(bytesStr?: string): { sizeMb: number; sizeLabel: string } {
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

function inferKindFromMime(
  mimeType: string,
  name: string,
): 'PDF' | 'Photos' | 'Vectors' | 'Notes' | 'Video' {
  const lower = name.toLowerCase()
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) return 'PDF'
  if (mimeType.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi)$/i.test(lower)) return 'Video'
  if (mimeType === 'image/svg+xml' || /\.(svg|ai|eps|fig)$/i.test(lower)) return 'Vectors'
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif)$/i.test(lower)) {
    return 'Photos'
  }
  return 'Notes'
}

export async function GET() {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json({ configured: false, folders: [], files: [] })
  }

  const stored = await readStoredGoogleAccounts()
  if (stored.length === 0) {
    return NextResponse.json({ configured: true, folders: [], files: [] })
  }

  let cookieNeedsUpdate = false
  const nextStored = [...stored]
  const folders: Record<string, unknown>[] = []
  const files: Record<string, unknown>[] = []
  const accents = ['pink', 'purple', 'blue', 'peach', 'emerald'] as const

  await Promise.allSettled(
    stored.map(async (acc, idx) => {
      const { account: fresh, refreshed } = await ensureFreshAccessToken(acc)
      if (refreshed) {
        nextStored[idx] = fresh
        cookieNeedsUpdate = true
      }

      let items: GoogleRawDriveItem[] = []
      try {
        items = await fetchGoogleDriveFiles(fresh.accessToken)
      } catch {
        return
      }

      const folderIdsInDrive = new Set(
        items
          .filter((item) => item.mimeType === 'application/vnd.google-apps.folder')
          .map((item) => item.id),
      )

      items.forEach((item, itemIdx) => {
        const isFolder = item.mimeType === 'application/vnd.google-apps.folder'
        const rawParent = item.parents?.[0]
        const parentFolderId =
          rawParent && folderIdsInDrive.has(rawParent) ? `gf-${fresh.id}-${rawParent}` : null

        if (isFolder) {
          folders.push({
            id: `gf-${fresh.id}-${item.id}`,
            externalId: item.id,
            parentId: parentFolderId,
            name: item.name,
            accountId: fresh.id,
            accent: accents[(idx + itemIdx) % accents.length],
            collaborators: ['ME'],
            starred: Boolean(item.starred),
            updatedAgo: formatRelativeTime(item.modifiedTime),
            previewTypes: ['PDF', 'Photos', 'Notes'],
            isLiveGoogleItem: true,
            webViewLink: item.webViewLink,
          })
          return
        }

        const kind = inferKindFromMime(item.mimeType, item.name)
        const { sizeMb, sizeLabel } = formatSize(item.size)
        const ownerName = item.owners?.[0]?.displayName || fresh.label
        const contentProxyUrl = `/api/google/content?accountId=${encodeURIComponent(fresh.id)}&fileId=${encodeURIComponent(item.id)}&mimeType=${encodeURIComponent(item.mimeType)}&name=${encodeURIComponent(item.name)}`

        files.push({
          id: `gfil-${fresh.id}-${item.id}`,
          externalId: item.id,
          folderId: parentFolderId ?? `root-${fresh.id}`,
          accountId: fresh.id,
          name: item.name,
          kind,
          mimeType: item.mimeType,
          sizeMb,
          sizeLabel,
          uploadedAgo: formatRelativeTime(item.modifiedTime),
          uploadedOrder: item.modifiedTime ? new Date(item.modifiedTime).getTime() : Date.now(),
          openedCount: 1,
          owner: ownerName,
          ownerInitials: ownerName.slice(0, 2).toUpperCase(),
          ownerColor: fresh.color,
          starred: Boolean(item.starred),
          shared: Boolean(item.shared),
          summary: `Synced live from ${fresh.email} (${item.mimeType})`,
          previewUrl: contentProxyUrl,
          webViewLink: item.webViewLink,
          thumbnailUrl:
            item.thumbnailLink || kind === 'Photos' || kind === 'Video' || kind === 'PDF'
              ? `${contentProxyUrl}&thumb=1`
              : undefined,
          isLiveGoogleItem: true,
        })
      })
    }),
  )

  const response = NextResponse.json({
    configured: true,
    folders,
    files,
  })
  response.headers.set('Cache-Control', 'private, max-age=15, stale-while-revalidate=60')
  if (cookieNeedsUpdate) {
    writeStoredGoogleAccounts(response, nextStored)
  }
  return response
}

export async function DELETE(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json({ error: 'Google OAuth is not configured' }, { status: 503 })
  }

  const accountId = request.nextUrl.searchParams.get('accountId')
  const externalId = request.nextUrl.searchParams.get('externalId')
  if (!accountId || !externalId) {
    return NextResponse.json({ error: 'accountId and externalId are required' }, { status: 400 })
  }

  const stored = await readStoredGoogleAccounts()
  const idx = stored.findIndex((a) => a.id === accountId)
  if (idx < 0) {
    return NextResponse.json({ error: 'Connected Google account not found' }, { status: 404 })
  }

  const { account: fresh, refreshed } = await ensureFreshAccessToken(stored[idx])
  const deleteRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(externalId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${fresh.accessToken}` },
    },
  )

  if (!deleteRes.ok && deleteRes.status !== 204) {
    const errText = await deleteRes.text()
    return NextResponse.json(
      { error: `Failed to delete from Google Drive: ${errText}` },
      { status: deleteRes.status },
    )
  }

  const response = NextResponse.json({ ok: true })
  if (refreshed) {
    const updated = [...stored]
    updated[idx] = fresh
    writeStoredGoogleAccounts(response, updated)
  }
  return response
}

export async function PATCH(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json({ error: 'Google OAuth is not configured' }, { status: 503 })
  }

  const body = (await request.json()) as {
    accountId?: string
    externalId?: string
    starred?: boolean
    name?: string
  }

  if (!body.accountId || !body.externalId) {
    return NextResponse.json({ error: 'accountId and externalId are required' }, { status: 400 })
  }

  const stored = await readStoredGoogleAccounts()
  const idx = stored.findIndex((a) => a.id === body.accountId)
  if (idx < 0) {
    return NextResponse.json({ error: 'Connected Google account not found' }, { status: 404 })
  }

  const { account: fresh, refreshed } = await ensureFreshAccessToken(stored[idx])
  const patchPayload: Record<string, unknown> = {}
  if (typeof body.starred === 'boolean') patchPayload.starred = body.starred
  if (typeof body.name === 'string' && body.name.trim()) patchPayload.name = body.name.trim()

  const patchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(body.externalId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${fresh.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(patchPayload),
    },
  )

  if (!patchRes.ok) {
    const errText = await patchRes.text()
    return NextResponse.json({ error: errText }, { status: patchRes.status })
  }

  const response = NextResponse.json({ ok: true })
  if (refreshed) {
    const updated = [...stored]
    updated[idx] = fresh
    writeStoredGoogleAccounts(response, updated)
  }
  return response
}
