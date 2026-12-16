import { NextRequest, NextResponse } from 'next/server'
import {
  fetchScopedFolderChildren,
  fetchSingleDriveItem,
  parseShareToken,
  resolveShareAccessToken,
  verifyItemInsideSharedTree,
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
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|heic)$/i.test(lower)) {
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

  const buildFilePayload = (
    item: NonNullable<Awaited<ReturnType<typeof fetchSingleDriveItem>>>,
    parentFolderId: string,
  ) => {
    const { sizeMb, sizeLabel } = formatSize(item.size)
    const kind = inferKindFromMime(item.mimeType, item.name)
    const contentBase = `/api/share/content?token=${encodeURIComponent(token)}&fileId=${encodeURIComponent(item.id)}&mimeType=${encodeURIComponent(item.mimeType)}&name=${encodeURIComponent(item.name)}`
    const hasThumb =
      Boolean(item.thumbnailLink) || kind === 'Photos' || kind === 'Video' || kind === 'PDF'
    return {
      id: item.id,
      folderId: parentFolderId,
      accountId: 'shared',
      name: item.name,
      kind,
      mimeType: item.mimeType,
      sizeMb,
      sizeLabel,
      uploadedAgo: item.modifiedTime ? new Date(item.modifiedTime).toLocaleDateString() : 'Shared',
      uploadedOrder: item.modifiedTime ? new Date(item.modifiedTime).getTime() : Date.now(),
      openedCount: 1,
      owner: grant.ownerLabel,
      ownerInitials: grant.ownerLabel.slice(0, 2).toUpperCase(),
      ownerColor: '#d96b27',
      summary: `Shared via Unified Drive (${item.mimeType})`,
      previewUrl: contentBase,
      thumbnailUrl: hasThumb ? `${contentBase}&thumb=1` : undefined,
    }
  }

  if (grant.kind === 'file') {
    const item = await fetchSingleDriveItem(accessToken, grant.itemId)
    if (!item) {
      return NextResponse.json({ error: 'Shared file could not be found.' }, { status: 404 })
    }
    return NextResponse.json({
      kind: 'file',
      rootName: item.name,
      currentFolderName: item.name,
      ownerLabel: grant.ownerLabel,
      expiresAt: grant.exp,
      folders: [],
      files: [buildFilePayload(item, 'shared-root')],
    })
  }

  const targetFolderId = requestedFolderId || grant.itemId
  const treeCheck = await verifyItemInsideSharedTree(accessToken, grant.itemId, targetFolderId)
  if (!treeCheck.ok) {
    return NextResponse.json(
      { error: 'Access restricted to the shared folder only.' },
      { status: 403 },
    )
  }

  const children = await fetchScopedFolderChildren(accessToken, targetFolderId)
  const accents = ['pink', 'purple', 'blue', 'peach', 'emerald'] as const
  const folders = children
    .filter((c) => c.mimeType === 'application/vnd.google-apps.folder')
    .map((f, idx) => ({
      id: f.id,
      parentId: targetFolderId === grant.itemId ? null : targetFolderId,
      name: f.name,
      accountId: 'shared',
      accent: accents[idx % accents.length],
      collaborators: [grant.ownerLabel.slice(0, 2).toUpperCase()],
      updatedAgo: f.modifiedTime ? new Date(f.modifiedTime).toLocaleDateString() : 'Shared',
      previewTypes: ['Photos', 'PDF', 'Notes'] as ('PDF' | 'Photos' | 'Notes')[],
    }))

  const files = children
    .filter((c) => c.mimeType !== 'application/vnd.google-apps.folder')
    .map((item) => buildFilePayload(item, targetFolderId))

  return NextResponse.json({
    kind: 'folder',
    rootId: grant.itemId,
    rootName: grant.name,
    currentFolderId: targetFolderId,
    currentFolderName: treeCheck.item?.name || grant.name,
    ownerLabel: grant.ownerLabel,
    expiresAt: grant.exp,
    folders,
    files,
  })
}
