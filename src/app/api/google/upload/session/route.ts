import { NextRequest, NextResponse } from 'next/server'
import {
  ensureFreshAccessToken,
  fetchGoogleDriveAbout,
  isGoogleOAuthConfigured,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
} from '@/lib/google-drive'

/**
 * Initiates a Google Drive Resumable Upload session so the browser can stream
 * large files directly to Google's edge servers via CORS PUT, bypassing
 * serverless payload limits and doubling upload throughput.
 */
export async function POST(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json({ error: 'Google OAuth is not configured' }, { status: 503 })
  }

  const body = (await request.json()) as {
    name?: string
    mimeType?: string
    size?: number
    accountId?: string
    parentExternalId?: string
  }

  if (!body.name?.trim()) {
    return NextResponse.json({ error: 'File name is required' }, { status: 400 })
  }

  const stored = await readStoredGoogleAccounts()
  if (stored.length === 0) {
    return NextResponse.json({ error: 'No Google Drive accounts connected' }, { status: 400 })
  }

  const explicitMatch = body.accountId ? stored.find((a) => a.id === body.accountId) : undefined
  let cookieNeedsUpdate = false
  let refreshedAccounts = [...stored]
  let target = explicitMatch

  if (explicitMatch) {
    const idx = stored.findIndex((a) => a.id === explicitMatch.id)
    const { account: fresh, refreshed } = await ensureFreshAccessToken(explicitMatch)
    if (refreshed) {
      refreshedAccounts[idx] = fresh
      cookieNeedsUpdate = true
    }
    target = fresh
  } else {
    refreshedAccounts = await Promise.all(
      stored.map(async (acc) => {
        const { account: fresh, refreshed } = await ensureFreshAccessToken(acc)
        if (refreshed) cookieNeedsUpdate = true
        return fresh
      }),
    )
    let maxFreeBytes = -1
    const quotaChecks = await Promise.allSettled(
      refreshedAccounts.map(async (acc) => {
        const about = await fetchGoogleDriveAbout(acc.accessToken)
        return { acc, free: about.quota.totalBytes - about.quota.usedBytes }
      }),
    )
    for (const result of quotaChecks) {
      if (result.status === 'fulfilled' && result.value.free > maxFreeBytes) {
        maxFreeBytes = result.value.free
        target = result.value.acc
      }
    }
    target = target ?? refreshedAccounts[0]
  }

  const metadata: Record<string, unknown> = {
    name: body.name.trim(),
  }
  if (body.parentExternalId) {
    metadata.parents = [body.parentExternalId]
  }

  const origin = request.headers.get('origin') || request.nextUrl.origin
  const sessionRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${target.accessToken}`,
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': body.mimeType || 'application/octet-stream',
        ...(typeof body.size === 'number' && body.size > 0
          ? { 'X-Upload-Content-Length': String(body.size) }
          : {}),
        Origin: origin,
      },
      body: JSON.stringify(metadata),
    },
  )

  if (!sessionRes.ok) {
    const errText = await sessionRes.text()
    return NextResponse.json(
      { error: `Failed to create resumable upload session: ${errText}` },
      { status: sessionRes.status },
    )
  }

  const uploadUrl = sessionRes.headers.get('location')
  if (!uploadUrl) {
    return NextResponse.json(
      { error: 'Google Drive did not return a resumable upload URI' },
      { status: 502 },
    )
  }

  const response = NextResponse.json({
    uploadUrl,
    accountId: target.id,
    accountEmail: target.email,
  })
  if (cookieNeedsUpdate) {
    writeStoredGoogleAccounts(response, refreshedAccounts)
  }
  return response
}
