import { NextRequest, NextResponse } from 'next/server'
import {
  parseMobileAuthHandoffToken,
  pickAccountColor,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
  type StoredGoogleAccount,
} from '@/lib/google-drive'

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { handoff?: string }
  if (!body.handoff) {
    return NextResponse.json({ error: 'Missing mobile auth handoff token' }, { status: 400 })
  }

  const incoming = parseMobileAuthHandoffToken(body.handoff)
  if (!incoming) {
    return NextResponse.json(
      { error: 'Mobile login session expired. Please sign in again.' },
      { status: 401 },
    )
  }

  const existing = await readStoredGoogleAccounts()
  const emailLower = incoming.email.toLowerCase()
  const existingIdx = existing.findIndex((a) => a.email.toLowerCase() === emailLower)

  const mergedRecord: StoredGoogleAccount = {
    ...incoming,
    refreshToken:
      incoming.refreshToken || (existingIdx >= 0 ? existing[existingIdx].refreshToken : undefined),
    color: existingIdx >= 0 ? existing[existingIdx].color : pickAccountColor(existing.length),
    isPrimary: existing.length === 0 ? true : existing[existingIdx]?.isPrimary,
  }

  const nextAccounts =
    existingIdx >= 0
      ? existing.map((a, idx) => (idx === existingIdx ? mergedRecord : a))
      : [...existing, mergedRecord]

  const response = NextResponse.json({
    ok: true,
    email: mergedRecord.email,
    totalAccounts: nextAccounts.length,
  })
  writeStoredGoogleAccounts(response, nextAccounts)
  return response
}
