import { NextRequest, NextResponse } from 'next/server'
import {
  ensureFreshAccessToken,
  fetchGoogleDriveAbout,
  fetchGoogleDriveFiles,
  getGoogleRedirectUri,
  isGoogleOAuthConfigured,
  mapGoogleItemsForAccount,
  readStoredGoogleAccounts,
  writeStoredGoogleAccounts,
} from '@/lib/google-drive'

/**
 * Combined fast bootstrap endpoint: refreshes expiring tokens once and fetches
 * account storage quotas + live Drive folder/file listings in parallel, plus short-lived
 * access tokens so the client can upload/read directly against Google's edge POPs.
 */
export async function GET(request: NextRequest) {
  const configured = isGoogleOAuthConfigured()
  const redirectUri = getGoogleRedirectUri(request)

  if (!configured) {
    return NextResponse.json({
      configured: false,
      redirectUri,
      accounts: [],
      folders: [],
      files: [],
      directTokens: {},
    })
  }

  const stored = await readStoredGoogleAccounts()
  if (stored.length === 0) {
    return NextResponse.json({
      configured: true,
      redirectUri,
      accounts: [],
      folders: [],
      files: [],
      directTokens: {},
    })
  }

  let cookieNeedsUpdate = false
  const updatedStored = [...stored]
  const folders: Record<string, unknown>[] = []
  const files: Record<string, unknown>[] = []
  const directTokens: Record<string, { accessToken: string; expiresAt: number }> = {}

  const publicAccounts = await Promise.all(
    stored.map(async (acc, idx) => {
      const { account: fresh, refreshed } = await ensureFreshAccessToken(acc)
      if (refreshed) {
        updatedStored[idx] = fresh
        cookieNeedsUpdate = true
      }

      const [aboutRes, filesRes] = await Promise.allSettled([
        fetchGoogleDriveAbout(fresh.accessToken),
        fetchGoogleDriveFiles(fresh.accessToken),
      ])

      if (filesRes.status === 'fulfilled') {
        const mapped = mapGoogleItemsForAccount(filesRes.value, fresh, idx)
        folders.push(...mapped.folders)
        files.push(...mapped.files)
      }

      if (aboutRes.status === 'fulfilled') {
        const about = aboutRes.value
        directTokens[fresh.id] = {
          accessToken: fresh.accessToken,
          expiresAt: fresh.expiresAt,
        }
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
          scopes: ['App Files & Folders (drive.file)', 'Storage Quota', 'Direct Edge Sync'],
          lastSynced: 'Synced live',
          isLiveOAuth: true,
          breakdown: {
            docsGb: Number((about.quota.usedGb * 0.3).toFixed(1)),
            photosGb: Number((about.quota.usedGb * 0.35).toFixed(1)),
            videosGb: Number((about.quota.usedGb * 0.25).toFixed(1)),
            vectorsGb: Number((about.quota.usedGb * 0.1).toFixed(1)),
          },
        }
      }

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
    }),
  )

  const response = NextResponse.json({
    configured: true,
    redirectUri,
    accounts: publicAccounts,
    folders,
    files,
    directTokens,
  })
  response.headers.set('Cache-Control', 'private, max-age=10, stale-while-revalidate=30')

  if (cookieNeedsUpdate) {
    writeStoredGoogleAccounts(response, updatedStored)
  }

  return response
}
