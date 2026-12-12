import { NextRequest, NextResponse } from 'next/server'
import {
  ensureFreshAccessToken,
  fetchGoogleDriveAbout,
  isGoogleOAuthConfigured,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
} from '@/lib/google-drive'

export async function POST(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json({ error: 'Google OAuth is not configured' }, { status: 503 })
  }

  const formData = await request.formData()
  const uploaded = formData.get('file')
  const requestedAccountId = String(formData.get('accountId') || '')
  const parentExternalId = String(formData.get('parentExternalId') || '')

  if (!(uploaded instanceof File)) {
    return NextResponse.json({ error: 'Missing file payload' }, { status: 400 })
  }

  const stored = await readStoredGoogleAccounts()
  if (stored.length === 0) {
    return NextResponse.json({ error: 'No Google Drive accounts connected' }, { status: 400 })
  }

  let cookieNeedsUpdate = false
  const refreshedAccounts = await Promise.all(
    stored.map(async (acc) => {
      const { account: fresh, refreshed } = await ensureFreshAccessToken(acc)
      if (refreshed) cookieNeedsUpdate = true
      return fresh
    }),
  )

  let target = refreshedAccounts.find((a) => a.id === requestedAccountId)
  if (!target) {
    // Smart free-space routing across all connected Google Drives
    let maxFreeBytes = -1
    for (const acc of refreshedAccounts) {
      try {
        const about = await fetchGoogleDriveAbout(acc.accessToken)
        const free = about.quota.totalBytes - about.quota.usedBytes
        if (free > maxFreeBytes) {
          maxFreeBytes = free
          target = acc
        }
      } catch {
        // skip unresponsive account
      }
    }
    target = target ?? refreshedAccounts[0]
  }

  const metadata: Record<string, unknown> = {
    name: uploaded.name,
  }
  if (parentExternalId) {
    metadata.parents = [parentExternalId]
  }

  const boundary = `pails_boundary_${Date.now()}`
  const fileBuffer = Buffer.from(await uploaded.arrayBuffer())
  const metaPart = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`
  const mediaHeader = `--${boundary}\r\nContent-Type: ${uploaded.type || 'application/octet-stream'}\r\n\r\n`
  const closing = `\r\n--${boundary}--`

  const multipartBody = Buffer.concat([
    Buffer.from(metaPart, 'utf8'),
    Buffer.from(mediaHeader, 'utf8'),
    fileBuffer,
    Buffer.from(closing, 'utf8'),
  ])

  const uploadRes = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${target.accessToken}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: multipartBody,
    },
  )

  if (!uploadRes.ok) {
    const errText = await uploadRes.text()
    return NextResponse.json(
      { error: `Google Drive upload failed: ${errText}` },
      { status: uploadRes.status },
    )
  }

  const created = (await uploadRes.json()) as {
    id: string
    name: string
    mimeType: string
    size?: string
    webViewLink?: string
  }

  const response = NextResponse.json({
    ok: true,
    accountId: target.id,
    accountEmail: target.email,
    file: created,
  })
  if (cookieNeedsUpdate) {
    writeStoredGoogleAccounts(response, refreshedAccounts)
  }
  return response
}
