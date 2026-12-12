import { NextRequest, NextResponse } from 'next/server'
import {
  ensureFreshAccessToken,
  fetchGoogleDriveAbout,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
} from '@/lib/google-drive'

export async function GET(request: NextRequest) {
  const configured = isGoogleOAuthConfigured()
  const redirectUri = getGoogleRedirectUri(request)

  if (!configured) {
    return NextResponse.json({
      configured: false,
      redirectUri,
      accounts: [],
    })
  }

  const stored = await readStoredGoogleAccounts()
  if (stored.length === 0) {
    return NextResponse.json({
      configured: true,
      redirectUri,
      accounts: [],
    })
  }

  let cookieNeedsUpdate = false
  const updatedAccounts = [...stored]
  const publicAccounts = await Promise.all(
    stored.map(async (acc, idx) => {
      const { account: fresh, refreshed } = await ensureFreshAccessToken(acc)
      if (refreshed) {
        updatedAccounts[idx] = fresh
        cookieNeedsUpdate = true
      }

      try {
        const about = await fetchGoogleDriveAbout(fresh.accessToken)
        return {
          id: fresh.id,
          label: fresh.label || about.displayName,
          email: fresh.email || about.email,
          plan: about.quota.plan,
          usedGb: about.quota.usedGb,
          totalGb: about.quota.totalGb,
          color: fresh.color,
          badgeBg: `${fresh.color}24`,
          status: 'connected' as const,
          isPrimary: Boolean(fresh.isPrimary),
          scopes: ['Full Drive Read & Write', 'Folders & Metadata', 'Share Permissions'],
          lastSynced: 'Synced live',
          isLiveOAuth: true,
          breakdown: {
            docsGb: Number((about.quota.usedGb * 0.3).toFixed(1)),
            photosGb: Number((about.quota.usedGb * 0.35).toFixed(1)),
            videosGb: Number((about.quota.usedGb * 0.25).toFixed(1)),
            vectorsGb: Number((about.quota.usedGb * 0.1).toFixed(1)),
          },
        }
      } catch {
        return {
          id: fresh.id,
          label: fresh.label,
          email: fresh.email,
          plan: 'Google Drive (Reconnect needed)',
          usedGb: 0,
          totalGb: 15,
          color: fresh.color,
          badgeBg: `${fresh.color}24`,
          status: 'paused' as const,
          isPrimary: Boolean(fresh.isPrimary),
          scopes: ['Token expired — reconnect'],
          lastSynced: 'Sync paused',
          isLiveOAuth: true,
          breakdown: { docsGb: 0, photosGb: 0, videosGb: 0, vectorsGb: 0 },
        }
      }
    }),
  )

  const response = NextResponse.json({
    configured: true,
    redirectUri,
    accounts: publicAccounts,
  })

  if (cookieNeedsUpdate) {
    writeStoredGoogleAccounts(response, updatedAccounts)
  }

  return response
}
