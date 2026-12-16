import { NextRequest, NextResponse } from 'next/server'
import {
  ensureFreshAccessToken,
  fetchGoogleDriveFiles,
  isGoogleOAuthConfigured,
  mapGoogleItemsForAccount,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
  type GoogleRawDriveItem,
} from '@/lib/google-drive'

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

      const mapped = mapGoogleItemsForAccount(items, fresh, idx)
      folders.push(...mapped.folders)
      files.push(...mapped.files)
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
