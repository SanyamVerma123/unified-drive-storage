import { NextRequest, NextResponse } from 'next/server'
import {
  ensureFreshAccessToken,
  isGoogleOAuthConfigured,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
} from '@/lib/google-drive'

export async function POST(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json({ error: 'Google OAuth is not configured' }, { status: 503 })
  }

  const body = (await request.json()) as {
    accountId?: string
    name?: string
    parentExternalId?: string | null
  }

  if (!body.accountId || !body.name?.trim()) {
    return NextResponse.json({ error: 'accountId and folder name are required' }, { status: 400 })
  }

  const stored = await readStoredGoogleAccounts()
  const idx = stored.findIndex((a) => a.id === body.accountId)
  if (idx < 0) {
    return NextResponse.json({ error: 'Connected Google account not found' }, { status: 404 })
  }

  const { account: fresh, refreshed } = await ensureFreshAccessToken(stored[idx])
  const metadata: Record<string, unknown> = {
    name: body.name.trim(),
    mimeType: 'application/vnd.google-apps.folder',
  }
  if (body.parentExternalId) {
    metadata.parents = [body.parentExternalId]
  }

  const res = await fetch(
    'https://www.googleapis.com/drive/v3/files?fields=id,name,mimeType,modifiedTime,webViewLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fresh.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(metadata),
    },
  )

  if (!res.ok) {
    const errText = await res.text()
    return NextResponse.json({ error: errText }, { status: res.status })
  }

  const created = await res.json()
  const response = NextResponse.json({ ok: true, folder: created })
  if (refreshed) {
    const updated = [...stored]
    updated[idx] = fresh
    writeStoredGoogleAccounts(response, updated)
  }
  return response
}
