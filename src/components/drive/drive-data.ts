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

export const INITIAL_ACCOUNTS: DriveAccount[] = [
  {
    id: 'acc-work',
    label: 'Emir Work Drive',
    email: 'emir.work@gmail.com',
    plan: 'Google Drive · Free 15 GB',
    usedGb: 11.4,
    totalGb: 15,
    color: '#d96b27',
    badgeBg: 'rgba(217, 107, 39, 0.14)',
    status: 'connected',
    isPrimary: true,
    scopes: ['Full Drive Read & Write', 'Folders & Metadata', 'Share Permissions'],
    lastSynced: 'Synced just now',
    breakdown: { docsGb: 3.6, photosGb: 4.1, videosGb: 2.3, vectorsGb: 1.4 },
  },
  {
    id: 'acc-studio',
    label: 'Pails Studio Drive',
    email: 'studio.pails@gmail.com',
    plan: 'Google One · 30 GB',
    usedGb: 18.2,
    totalGb: 30,
    color: '#3b82f6',
    badgeBg: 'rgba(59, 130, 246, 0.14)',
    status: 'connected',
    scopes: ['Full Drive Read & Write', 'Folders & Metadata', 'Share Permissions'],
    lastSynced: 'Synced 1m ago',
    breakdown: { docsGb: 4.2, photosGb: 6.4, videosGb: 4.8, vectorsGb: 2.8 },
  },
  {
    id: 'acc-vault',
    label: 'Creative Vault',
    email: 'emir.archive@gmail.com',
    plan: 'Google Drive · Free 15 GB',
    usedGb: 5.2,
    totalGb: 15,
    color: '#9333ea',
    badgeBg: 'rgba(147, 51, 234, 0.14)',
    status: 'connected',
    scopes: ['Full Drive Read & Write', 'Folders & Metadata'],
    lastSynced: 'Synced 4m ago',
    breakdown: { docsGb: 1.1, photosGb: 2.2, videosGb: 1.0, vectorsGb: 0.9 },
  },
]

export const SUGGESTED_GOOGLE_ACCOUNTS = [
  {
    label: 'Emir Media Production',
    email: 'emir.production@gmail.com',
    plan: 'Google One · 100 GB',
    usedGb: 14.5,
    totalGb: 100,
    color: '#0d9488',
  },
  {
    label: 'Personal Backup Gmail',
    email: 'emir.personal09@gmail.com',
    plan: 'Google Drive · Free 15 GB',
    usedGb: 2.1,
    totalGb: 15,
    color: '#ec4899',
  },
]

export const INITIAL_FOLDERS: DriveFolder[] = [
  // Root folders featured on Hero & Folders root
  {
    id: 'fld-stuffed',
    parentId: null,
    name: 'Stuffed',
    accountId: 'acc-work',
    accent: 'pink',
    collaborators: ['AL', 'NT', 'KS'],
    starred: true,
    updatedAgo: '3 mins ago',
    previewTypes: ['PDF', 'Photos', 'Notes'],
  },
  {
    id: 'fld-rebranding',
    parentId: null,
    name: 'Rebranding',
    accountId: 'acc-studio',
    accent: 'pink',
    collaborators: ['NT', 'OM'],
    starred: true,
    updatedAgo: '9 mins ago',
    previewTypes: ['Vectors', 'PDF', 'Photos'],
  },
  {
    id: 'fld-kenji',
    parentId: null,
    name: 'Kenji',
    accountId: 'acc-studio',
    accent: 'pink',
    collaborators: ['KS', 'AL', 'JP'],
    updatedAgo: '14 mins ago',
    previewTypes: ['Photos', 'Notes'],
  },
  {
    id: 'fld-travel',
    parentId: null,
    name: 'Travel Shoots',
    accountId: 'acc-vault',
    accent: 'purple',
    collaborators: ['DS', 'AL'],
    updatedAgo: '22 mins ago',
    previewTypes: ['Photos', 'Vectors'],
  },
  {
    id: 'fld-milestone',
    parentId: null,
    name: 'Milestone 2026',
    accountId: 'acc-work',
    accent: 'pink',
    collaborators: ['YT', 'DS', 'JP'],
    sharedBy: {
      name: 'Yoana Tika',
      invitedAgo: 'Invited 10 mins ago',
      avatarBg: '#c2410c',
      initials: 'YT',
    },
    starred: true,
    updatedAgo: '10 mins ago',
    previewTypes: ['PDF', 'Notes', 'Vectors'],
  },
  {
    id: 'fld-odama',
    parentId: null,
    name: 'Odama Workspace',
    accountId: 'acc-studio',
    accent: 'pink',
    collaborators: ['DS', 'NT'],
    sharedBy: {
      name: 'Darius Sina',
      invitedAgo: 'Invited 10 mins ago',
      avatarBg: '#475569',
      initials: 'DS',
    },
    updatedAgo: '10 mins ago',
    previewTypes: ['PDF', 'Vectors'],
  },
  {
    id: 'fld-makinca',
    parentId: null,
    name: 'Makinca Rebrand',
    accountId: 'acc-studio',
    accent: 'pink',
    collaborators: ['OM', 'AL'],
    sharedBy: {
      name: 'Octavius Maria',
      invitedAgo: 'Invited 12 mins ago',
      avatarBg: '#334155',
      initials: 'OM',
    },
    updatedAgo: '12 mins ago',
    previewTypes: ['Vectors', 'Photos'],
  },
  {
    id: 'fld-rnd',
    parentId: null,
    name: 'RnD Documents',
    accountId: 'acc-vault',
    accent: 'pink',
    collaborators: ['JP', 'KS'],
    sharedBy: {
      name: 'Jon Pablo',
      invitedAgo: 'Invited 15 mins ago',
      avatarBg: '#0f766e',
      initials: 'JP',
    },
    updatedAgo: '15 mins ago',
    previewTypes: ['Notes', 'PDF'],
  },

  // Nested Subfolders (Level 1 inside root folders — Google Drive drill-down!)
  {
    id: 'fld-stuffed-renders',
    parentId: 'fld-stuffed',
    name: '3D Plush Renders',
    accountId: 'acc-work',
    accent: 'blue',
    collaborators: ['AL', 'KS'],
    updatedAgo: '4 mins ago',
    previewTypes: ['Photos', 'Vectors'],
  },
  {
    id: 'fld-stuffed-packaging',
    parentId: 'fld-stuffed',
    name: 'Packaging Dielines',
    accountId: 'acc-work',
    accent: 'peach',
    collaborators: ['NT'],
    updatedAgo: '18 mins ago',
    previewTypes: ['PDF', 'Vectors'],
  },
  {
    id: 'fld-rebrand-logos',
    parentId: 'fld-rebranding',
    name: 'Identity & Wordmarks',
    accountId: 'acc-studio',
    accent: 'purple',
    collaborators: ['NT', 'OM'],
    updatedAgo: '7 mins ago',
    previewTypes: ['Vectors', 'Notes'],
  },
  {
    id: 'fld-rebrand-press',
    parentId: 'fld-rebranding',
    name: 'Launch Lookbooks',
    accountId: 'acc-studio',
    accent: 'blue',
    collaborators: ['AL', 'NT'],
    updatedAgo: '11 mins ago',
    previewTypes: ['Photos', 'PDF'],
  },
  {
    id: 'fld-kenji-portraits',
    parentId: 'fld-kenji',
    name: 'Tokyo Studio Selects',
    accountId: 'acc-studio',
    accent: 'blue',
    collaborators: ['KS'],
    updatedAgo: '25 mins ago',
    previewTypes: ['Photos'],
  },
  {
    id: 'fld-milestone-q3',
    parentId: 'fld-milestone',
    name: 'Q3 Roadmap Specs',
    accountId: 'acc-work',
    accent: 'emerald',
    collaborators: ['YT', 'DS'],
    updatedAgo: '8 mins ago',
    previewTypes: ['Notes', 'PDF'],
  },
]

export const INITIAL_FILES: DriveFile[] = [
  {
    id: 'fil-winterfell',
    folderId: 'fld-stuffed',
    accountId: 'acc-work',
    name: 'Winterfell Outtakes.pdf',
    kind: 'PDF',
    sizeMb: 2.8,
    sizeLabel: '2.8 MB',
    uploadedAgo: 'Uploaded 3 mins ago',
    uploadedOrder: 14,
    openedCount: 42,
    owner: 'Emir',
    ownerInitials: 'EM',
    ownerColor: '#d96b27',
    starred: true,
    summary: 'Annotated contact sheet and studio lighting setups for the winter editorial.',
    pages: 18,
  },
  {
    id: 'fil-riverrun',
    folderId: 'fld-rebranding',
    accountId: 'acc-studio',
    name: 'Riverrun Concept Art.png',
    kind: 'Photos',
    sizeMb: 6.4,
    sizeLabel: '6.4 MB',
    uploadedAgo: 'Uploaded 7 mins ago',
    uploadedOrder: 10,
    openedCount: 38,
    owner: 'Natasya',
    ownerInitials: 'NT',
    ownerColor: '#2563eb',
    starred: true,
    shared: true,
    dimensions: '3840 × 2400 px · 16-bit PNG',
    palette: ['#E89B6C', '#4B6B94', '#F5E6D8', '#222834'],
    summary: 'Key visual hero atmosphere painted for the Q3 brand refresh.',
  },
  {
    id: 'fil-vale',
    folderId: 'fld-kenji',
    accountId: 'acc-studio',
    name: 'Vale Promo Reel.pdf',
    kind: 'PDF',
    sizeMb: 4.1,
    sizeLabel: '4.1 MB',
    uploadedAgo: 'Uploaded 12 mins ago',
    uploadedOrder: 5,
    openedCount: 31,
    owner: 'Kanji Saga',
    ownerInitials: 'KS',
    ownerColor: '#4f46e5',
    pages: 12,
    summary: 'Storyboard frames, pacing timestamps, and voiceover script.',
  },
  {
    id: 'fil-storms-end',
    folderId: 'fld-stuffed',
    accountId: 'acc-work',
    name: "Storm's End Pitch Deck.png",
    kind: 'Photos',
    sizeMb: 3.6,
    sizeLabel: '3.6 MB',
    uploadedAgo: 'Uploaded 2 mins ago',
    uploadedOrder: 15,
    openedCount: 51,
    owner: 'Alyssia',
    ownerInitials: 'AL',
    ownerColor: '#be185d',
    dimensions: '2880 × 1800 px · Display P3',
    palette: ['#7393E5', '#F3B496', '#D8E3F8', '#1F2937'],
    summary: 'Cover keyframe render for investor presentation deck.',
  },
  {
    id: 'fil-highgarden',
    folderId: 'fld-rebrand-press',
    accountId: 'acc-studio',
    name: 'Highgarden Lookbook.pdf',
    kind: 'PDF',
    sizeMb: 8.2,
    sizeLabel: '8.2 MB',
    uploadedAgo: 'Uploaded 9 mins ago',
    uploadedOrder: 7,
    openedCount: 29,
    owner: 'Natasya',
    ownerInitials: 'NT',
    ownerColor: '#2563eb',
    starred: true,
    pages: 34,
    summary: 'Full seasonal editorial layout with typography pairings and print margins.',
  },
  {
    id: 'fil-casterly',
    folderId: 'fld-rebrand-logos',
    accountId: 'acc-studio',
    name: 'Casterly Rock Proposal.svg',
    kind: 'Vectors',
    sizeMb: 2.8,
    sizeLabel: '2.8 MB',
    uploadedAgo: 'Uploaded 4 mins ago',
    uploadedOrder: 13,
    openedCount: 35,
    owner: 'Octavius Maria',
    ownerInitials: 'OM',
    ownerColor: '#7c3aed',
    shared: true,
    summary: 'Master vector logotype grid, optical kerning guides, and monochrome marks.',
  },
  {
    id: 'fil-dorne',
    folderId: 'fld-travel',
    accountId: 'acc-vault',
    name: 'Dorne Location Scout.svg',
    kind: 'Vectors',
    sizeMb: 2.9,
    sizeLabel: '2.9 MB',
    uploadedAgo: 'Uploaded 6 mins ago',
    uploadedOrder: 11,
    openedCount: 27,
    owner: 'Emir',
    ownerInitials: 'EM',
    ownerColor: '#9333ea',
    summary: 'Sun-path vector overlay and camera rig positions across desert dunes.',
  },
  {
    id: 'fil-iron-islands',
    folderId: 'fld-travel',
    accountId: 'acc-vault',
    name: 'Iron Islands Rough Cut.svg',
    kind: 'Vectors',
    sizeMb: 5.4,
    sizeLabel: '5.4 MB',
    uploadedAgo: 'Uploaded 14 mins ago',
    uploadedOrder: 4,
    openedCount: 19,
    owner: 'Darius Sina',
    ownerInitials: 'DS',
    ownerColor: '#0f766e',
    summary: 'Title sequence motion vector curves and frame safe-zones.',
  },
  {
    id: 'fil-kings-landing',
    folderId: 'fld-milestone',
    accountId: 'acc-work',
    name: "King's Landing Edit.pdf",
    kind: 'PDF',
    sizeMb: 3.1,
    sizeLabel: '3.1 MB',
    uploadedAgo: 'Uploaded 11 mins ago',
    uploadedOrder: 6,
    openedCount: 33,
    owner: 'Yoana Tika',
    ownerInitials: 'YT',
    ownerColor: '#c2410c',
    shared: true,
    pages: 24,
    summary: 'Executive milestone review and cross-drive asset sign-off.',
  },
  // Notes & Nested subfolder files
  {
    id: 'fil-creative-note',
    folderId: 'fld-stuffed',
    accountId: 'acc-work',
    name: 'Studio Direction Notes.doc',
    kind: 'Notes',
    sizeMb: 0.4,
    sizeLabel: '420 KB',
    uploadedAgo: 'Uploaded 5 mins ago',
    uploadedOrder: 12,
    openedCount: 24,
    owner: 'Emir',
    ownerInitials: 'EM',
    ownerColor: '#d96b27',
    starred: true,
    summary: 'Live production notes synced with Google Docs.',
    noteBody: [
      '1. Keep hero product lighting warm (3400K key light + soft rim fill) to match the golden cloudscape palette.',
      '2. Store raw 16-bit PNG renders in Pails Studio Drive (30 GB pool) and final press PDFs in Emir Work Drive.',
      '3. Share final collector dielines with Alyssia and Kanji before Friday print lock.',
    ],
  },
  {
    id: 'fil-kuma-render',
    folderId: 'fld-stuffed-renders',
    accountId: 'acc-work',
    name: 'Kuma Turnaround Sheet.png',
    kind: 'Photos',
    sizeMb: 9.2,
    sizeLabel: '9.2 MB',
    uploadedAgo: 'Uploaded 8 mins ago',
    uploadedOrder: 9,
    openedCount: 22,
    owner: 'Alyssia',
    ownerInitials: 'AL',
    ownerColor: '#be185d',
    dimensions: '4096 × 2304 px · Octane Render',
    palette: ['#F4A28C', '#FCE8DE', '#5E4B56', '#9BB5E8'],
    summary: 'Front, three-quarter, and back plush shader turnaround with subsurface fuzz.',
  },
  {
    id: 'fil-shader-note',
    folderId: 'fld-stuffed-renders',
    accountId: 'acc-work',
    name: 'Fabric Shader Recipe.doc',
    kind: 'Notes',
    sizeMb: 0.3,
    sizeLabel: '310 KB',
    uploadedAgo: 'Uploaded 16 mins ago',
    uploadedOrder: 3,
    openedCount: 15,
    owner: 'Kanji Saga',
    ownerInitials: 'KS',
    ownerColor: '#4f46e5',
    summary: 'Micro-displacement weave settings and sheen roughness values.',
    noteBody: [
      '• Base Bouclé weave scale: 0.18mm with 0.42 sheen tint.',
      '• Seam ambient occlusion radius clamped to 1.5cm for crisp stitching.',
      '• Export beauty + crypto-material passes straight to Stuffed / 3D Plush Renders.',
    ],
  },
  {
    id: 'fil-box-dieline',
    folderId: 'fld-stuffed-packaging',
    accountId: 'acc-work',
    name: 'Collector Box Dieline.svg',
    kind: 'Vectors',
    sizeMb: 4.7,
    sizeLabel: '4.7 MB',
    uploadedAgo: 'Uploaded 19 mins ago',
    uploadedOrder: 2,
    openedCount: 18,
    owner: 'Natasya',
    ownerInitials: 'NT',
    ownerColor: '#2563eb',
    summary: 'Print-ready fold, bleed, and gold foil emboss vector layers.',
  },
  {
    id: 'fil-tokyo-portrait',
    folderId: 'fld-kenji-portraits',
    accountId: 'acc-studio',
    name: 'Shibuya Dusk Contact.png',
    kind: 'Photos',
    sizeMb: 7.8,
    sizeLabel: '7.8 MB',
    uploadedAgo: 'Uploaded 21 mins ago',
    uploadedOrder: 1,
    openedCount: 30,
    owner: 'Kanji Saga',
    ownerInitials: 'KS',
    ownerColor: '#4f46e5',
    dimensions: '4200 × 2800 px · Medium Format',
    palette: ['#E57A44', '#2A3B5C', '#E8D5C4', '#161922'],
    summary: 'Selected medium-format frames from the Shibuya rooftop session.',
  },
  {
    id: 'fil-q3-roadmap-note',
    folderId: 'fld-milestone-q3',
    accountId: 'acc-work',
    name: 'Q3 Storage & Launch Plan.doc',
    kind: 'Notes',
    sizeMb: 0.5,
    sizeLabel: '512 KB',
    uploadedAgo: 'Uploaded 8 mins ago',
    uploadedOrder: 8,
    openedCount: 28,
    owner: 'Yoana Tika',
    ownerInitials: 'YT',
    ownerColor: '#c2410c',
    shared: true,
    summary: 'Cross-team Drive pooling guidelines and milestone deliverables.',
    noteBody: [
      '• Combined Drive capacity currently stands at 60 GB across 3 linked Google accounts.',
      '• Heavy video & raw lookbook exports route automatically to studio.pails@gmail.com.',
      '• All stakeholders have read/write permission on shared milestone folders.',
    ],
  },
  // Right sidebar "Recently added" items from Reference Image 1
  {
    id: 'fil-doomsday',
    folderId: 'fld-milestone',
    accountId: 'acc-work',
    name: 'Operation Doomsday.pdf',
    kind: 'PDF',
    sizeMb: 2.8,
    sizeLabel: '2.8 MB',
    uploadedAgo: 'Uploaded 13 seconds ago',
    uploadedOrder: 19,
    openedCount: 14,
    owner: 'Emir',
    ownerInitials: 'EM',
    ownerColor: '#d96b27',
    pages: 9,
    summary: 'Final production run-of-show and contingency schedule.',
  },
  {
    id: 'fil-mayhem',
    folderId: 'fld-odama',
    accountId: 'acc-studio',
    name: 'Project Mayhem.png',
    kind: 'Photos',
    sizeMb: 2.8,
    sizeLabel: '2.8 MB',
    uploadedAgo: 'Uploaded 27 seconds ago',
    uploadedOrder: 18,
    openedCount: 19,
    owner: 'Darius Sina',
    ownerInitials: 'DS',
    ownerColor: '#475569',
    shared: true,
    dimensions: '3200 × 2000 px · sRGB',
    palette: ['#6E94E8', '#E9A985', '#F1F5F9', '#1E293B'],
    summary: 'Teaser key visual uploaded from shared Odama Workspace.',
  },
  {
    id: 'fil-ragnarok',
    folderId: 'fld-rnd',
    accountId: 'acc-vault',
    name: 'Ragnarok Paperwork.png',
    kind: 'Photos',
    sizeMb: 2.8,
    sizeLabel: '2.8 MB',
    uploadedAgo: 'Uploaded 41 seconds ago',
    uploadedOrder: 17,
    openedCount: 11,
    owner: 'Jon Pablo',
    ownerInitials: 'JP',
    ownerColor: '#0f766e',
    shared: true,
    dimensions: '2560 × 1600 px · Scan',
    palette: ['#82A3EC', '#CBD5E1', '#F8FAFC', '#334155'],
    summary: 'Signed talent release scans and studio clearance forms.',
  },
  {
    id: 'fil-serenity',
    folderId: 'fld-makinca',
    accountId: 'acc-studio',
    name: 'Serenity Blueprints.svg',
    kind: 'Vectors',
    sizeMb: 2.8,
    sizeLabel: '2.8 MB',
    uploadedAgo: 'Uploaded 58 seconds ago',
    uploadedOrder: 16,
    openedCount: 16,
    owner: 'Octavius Maria',
    ownerInitials: 'OM',
    ownerColor: '#7c3aed',
    shared: true,
    summary: 'Architectural exhibition booth vector elevation and lighting rig.',
  },
  {
    id: 'fil-aurora-reel',
    folderId: 'fld-rebrand-press',
    accountId: 'acc-studio',
    name: 'Brand Launch Reel.mp4',
    kind: 'Video',
    mimeType: 'video/mp4',
    sizeMb: 28.4,
    sizeLabel: '28.4 MB',
    uploadedAgo: 'Uploaded 1 min ago',
    uploadedOrder: 20,
    openedCount: 25,
    owner: 'Kanji Saga',
    ownerInitials: 'KS',
    ownerColor: '#4f46e5',
    shared: true,
    dimensions: '3840 × 2160 · 24 fps · 02:18',
    summary: 'Master 4K launch teaser exported from Studio Drive with stereo mix.',
  },
  {
    id: 'fil-budget-sheet',
    folderId: 'fld-milestone-q3',
    accountId: 'acc-work',
    name: 'Q3 Pool Allocation.csv',
    kind: 'Notes',
    mimeType: 'text/csv',
    sizeMb: 0.2,
    sizeLabel: '184 KB',
    uploadedAgo: 'Uploaded 4 mins ago',
    uploadedOrder: 21,
    openedCount: 17,
    owner: 'Yoana Tika',
    ownerInitials: 'YT',
    ownerColor: '#c2410c',
    summary: 'Cross-account storage allocation and bandwidth forecast across linked Drives.',
    textContent:
      'Drive Account,Plan,Used GB,Quota GB,Primary Role\nemir.work@gmail.com,Free 15 GB,11.4,15,Docs & Contracts\nstudio.pails@gmail.com,Google One 30 GB,18.2,30,4K Video & Renders\nemir.archive@gmail.com,Free 15 GB,5.2,15,Vector Archive',
  },
]

export const INITIAL_UPLOADING: UploadingItem[] = [
  {
    id: 'up-odama',
    name: 'Early Brief Odama.pdf',
    kind: 'PDF',
    sizeLabel: '2.8 MB',
    accountEmail: 'studio.pails@gmail.com',
    progress: 38,
    ringColor: 'orange',
  },
  {
    id: 'up-natsu',
    name: 'Natsu Katsu Shot.png',
    kind: 'Photos',
    sizeLabel: '2.8 MB',
    accountEmail: 'emir.work@gmail.com',
    progress: 68,
    ringColor: 'purple',
  },
]

export const COLLABORATORS: CollaboratorCard[] = [
  {
    id: 'col-alyssia',
    name: 'Alyssia',
    role: 'Art Director',
    folderName: 'Stuffed',
    folderId: 'fld-stuffed',
    initials: 'AL',
    gradient: 'from-[#e08b67] via-[#c96a4b] to-[#8c4332]',
    accentDot: '#ec4899',
  },
  {
    id: 'col-natasya',
    name: 'Natasya',
    role: 'Brand Lead',
    folderName: 'Rebranding',
    folderId: 'fld-rebranding',
    initials: 'NT',
    gradient: 'from-[#8fa8c8] via-[#607b9f] to-[#364966]',
    accentDot: '#ec4899',
  },
  {
    id: 'col-kanji',
    name: 'Kanji Saga',
    role: '3D & Motion',
    folderName: 'Kenji',
    folderId: 'fld-kenji',
    initials: 'KS',
    gradient: 'from-[#6b7280] via-[#4b5563] to-[#1f2937]',
    accentDot: '#ec4899',
  },
]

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
