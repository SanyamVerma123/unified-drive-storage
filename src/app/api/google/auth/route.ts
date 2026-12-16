import crypto from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import {
  getGoogleRedirectUri,
  GOOGLE_DRIVE_SCOPES,
  GOOGLE_OAUTH_STATE_COOKIE,
  isGoogleOAuthConfigured,
} from '@/lib/google-drive'

export async function GET(request: NextRequest) {
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.json(
      {
        error:
          'Google OAuth is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to your environment.',
      },
      { status: 503 },
    )
  }

  const state = crypto.randomBytes(24).toString('base64url')
  const loginHint = request.nextUrl.searchParams.get('email')?.trim()
  const label = request.nextUrl.searchParams.get('label')?.trim() || ''
  const mobile = request.nextUrl.searchParams.get('mobile') === '1'

  const redirectUri = getGoogleRedirectUri(request)
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  authUrl.searchParams.set('client_id', process.env.GOOGLE_CLIENT_ID!)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('response_type', 'code')
  authUrl.searchParams.set('scope', GOOGLE_DRIVE_SCOPES.join(' '))
  authUrl.searchParams.set('access_type', 'offline')
  authUrl.searchParams.set('prompt', 'consent select_account')
  authUrl.searchParams.set('state', state)
  if (loginHint) {
    authUrl.searchParams.set('login_hint', loginHint)
  }

  const response = NextResponse.redirect(authUrl.toString())
  response.cookies.set(GOOGLE_OAUTH_STATE_COOKIE, JSON.stringify({ state, label, mobile }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 600,
  })

  return response
}
