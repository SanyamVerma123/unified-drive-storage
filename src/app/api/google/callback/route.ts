import { NextRequest, NextResponse } from 'next/server'
import {
  createMobileAuthHandoffToken,
  fetchGoogleDriveAbout,
  getGoogleRedirectUri,
  getPublicAppOrigin,
  GOOGLE_OAUTH_STATE_COOKIE,
  isGoogleOAuthConfigured,
  pickAccountColor,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
  type StoredGoogleAccount,
} from '@/lib/google-drive'

export async function GET(request: NextRequest) {
  const origin = getPublicAppOrigin(request)
  const errorParam = request.nextUrl.searchParams.get('error')
  if (errorParam) {
    return NextResponse.redirect(`${origin}/?oauth_error=${encodeURIComponent(errorParam)}`)
  }

  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(`${origin}/?oauth_error=not_configured`)
  }

  const code = request.nextUrl.searchParams.get('code')
  const state = request.nextUrl.searchParams.get('state')
  const rawStateCookie = request.cookies.get(GOOGLE_OAUTH_STATE_COOKIE)?.value

  if (!code || !state || !rawStateCookie) {
    return NextResponse.redirect(`${origin}/?oauth_error=invalid_state`)
  }

  let customLabel = ''
  let isMobileFlow = false
  try {
    const parsed = JSON.parse(rawStateCookie) as {
      state?: string
      label?: string
      mobile?: boolean
    }
    if (parsed.state !== state) {
      return NextResponse.redirect(`${origin}/?oauth_error=state_mismatch`)
    }
    customLabel = parsed.label || ''
    isMobileFlow = Boolean(parsed.mobile)
  } catch {
    return NextResponse.redirect(`${origin}/?oauth_error=invalid_state`)
  }

  const redirectUri = getGoogleRedirectUri(request)
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  })

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${origin}/?oauth_error=token_exchange_failed`)
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string
    refresh_token?: string
    expires_in?: number
  }

  if (!tokenJson.access_token) {
    return NextResponse.redirect(`${origin}/?oauth_error=missing_access_token`)
  }

  const about = await fetchGoogleDriveAbout(tokenJson.access_token)
  const existing = await readStoredGoogleAccounts()
  const emailLower = about.email.toLowerCase()
  const existingIndex = existing.findIndex((a) => a.email.toLowerCase() === emailLower)

  const accountRecord: StoredGoogleAccount = {
    id:
      existingIndex >= 0
        ? existing[existingIndex].id
        : `g-${Buffer.from(emailLower).toString('base64url').slice(0, 12)}`,
    email: about.email,
    label:
      customLabel ||
      (existingIndex >= 0 ? existing[existingIndex].label : `${about.displayName} Drive`),
    accessToken: tokenJson.access_token,
    refreshToken:
      tokenJson.refresh_token ||
      (existingIndex >= 0 ? existing[existingIndex].refreshToken : undefined),
    expiresAt: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
    color: existingIndex >= 0 ? existing[existingIndex].color : pickAccountColor(existing.length),
    isPrimary: existing.length === 0 ? true : existing[existingIndex]?.isPrimary,
  }

  const nextAccounts =
    existingIndex >= 0
      ? existing.map((a, i) => (i === existingIndex ? accountRecord : a))
      : [...existing, accountRecord]

  if (isMobileFlow) {
    const handoff = createMobileAuthHandoffToken(accountRecord)
    const response = NextResponse.redirect(
      `${origin}/mobile-auth?handoff=${encodeURIComponent(handoff)}&email=${encodeURIComponent(accountRecord.email)}`,
    )
    response.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE)
    writeStoredGoogleAccounts(response, nextAccounts)
    return response
  }

  const response = NextResponse.redirect(
    `${origin}/?connected=${encodeURIComponent(accountRecord.email)}`,
  )
  response.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE)
  writeStoredGoogleAccounts(response, nextAccounts)
  return response
}
