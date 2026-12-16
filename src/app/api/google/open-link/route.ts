import { NextRequest, NextResponse } from 'next/server'
import {
  createExternalOpenToken,
  ensureFreshAccessToken,
  getPublicAppOrigin,
  readStoredGoogleAccounts,
} from '@/lib/google-drive'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as {
    accountId?: string
    fileId?: string
    mimeType?: string
    name?: string
  }

  if (!body.accountId || !body.fileId) {
    return NextResponse.json({ error: 'accountId and fileId are required' }, { status: 400 })
  }

  const stored = await readStoredGoogleAccounts()
  const account = stored.find((a) => a.id === body.accountId)
  if (!account) {
    return NextResponse.json({ error: 'Connected Google account not found' }, { status: 404 })
  }

  const { account: fresh } = await ensureFreshAccessToken(account)
  const extToken = createExternalOpenToken({
    fileId: body.fileId,
    mimeType: body.mimeType || 'application/octet-stream',
    name: body.name || 'document',
    rt: fresh.refreshToken,
    at: fresh.refreshToken ? undefined : fresh.accessToken,
  })

  const origin = getPublicAppOrigin(request)
  return NextResponse.json({
    url: `${origin}/api/google/content?ext=${encodeURIComponent(extToken)}`,
  })
}
