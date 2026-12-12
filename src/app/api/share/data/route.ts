import { NextRequest, NextResponse } from 'next/server'
import {
  fetchScopedFolderChildren,
  fetchSingleDriveItem,
  parseShareToken,
  resolveShareAccessToken,
  type GoogleRawDriveItem,
} from '@/lib/google-drive'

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

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  const requestedFolderId = request.nextUrl.searchParams.get('folderId')
  if (!token) {
    return NextResponse.json({ error: 'Missing share token' }, { status: 400 })
  }

  const grant = parseShareToken(token)
  if (!grant) {
    return NextResponse.json(
      { error: 'This share link is invalid or has expired.' },
      { status: 404 },
    )
  }

  const accessToken = await resolveShareAccessToken(grant)
  if (!accessToken) {
    return NextResponse.json(
      { error: 'Unable to authorize shared content. The owner may have revoked access.' },
      { status: 403 },
    )
  }

  if (grant.kind === 'file') {
    const item = await fetchSingleDriveItem(accessToken, grant.itemId)
    if (!item) {
      return NextResponse.json({ error: 'Shared file could not be found.' }, { status: 404 })
    }
    const { sizeMb, sizeLabel } = formatSize(item.size)
    const kind = inferKindFromMime(item.mimeType, item.name)
    return NextResponse.json({
      kind: 'file',
      rootName: item.name,
      ownerLabel: grant.ownerLabel,
      folders: [],
      files: [
        {
          id: item.id,
          folderId: 'shared-root',
          accountId: 'shared',
          name: item.name,
          kind,
          mimeType: item.mimeType,
          sizeMb,
          sizeLabel,
          uploadedAgo: item.modifiedTime
            ? new Date(item.modifiedTime).toLocaleDateString()
            : 'Shared',
          openedCount: 1,
          owner: grant.ownerLabel,
          ownerInitials: grant.ownerLabel.slice(0, 2).toUpperCase(),
          ownerColor: '#d96b27',
          summary: `Shared via Pails (${item.mimeType})`,
          previewUrl: `/api/share/content?token=${encodeURIComponent(token)}&fileId=${encodeURIComponent(item.id)}&mimeType=${encodeURIComponent(item.mimeType)}&name=${encodeURIComponent(item.name)}`,
        },
      ],
    })
  }

  // Strictly enforce that requestedFolderId (if provided) is inside the shared folder subtree!
  const targetFolderId = requestedFolderId || grant.itemId
  if (targetFolderId !== grant.itemId) {
    let cursor: GoogleRawDriveItem | null = await fetchSingleDriveItem(accessToken, targetFolderId)
    let isInsideTree = false
    for (let depth = 0; depth < 8 && cursor; depth += 1) {
      const parentId = cursor.parents?.[0]
      if (!parentId) break
      if (parentId === grant.itemId) {
        isInsideTree = true
        break
      }
      cursor = await fetchSingleDriveItem(accessToken, parentId)
    }
    if (!isInsideTree) {
      return NextResponse.json(
        { error: 'Access restricted to the shared folder only.' },
        { status: 403 },
      )
    }
  }

  const children = await fetchScopedFolderChildren(accessToken, targetFolderId)
  const folders = children
    .filter((c) => c.mimeType === 'application/vnd.google-apps.folder')
    .map((f) => ({
      id: f.id,
      parentId: targetFolderId === grant.itemId ? null : targetFolderId,
      name: f.name,
      accountId: 'shared',
      accent: 'pink' as const,
      collaborators: [grant.ownerLabel.slice(0, 2).toUpperCase()],
      updatedAgo: f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : 'Shared',
      previewTypes: ['PDF', 'Photos', 'Notes'] as ('PDF' | 'Photos' | 'Notes')[],
    }))

  const files = children
    .filter((c) => c.mimeType !== 'application/vnd.google-apps.folder')
    .map((item) => {
      const { sizeMb, sizeLabel } = formatSize(item.size)
      const kind = inferKindFromMime(item.mimeType, item.name)
      return {
        id: item.id,
        folderId: targetFolderId,
        accountId: 'shared',
        name: item.name,
        kind,
        mimeType: item.mimeType,
        sizeMb,
        sizeLabel,
        uploadedAgo: item.modifiedTime
          ? new Date(item.modifiedTime).toLocaleDateString()
          : 'Shared',
        openedCount: 1,
        owner: grant.ownerLabel,
        ownerInitials: grant.ownerLabel.slice(0, 2).toUpperCase(),
        ownerColor: '#d96b27',
        summary: `Shared via Pails (${item.mimeType})`,
        previewUrl: `/api/share/content?token=${encodeURIComponent(token)}&fileId=${encodeURIComponent(item.id)}&mimeType=${encodeURIComponent(item.mimeType)}&name=${encodeURIComponent(item.name)}`,
      }
    })

  return NextResponse.json({
    kind: 'folder',
    rootId: grant.itemId,
    rootName: grant.name,
    currentFolderId: targetFolderId,
    ownerLabel: grant.ownerLabel,
    folders,
    files,
  })
}
