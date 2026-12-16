import { NextRequest, NextResponse } from 'next/server'
import {
  decryptPayloadEdge,
  fetchDriveThumbnailEdge,
  refreshGoogleAccessTokenEdge,
  verifyItemInsideSharedTreeEdge,
  type EdgeShareGrantPayload,
} from '@/lib/edge-crypto'

export const runtime = 'edge'

const GOOGLE_EXPORT_MAP: Record<string, { mimeType: string; ext: string }> = {
  'application/vnd.google-apps.document': { mimeType: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.spreadsheet': { mimeType: 'text/csv', ext: '.csv' },
  'application/vnd.google-apps.presentation': { mimeType: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.drawing': { mimeType: 'image/svg+xml', ext: '.svg' },
}

export async function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get('token')
  const fileId = request.nextUrl.searchParams.get('fileId')
  const mimeType = request.nextUrl.searchParams.get('mimeType') || 'application/octet-stream'
  const fileName = request.nextUrl.searchParams.get('name') || 'shared-file'
  const download = request.nextUrl.searchParams.get('download') === '1'
  const thumb = request.nextUrl.searchParams.get('thumb') === '1'

  if (!token || !fileId) {
    return NextResponse.json({ error: 'Missing token or fileId' }, { status: 400 })
  }

  const decoded = await decryptPayloadEdge(token)
  if (!decoded) {
    return NextResponse.json({ error: 'Invalid or expired share link' }, { status: 403 })
  }

  const grant = JSON.parse(decoded) as EdgeShareGrantPayload
  if (grant.v !== 1 || !grant.itemId || Date.now() > grant.exp) {
    return NextResponse.json({ error: 'Invalid or expired share link' }, { status: 403 })
  }

  let accessToken: string | null = null
  if (grant.rt) {
    const refreshed = await refreshGoogleAccessTokenEdge(grant.rt)
    accessToken = refreshed?.accessToken ?? grant.at ?? null
  } else {
    accessToken = grant.at ?? null
  }

  if (!accessToken) {
    return NextResponse.json({ error: 'Share authorization failed' }, { status: 403 })
  }

  // Enforce strict scope: file must be either the shared file itself or inside the shared folder tree
  if (grant.kind === 'file') {
    if (fileId !== grant.itemId) {
      return NextResponse.json({ error: 'Access denied' }, { status: 403 })
    }
  } else {
    const inside = await verifyItemInsideSharedTreeEdge(accessToken, grant.itemId, fileId)
    if (!inside) {
      return NextResponse.json({ error: 'Access restricted to shared folder' }, { status: 403 })
    }
  }

  if (thumb) {
    const thumbnail = await fetchDriveThumbnailEdge(accessToken, fileId)
    if (thumbnail?.body) {
      return new NextResponse(thumbnail.body, {
        status: 200,
        headers: {
          'Content-Type': thumbnail.contentType,
          'Cache-Control': 'private, max-age=3600, stale-while-revalidate=86400',
        },
      })
    }
    if (!mimeType.startsWith('image/')) {
      return NextResponse.json({ error: 'No thumbnail available' }, { status: 404 })
    }
  }

  const exportTarget = GOOGLE_EXPORT_MAP[mimeType]
  const driveUrl = exportTarget
    ? `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}/export?mimeType=${encodeURIComponent(exportTarget.mimeType)}`
    : `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
  }
  const range = request.headers.get('range')
  if (range && !exportTarget) {
    headers.Range = range
  }

  const upstream = await fetch(driveUrl, { headers })
  if (!upstream.ok && upstream.status !== 206) {
    return NextResponse.json(
      { error: 'Failed to stream shared content' },
      { status: upstream.status },
    )
  }

  const responseHeaders = new Headers()
  const resolvedMime = exportTarget?.mimeType || upstream.headers.get('content-type') || mimeType
  responseHeaders.set('Content-Type', resolvedMime)
  const contentLength = upstream.headers.get('content-length')
  if (contentLength) responseHeaders.set('Content-Length', contentLength)
  const contentRange = upstream.headers.get('content-range')
  if (contentRange) responseHeaders.set('Content-Range', contentRange)
  const acceptRanges = upstream.headers.get('accept-ranges')
  if (acceptRanges) responseHeaders.set('Accept-Ranges', acceptRanges)
  if (!download && !range) {
    responseHeaders.set('Cache-Control', 'private, max-age=1800, stale-while-revalidate=86400')
  }

  const outName =
    exportTarget && !fileName.endsWith(exportTarget.ext)
      ? `${fileName}${exportTarget.ext}`
      : fileName
  responseHeaders.set(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${outName.replace(/"/g, '')}"`,
  )

  return new NextResponse(upstream.body, {
    status: upstream.status,
    headers: responseHeaders,
  })
}
