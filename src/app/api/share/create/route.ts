import { NextRequest, NextResponse } from 'next/server'
import {
  createShareToken,
  ensureFreshAccessToken,
  getPublicAppOrigin,
  readStoredGoogleAccounts,
} from '@/lib/google-drive'

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    kind?: 'folder' | 'file'
    accountId?: string
    externalId?: string
    name?: string
  }

  if (!body.kind || !body.accountId || !body.externalId || !body.name) {
    return NextResponse.json(
      { error: 'Missing required share parameters (kind, accountId, externalId, name)' },
      { status: 400 },
    )
  }

  const stored = await readStoredGoogleAccounts()
  const account = stored.find((a) => a.id === body.accountId)
  if (!account) {
    return NextResponse.json(
      { error: 'Connect your Google Drive account to create a cloud share link.' },
      { status: 401 },
    )
  }

  const { account: fresh } = await ensureFreshAccessToken(account)
  const token = createShareToken({
    kind: body.kind,
    itemId: body.externalId,
    name: body.name,
    ownerLabel: fresh.label || fresh.email.split('@')[0],
    rt: fresh.refreshToken,
    at: fresh.refreshToken ? undefined : fresh.accessToken,
  })

  const origin = getPublicAppOrigin(request)
  return NextResponse.json({
    token,
    shareUrl: `${origin}/share/${token}`,
    deepLinkUrl: `unifieddrive://share/${token}`,
  })
}
