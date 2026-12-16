export const ANDROID_APK_DOWNLOAD_URL =
  'https://github.com/SanyamVerma123/unified-drive-storage/releases/download/apk-latest/UnifiedDrive-mobile.apk'

export const ANDROID_APK_RELEASE_URL =
  'https://github.com/SanyamVerma123/unified-drive-storage/releases/tag/apk-latest'

export interface UnifiedNativeBridge {
  isAndroidApk?: () => boolean
  openAuthTab?: (url: string) => void
  openExternalUrl?: (url: string, fileName: string, mimeType: string) => void
  shareText?: (title: string, text: string, url: string) => void
  getPendingSharesCount?: () => number
  getPendingShareMeta?: (index: number) => string
  readPendingShareChunk?: (index: number, offset: number, length: number) => string
  clearPendingShares?: () => void
  consumeInitialDeepLink?: () => string
}

declare global {
  interface Window {
    UnifiedNative?: UnifiedNativeBridge
    Capacitor?: {
      isNativePlatform?: () => boolean
      getPlatform?: () => string
    }
  }
}

export function isNativeAndroidApp(): boolean {
  if (typeof window === 'undefined') return false
  if (window.UnifiedNative?.isAndroidApk?.()) return true
  try {
    return Boolean(window.Capacitor?.isNativePlatform?.())
  } catch {
    return false
  }
}

export function openGoogleAuthInMobile(authUrl: string): boolean {
  if (typeof window === 'undefined') return false
  const absoluteUrl = new URL(authUrl, window.location.origin).toString()
  if (window.UnifiedNative?.openAuthTab) {
    window.UnifiedNative.openAuthTab(absoluteUrl)
    return true
  }
  return false
}

export function openExternalUrlOnMobile(url: string, fileName: string, mimeType: string): boolean {
  if (typeof window === 'undefined') return false
  const absoluteUrl = new URL(url, window.location.origin).toString()
  if (window.UnifiedNative?.openExternalUrl) {
    window.UnifiedNative.openExternalUrl(absoluteUrl, fileName, mimeType || '*/*')
    return true
  }
  return false
}

export function shareLinkNatively(title: string, text: string, url: string): boolean {
  if (typeof window === 'undefined') return false
  if (window.UnifiedNative?.shareText) {
    window.UnifiedNative.shareText(title, text, url)
    return true
  }
  return false
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = window.atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

export async function readPendingAndroidSharedFiles(): Promise<File[]> {
  if (typeof window === 'undefined') return []
  const bridge = window.UnifiedNative
  if (
    !bridge?.getPendingSharesCount ||
    !bridge.getPendingShareMeta ||
    !bridge.readPendingShareChunk
  ) {
    return []
  }

  const count = bridge.getPendingSharesCount()
  if (!count || count <= 0) return []

  const results: File[] = []
  const CHUNK_SIZE = 512 * 1024 // 512 KB chunks stay well under Binder/JS bridge limits

  for (let i = 0; i < count; i += 1) {
    try {
      const rawMeta = bridge.getPendingShareMeta(i)
      const meta = JSON.parse(rawMeta) as { name?: string; mimeType?: string; size?: number }
      const totalSize = Number(meta.size ?? 0)
      const name = meta.name || `shared-item-${i + 1}`
      const mimeType = meta.mimeType || 'application/octet-stream'

      const parts: ArrayBuffer[] = []
      if (totalSize > 0) {
        let offset = 0
        while (offset < totalSize) {
          const b64 = bridge.readPendingShareChunk(i, offset, CHUNK_SIZE)
          if (!b64) break
          const chunk = base64ToUint8Array(b64)
          if (chunk.byteLength === 0) break
          parts.push(chunk.slice().buffer)
          offset += chunk.byteLength
        }
      } else {
        const b64 = bridge.readPendingShareChunk(i, 0, CHUNK_SIZE)
        if (b64) parts.push(base64ToUint8Array(b64).slice().buffer)
      }

      if (parts.length > 0) {
        results.push(new File(parts, name, { type: mimeType }))
      }
    } catch {
      // Skip malformed entry without dropping remaining shared files
    }
  }

  bridge.clearPendingShares?.()
  return results
}
