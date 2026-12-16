import { NextRequest, NextResponse } from 'next/server'
import {
  decryptPayloadEdge,
  fetchDriveThumbnailEdge,
  GOOGLE_ACCOUNTS_COOKIE_EDGE,
  refreshGoogleAccessTokenEdge,
  resolveEdgeAccountAccessToken,
  type EdgeExternalOpenGrant,
  type EdgeStoredGoogleAccount,
} from '@/lib/edge-crypto'

export const runtime = 'edge'

const GOOGLE_EXPORT_MAP: Record<string, { mimeType: string; ext: string }> = {
  'application/vnd.google-apps.document': { mimeType: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.spreadsheet': { mimeType: 'text/csv', ext: '.csv' },
  'application/vnd.google-apps.presentation': { mimeType: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.drawing': { mimeType: 'image/svg+xml', ext: '.svg' },
}

export async function GET(request: NextRequest) {
  if (!process.env.GOOGLE_CLIENT_ID?.trim() || !process.env.GOOGLE_CLIENT_SECRET?.trim()) {
    return NextResponse.json({ error: 'Google OAuth is not configured' }, { status: 503 })
  }

  const extGrantToken = request.nextUrl.searchParams.get('ext')
  let fileId = request.nextUrl.searchParams.get('fileId')
  let mimeType = request.nextUrl.searchParams.get('mimeType') || 'application/octet-stream'
  let fileName = request.nextUrl.searchParams.get('name') || 'document'
  const accountId = request.nextUrl.searchParams.get('accountId')
  const download = request.nextUrl.searchParams.get('download') === '1'
  const thumb = request.nextUrl.searchParams.get('thumb') === '1'

  let accessToken: string | null = null
  if (extGrantToken) {
    const raw = await decryptPayloadEdge(extGrantToken)
    if (!raw) {
      return NextResponse.json({ error: 'External open link expired' }, { status: 403 })
    }
    const grant = JSON.parse(raw) as EdgeExternalOpenGrant
    if (grant.v !== 1 || !grant.fileId || Date.now() > grant.exp) {
      return NextResponse.json({ error: 'External open link expired' }, { status: 403 })
    }
    fileId = grant.fileId
    mimeType = grant.mimeType || mimeType
    fileName = grant.name || fileName
    if (grant.rt) {
      const refreshed = await refreshGoogleAccessTokenEdge(grant.rt)
      accessToken = refreshed?.accessToken ?? grant.at ?? null
    } else {
      accessToken = grant.at ?? null
    }
  } else {
    if (!accountId || !fileId) {
      return NextResponse.json({ error: 'accountId and fileId are required' }, { status: 400 })
    }

    const cookieRaw = request.cookies.get(GOOGLE_ACCOUNTS_COOKIE_EDGE)?.value
    const decoded = cookieRaw ? await decryptPayloadEdge(cookieRaw) : null
    const stored = decoded ? (JSON.parse(decoded) as EdgeStoredGoogleAccount[]) : []
    const account = Array.isArray(stored) ? stored.find((a) => a.id === accountId) : undefined
    if (!account) {
      return NextResponse.json({ error: 'Connected Google account not found' }, { status: 404 })
    }

    accessToken = await resolveEdgeAccountAccessToken(account)
  }

  if (!accessToken || !fileId) {
    return NextResponse.json({ error: 'Unable to authorize Google Drive file' }, { status: 403 })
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
    const errText = await upstream.text()
    return NextResponse.json({ error: errText }, { status: upstream.status })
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
