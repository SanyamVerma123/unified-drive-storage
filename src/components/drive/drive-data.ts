export type GlassThemeId =
  | 'sunlit-amber'
  | 'crystal-sky'
  | 'rose-champagne'
  | 'nordic-mist'
  | 'obsidian-aurora'

export type FileKind = 'PDF' | 'Photos' | 'Vectors' | 'Notes' | 'Video'

export interface GlassThemeOption {
  id: GlassThemeId
  name: string
  subtitle: string
  previewClass: string
  dark?: boolean
}

export interface DriveAccount {
  id: string
  label: string
  email: string
  plan: string
  usedGb: number
  totalGb: number
  color: string
  badgeBg: string
  status: 'connected' | 'paused'
  isPrimary?: boolean
  isLiveOAuth?: boolean
  scopes: string[]
  lastSynced: string
  breakdown: {
    docsGb: number
    photosGb: number
    videosGb: number
    vectorsGb: number
  }
}

export interface DriveFolder {
  id: string
  parentId: string | null
  name: string
  accountId: string
  accent: 'pink' | 'purple' | 'blue' | 'peach' | 'emerald'
  collaborators: string[]
  sharedBy?: {
    name: string
    invitedAgo: string
    avatarBg: string
    initials: string
  }
  starred?: boolean
  updatedAgo: string
  previewTypes: FileKind[]
  externalId?: string
  webViewLink?: string
  isLiveGoogleItem?: boolean
}

export interface DriveFile {
  id: string
  folderId: string
  accountId: string
  name: string
  kind: FileKind
  mimeType?: string
  sizeMb: number
  sizeLabel: string
  uploadedAgo: string
  uploadedOrder?: number
  openedCount: number
  owner: string
  ownerInitials: string
  ownerColor: string
  starred?: boolean
  shared?: boolean
  summary: string
  noteBody?: string[]
  textContent?: string
  previewUrl?: string
  thumbnailUrl?: string
  webViewLink?: string
  externalId?: string
  isLiveGoogleItem?: boolean
  dimensions?: string
  pages?: number
  palette?: string[]
}

export interface UploadingItem {
  id: string
  name: string
  kind: FileKind
  sizeLabel: string
  sizeMb?: number
  accountEmail: string
  accountId?: string
  folderId?: string
  progress: number
  ringColor: 'orange' | 'purple'
  paused?: boolean
  isLive?: boolean
  mimeType?: string
  previewUrl?: string
  textContent?: string
}

export interface CollaboratorCard {
  id: string
  name: string
  role: string
  folderName: string
  folderId: string
  initials: string
  gradient: string
  accentDot: string
}

export const GLASS_THEMES: GlassThemeOption[] = [
  {
    id: 'sunlit-amber',
    name: 'Sunlit Cloudscape',
    subtitle: 'Warm amber & alabaster glass',
    previewClass: 'theme-preview-amber',
  },
  {
    id: 'crystal-sky',
    name: 'Crystal Daylight',
    subtitle: 'Alpine sky & pearl frost',
    previewClass: 'theme-preview-sky',
  },
  {
    id: 'rose-champagne',
    name: 'Rose Champagne',
    subtitle: 'Blush quartz & silk mist',
    previewClass: 'theme-preview-rose',
  },
  {
    id: 'nordic-mist',
    name: 'Glacier Mist',
    subtitle: 'Soft sage & seafoam glass',
    previewClass: 'theme-preview-mist',
  },
  {
    id: 'obsidian-aurora',
    name: 'Smoked Obsidian',
    subtitle: 'Deep twilight dark glass',
    previewClass: 'theme-preview-obsidian',
    dark: true,
  },
]

export const INITIAL_ACCOUNTS: DriveAccount[] = []

export const SUGGESTED_GOOGLE_ACCOUNTS: {
  label: string
  email: string
  plan: string
  usedGb: number
  totalGb: number
  color: string
}[] = []

export const INITIAL_FOLDERS: DriveFolder[] = []

export const INITIAL_FILES: DriveFile[] = []

export const INITIAL_UPLOADING: UploadingItem[] = []

export const COLLABORATORS: CollaboratorCard[] = []

export function countFolderItems(
  folderId: string,
  folders: DriveFolder[],
  files: DriveFile[],
  visited: Set<string> = new Set(),
): number {
  if (visited.has(folderId)) return 0
  visited.add(folderId)
  const directFiles = files.filter((f) => f.folderId === folderId).length
  const childFolders = folders.filter((f) => f.parentId === folderId)
  return (
    directFiles +
    childFolders.reduce(
      (sum, child) => sum + 1 + countFolderItems(child.id, folders, files, visited),
      0,
    )
  )
}

export function getFolderPath(folderId: string | null, folders: DriveFolder[]): DriveFolder[] {
  if (!folderId) return []
  const trail: DriveFolder[] = []
  const visited = new Set<string>()
  let cursor = folders.find((f) => f.id === folderId)
  while (cursor && !visited.has(cursor.id)) {
    visited.add(cursor.id)
    trail.unshift(cursor)
    cursor = cursor.parentId ? folders.find((f) => f.id === cursor?.parentId) : undefined
  }
  return trail
}

export function formatFileTitle(name: string): string {
  const trimmed = name.trim()
  const lastDot = trimmed.lastIndexOf('.')
  if (lastDot <= 0) return trimmed
  return trimmed.slice(0, lastDot)
}

export function getFileExtension(name: string): string {
  const trimmed = name.trim()
  const lastDot = trimmed.lastIndexOf('.')
  if (lastDot <= 0 || lastDot === trimmed.length - 1) return ''
  return trimmed.slice(lastDot + 1).toUpperCase()
}

export function sortFilesByRecency(files: DriveFile[]): DriveFile[] {
  return [...files].sort((a, b) => (b.uploadedOrder ?? 0) - (a.uploadedOrder ?? 0))
}

export function formatByteSize(bytes: number): { sizeMb: number; sizeLabel: string } {
  if (!bytes || Number.isNaN(bytes) || bytes <= 0) {
    return { sizeMb: 0.1, sizeLabel: '100 KB' }
  }
  const mb = bytes / (1024 * 1024)
  if (mb < 1) {
    return {
      sizeMb: Number(Math.max(0.01, mb).toFixed(2)),
      sizeLabel: `${Math.max(1, Math.round(bytes / 1024))} KB`,
    }
  }
  if (mb >= 1024) {
    return {
      sizeMb: Number(mb.toFixed(1)),
      sizeLabel: `${(mb / 1024).toFixed(2)} GB`,
    }
  }
  return {
    sizeMb: Number(mb.toFixed(1)),
    sizeLabel: `${mb.toFixed(1)} MB`,
  }
}

export function inferFileKindFromMeta(name: string, mimeType = ''): FileKind {
  const lower = name.toLowerCase()
  if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) return 'PDF'
  if (mimeType.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|m4v)$/i.test(lower)) {
    return 'Video'
  }
  if (mimeType === 'image/svg+xml' || /\.(svg|ai|eps|fig|sketch)$/i.test(lower)) {
    return 'Vectors'
  }
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|heic|tiff)$/i.test(lower)) {
    return 'Photos'
  }
  return 'Notes'
}

export type UniversalViewerFormat =
  | 'pdf'
  | 'image'
  | 'video'
  | 'audio'
  | 'spreadsheet'
  | 'slides'
  | 'code'
  | 'vector'
  | 'note'
  | 'binary'

export function detectViewerFormat(file: DriveFile): UniversalViewerFormat {
  const ext = getFileExtension(file.name).toLowerCase()
  const mime = (file.mimeType || '').toLowerCase()

  if (
    mime === 'application/pdf' ||
    mime === 'application/vnd.google-apps.document' ||
    mime === 'application/vnd.google-apps.presentation'
  ) {
    if (mime === 'application/vnd.google-apps.presentation') return 'slides'
    if (ext === 'pdf' || !mime.includes('document')) return 'pdf'
  }
  if (ext === 'pdf' || (file.kind === 'PDF' && !ext)) return 'pdf'
  if (
    ext === 'csv' ||
    ext === 'tsv' ||
    ext === 'xls' ||
    ext === 'xlsx' ||
    mime.includes('spreadsheet') ||
    mime === 'text/csv'
  ) {
    return 'spreadsheet'
  }
  if (ext === 'ppt' || ext === 'pptx' || ext === 'key' || mime.includes('presentation')) {
    return 'slides'
  }
  if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'flac', 'aac'].includes(ext)) {
    return 'audio'
  }
  if (
    file.kind === 'Video' ||
    mime.startsWith('video/') ||
    ['mp4', 'mov', 'webm', 'mkv', 'avi'].includes(ext)
  ) {
    return 'video'
  }
  if (
    [
      'json',
      'ts',
      'tsx',
      'js',
      'jsx',
      'py',
      'html',
      'css',
      'xml',
      'yml',
      'yaml',
      'sql',
      'sh',
    ].includes(ext) ||
    mime.includes('json') ||
    mime.includes('javascript')
  ) {
    return 'code'
  }
  if (file.kind === 'Vectors' || ext === 'svg' || mime === 'image/svg+xml') {
    return 'vector'
  }
  if (
    file.kind === 'Photos' ||
    mime.startsWith('image/') ||
    ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp'].includes(ext)
  ) {
    return 'image'
  }
  if (
    file.kind === 'Notes' ||
    mime.startsWith('text/') ||
    ['doc', 'docx', 'txt', 'md', 'rtf'].includes(ext)
  ) {
    return 'note'
  }
  return 'binary'
}

export function parseCsvPreview(text: string): string[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .slice(0, 50)
    .map((line) => {
      const cells: string[] = []
      let current = ''
      let inQuotes = false
      for (let i = 0; i < line.length; i += 1) {
        const ch = line[i]
        if (ch === '"') {
          inQuotes = !inQuotes
        } else if (ch === ',' && !inQuotes) {
          cells.push(current.trim())
          current = ''
        } else {
          current += ch
        }
      }
      cells.push(current.trim())
      return cells
    })
}
