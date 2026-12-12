import { NextRequest, NextResponse } from 'next/server'
import { readStoredGoogleAccounts, writeStoredGoogleAccounts } from '@/lib/google-drive'

export async function POST(request: NextRequest) {
  const body = (await request.json()) as { accountId?: string }
  if (!body.accountId) {
    return NextResponse.json({ error: 'accountId is required' }, { status: 400 })
  }

  const stored = await readStoredGoogleAccounts()
  const target = stored.find((a) => a.id === body.accountId)
  const remaining = stored.filter((a) => a.id !== body.accountId)

  if (target?.accessToken) {
    // Best-effort token revocation
    fetch(
      `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(target.refreshToken || target.accessToken)}`,
      { method: 'POST' },
    ).catch(() => {})
  }

  if (remaining.length > 0 && target?.isPrimary) {
    remaining[0] = { ...remaining[0], isPrimary: true }
  }

  const response = NextResponse.json({ ok: true })
  writeStoredGoogleAccounts(response, remaining)
  return response
}
