import { NextRequest, NextResponse } from 'next/server'
import {
  ensureFreshAccessToken,
  fetchDriveThumbnail,
  isGoogleOAuthConfigured,
  parseExternalOpenToken,
  readStoredGoogleAccounts,
  resolveShareAccessToken,
} from '@/lib/google-drive'

const GOOGLE_EXPORT_MAP: Record<string, { mimeType: string; ext: string }> = {
  'application/vnd.google-apps.document': { mimeType: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.spreadsheet': { mimeType: 'text/csv', ext: '.csv' },
  'application/vnd.google-apps.presentation': { mimeType: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.drawing': { mimeType: 'image/svg+xml', ext: '.svg' },
}

export async function GET(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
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
    const grant = parseExternalOpenToken(extGrantToken)
    if (!grant) {
      return NextResponse.json({ error: 'External open link expired' }, { status: 403 })
    }
    fileId = grant.fileId
    mimeType = grant.mimeType || mimeType
    fileName = grant.name || fileName
    accessToken = await resolveShareAccessToken({
      v: 1,
      kind: 'file',
      itemId: grant.fileId,
      name: grant.name,
      ownerLabel: 'Owner',
      rt: grant.rt,
      at: grant.at,
      exp: grant.exp,
    })
  } else {
    if (!accountId || !fileId) {
      return NextResponse.json({ error: 'accountId and fileId are required' }, { status: 400 })
    }

    const stored = await readStoredGoogleAccounts()
    const account = stored.find((a) => a.id === accountId)
    if (!account) {
      return NextResponse.json({ error: 'Connected Google account not found' }, { status: 404 })
    }

    const { account: fresh } = await ensureFreshAccessToken(account)
    accessToken = fresh.accessToken
  }

  if (!accessToken || !fileId) {
    return NextResponse.json({ error: 'Unable to authorize Google Drive file' }, { status: 403 })
  }

  if (thumb) {
    const thumbnail = await fetchDriveThumbnail(accessToken, fileId)
    if (thumbnail?.body) {
      return new NextResponse(thumbnail.body, {
        status: 200,
        headers: {
          'Content-Type': thumbnail.contentType,
          'Cache-Control': 'private, max-age=300',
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
