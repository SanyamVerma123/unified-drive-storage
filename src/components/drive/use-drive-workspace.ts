'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  countFolderItems,
  detectViewerFormat,
  formatByteSize,
  getFolderPath,
  inferFileKindFromMeta,
  INITIAL_ACCOUNTS,
  INITIAL_FILES,
  INITIAL_FOLDERS,
  INITIAL_UPLOADING,
  sortFilesByRecency,
  type DriveAccount,
  type DriveFile,
  type DriveFolder,
  type FileKind,
  type GlassThemeId,
  type UploadingItem,
} from './drive-data'
import {
  getValidDirectToken,
  resumeGoogleResumableUpload,
  runWithConcurrency,
  uploadDirectToGoogleDrive,
  type DirectAccountToken,
} from './fast-drive-client'
import { readPendingAndroidSharedFiles } from './mobile-bridge'
import {
  extractShareTokenFromInput,
  readSharedInbox,
  removeFromSharedInbox,
  SHARED_INBOX_EVENT,
  type SharedInboxEntry,
} from './shared-inbox'
import { computeStorageTotals } from './storage-views'
import {
  listPendingUploads,
  removePendingUpload,
  savePendingUpload,
  updatePendingUploadState,
  type PersistedUploadRecord,
} from './upload-queue-store'

export type NavTab = 'Library' | 'Folders' | 'Storage' | 'Shared' | 'Starred' | 'Settings'
export type HomeFileCategory = 'All files' | FileKind
export type HomeSortOption = 'opened' | 'recent' | 'size'
export type PoolMode = 'unified' | 'split'

export function useDriveWorkspace() {
  // Navigation & folder drill-down state
  const [activeTab, setActiveTab] = useState<NavTab>('Library')
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null)
  const [accountFilter, setAccountFilter] = useState<string>('all')
  const [poolMode, setPoolMode] = useState<PoolMode>('unified')

  // Profile & Glassmorphism Studio state
  const [glassTheme, setGlassTheme] = useState<GlassThemeId>('sunlit-amber')
  const [previewTheme, setPreviewTheme] = useState<GlassThemeId | null>(null)
  const [userName, setUserName] = useState('Workspace')
  const [userHandle, setUserHandle] = useState('Not connected')
  const [userRole, setUserRole] = useState('Unified Bucket')
  const [avatarGradient, setAvatarGradient] = useState('from-[#ea580c] to-[#f59e0b]')

  // Multi-Account Google Drive & Workspace Records
  const [accounts, setAccounts] = useState<DriveAccount[]>(INITIAL_ACCOUNTS)
  const [folders, setFolders] = useState<DriveFolder[]>(INITIAL_FOLDERS)
  const [files, setFiles] = useState<DriveFile[]>(INITIAL_FILES)
  const [uploads, setUploads] = useState<UploadingItem[]>(INITIAL_UPLOADING)

  // Filters, search, popovers & modals
  const [fileCategory, setFileCategory] = useState<HomeFileCategory>('All files')
  const [sortBy, setSortBy] = useState<HomeSortOption>('opened')
  const [searchQuery, setSearchQuery] = useState('')
  const [showAllHomeFiles, setShowAllHomeFiles] = useState(false)
  const [heroMenuOpen, setHeroMenuOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [hasUnreadNotifications, setHasUnreadNotifications] = useState(false)
  const [profileModalOpen, setProfileModalOpen] = useState(false)
  const [connectModalOpen, setConnectModalOpen] = useState(false)
  const [createModalMode, setCreateModalMode] = useState<'folder' | 'file' | null>(null)
  const [previewFileId, setPreviewFileId] = useState<string | null>(null)
  const [shareTarget, setShareTarget] = useState<{
    kind: 'folder' | 'file'
    accountId: string
    externalId?: string
    name: string
  } | null>(null)
  const [toastMessage, setToastMessage] = useState<string | null>(null)
  const [googleOAuthConfigured, setGoogleOAuthConfigured] = useState(false)
  const [directTokens, setDirectTokens] = useState<Record<string, DirectAccountToken>>({})
  const [sharedInbox, setSharedInbox] = useState<SharedInboxEntry[]>([])
  const [activeSharedToken, setActiveSharedToken] = useState<string | null>(null)

  const toastTimerRef = useRef<number | null>(null)
  const completedUploadIdsRef = useRef<Set<string>>(new Set())
  const activeUploadXhrsRef = useRef<Map<string, XMLHttpRequest>>(new Map())
  const resumedQueueRef = useRef<boolean>(false)

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
      toastTimerRef.current = null
    }
    setToastMessage(null)
  }, [])

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current)
    }
    setToastMessage(msg)
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null)
      toastTimerRef.current = null
    }, 3600)
  }, [])

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current)
      }
    }
  }, [])

  // Prevent accidental page refresh/close while an upload stream is actively transmitting
  useEffect(() => {
    const hasRunningLive = uploads.some((u) => u.isLive && !u.paused)
    if (!hasRunningLive) return
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [uploads])

  // Single-request parallel Google Workspace sync (replaces sequential status -> files waterfall)
  const syncLiveGoogleWorkspace = useCallback(async () => {
    try {
      const res = await fetch('/api/google/workspace', { cache: 'no-store' })
      if (!res.ok) return
      const data = (await res.json()) as {
        configured?: boolean
        accounts?: DriveAccount[]
        folders?: DriveFolder[]
        files?: DriveFile[]
        directTokens?: Record<string, DirectAccountToken>
      }
      setGoogleOAuthConfigured(Boolean(data.configured))
      if (data.directTokens) {
        setDirectTokens(data.directTokens)
      }

      const liveAccounts = data.accounts ?? []
      if (liveAccounts.length === 0) return

      const nextFolders = data.folders ?? []
      const nextFiles = data.files ?? []

      // Populate workspace with the user's real live Google Drive pool
      setAccounts(liveAccounts)
      setFolders(nextFolders)
      setFiles(nextFiles)
      setHasUnreadNotifications(true)

      try {
        window.sessionStorage.setItem(
          'pails_workspace_cache_v1',
          JSON.stringify({
            accounts: liveAccounts,
            folders: nextFolders,
            files: nextFiles,
          }),
        )
      } catch {
        // Ignore sessionStorage quota issues
      }

      const primary = liveAccounts.find((a) => a.isPrimary) ?? liveAccounts[0]
      if (primary) {
        setUserName((prev) => (prev === 'Workspace' ? primary.label.replace(/ Drive$/i, '') : prev))
        setUserHandle((prev) => (prev === 'Not connected' ? primary.email : prev))
      }

      return {
        accounts: liveAccounts,
        files: nextFiles,
        directTokens: data.directTokens ?? {},
      }
    } catch {
      // Keep cached/local workspace intact if network request fails
      return undefined
    }
  }, [])

  const executeSingleLiveUpload = useCallback(
    async ({
      upId,
      blob,
      fileName,
      mimeType,
      sizeBytes,
      targetAccount,
      resolvedFolderId,
      targetFolderExternalId,
      existingUploadUrl,
      tokensMap,
    }: {
      upId: string
      blob: Blob
      fileName: string
      mimeType: string
      sizeBytes: number
      targetAccount: DriveAccount
      resolvedFolderId: string
      targetFolderExternalId?: string
      existingUploadUrl?: string
      tokensMap?: Record<string, DirectAccountToken>
    }) => {
      let lastSavedPct = -1
      const updateProgress = (pct: number) => {
        setUploads((prev) =>
          prev.map((u) => (u.id === upId ? { ...u, progress: pct, paused: false } : u)),
        )
        if (pct >= lastSavedPct + 8 || pct >= 99) {
          lastSavedPct = pct
          void updatePendingUploadState(upId, { progress: pct })
        }
      }

      const saveSessionUrl = (uploadUrl: string) => {
        void updatePendingUploadState(upId, { uploadUrl })
      }

      const appendUploadedOptimistically = (created?: {
        id: string
        name?: string
        mimeType?: string
        webViewLink?: string
      }) => {
        if (!created?.id) return
        const { sizeMb, sizeLabel } = formatByteSize(sizeBytes)
        const kind = inferFileKindFromMeta(fileName, mimeType)
        const resolvedMime = created.mimeType || mimeType || 'application/octet-stream'
        const localObjectUrl = sizeBytes <= 25 * 1024 * 1024 ? URL.createObjectURL(blob) : undefined
        const contentProxyUrl = `/api/google/content?accountId=${encodeURIComponent(targetAccount.id)}&fileId=${encodeURIComponent(created.id)}&mimeType=${encodeURIComponent(resolvedMime)}&name=${encodeURIComponent(created.name || fileName)}`

        const optimisticRecord: DriveFile = {
          id: `gfil-${targetAccount.id}-${created.id}`,
          externalId: created.id,
          folderId: targetFolderExternalId ? resolvedFolderId : `root-${targetAccount.id}`,
          accountId: targetAccount.id,
          name: created.name || fileName,
          kind,
          mimeType: resolvedMime,
          sizeMb,
          sizeLabel,
          uploadedAgo: 'Just now',
          uploadedOrder: Date.now(),
          openedCount: 1,
          owner: targetAccount.label,
          ownerInitials: targetAccount.label.slice(0, 2).toUpperCase(),
          ownerColor: targetAccount.color,
          starred: false,
          shared: false,
          summary: `Synced live from ${targetAccount.email} (${resolvedMime})`,
          previewUrl: localObjectUrl || contentProxyUrl,
          thumbnailUrl:
            kind === 'Photos' || kind === 'Video' || kind === 'PDF'
              ? localObjectUrl || `${contentProxyUrl}&thumb=1`
              : undefined,
          webViewLink: created.webViewLink,
          isLiveGoogleItem: true,
        }
        setFiles((prev) => {
          const withoutDup = prev.filter((item) => item.id !== optimisticRecord.id)
          return [optimisticRecord, ...withoutDup]
        })
      }

      const finishSuccess = (
        created?: {
          id: string
          name?: string
          mimeType?: string
          webViewLink?: string
        } | null,
      ) => {
        void removePendingUpload(upId)
        setUploads((prev) => prev.filter((u) => u.id !== upId))
        if (created) appendUploadedOptimistically(created)
        showToast(
          poolMode === 'unified'
            ? `Uploaded "${fileName}" to Unified Bucket`
            : `Uploaded "${fileName}" directly to ${targetAccount.email}`,
        )
      }

      try {
        // 0. If recovering an interrupted resumable session after page refresh, query Google's byte offset first
        if (existingUploadUrl) {
          try {
            const resumed = await resumeGoogleResumableUpload({
              file: blob,
              uploadUrl: existingUploadUrl,
              onProgress: updateProgress,
              onXhr: (xhr) => activeUploadXhrsRef.current.set(upId, xhr),
            })
            finishSuccess(resumed)
            return
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') throw err
            // Resumable session expired or unavailable; fall through cleanly to fresh transfer
          }
        }

        // 1. Direct browser -> Google Edge using short-lived session token (0 Vercel hops)
        const directAccessToken = getValidDirectToken(tokensMap ?? directTokens, targetAccount.id)
        if (directAccessToken) {
          try {
            const created = await uploadDirectToGoogleDrive({
              file: blob,
              fileName,
              accessToken: directAccessToken,
              parentExternalId: targetFolderExternalId,
              onProgress: updateProgress,
              onXhr: (xhr) => activeUploadXhrsRef.current.set(upId, xhr),
              onSessionUrl: saveSessionUrl,
            })
            finishSuccess(created)
            return
          } catch (err) {
            if (err instanceof DOMException && err.name === 'AbortError') throw err
            updateProgress(0)
          }
        }

        // 2. Fallback: Server-minted Resumable CORS upload directly to Google
        const sessionRes = await fetch('/api/google/upload/session', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: fileName,
            mimeType,
            size: sizeBytes,
            accountId: targetAccount.id,
            parentExternalId: targetFolderExternalId,
          }),
        })

        if (sessionRes.ok) {
          const { uploadUrl } = (await sessionRes.json()) as { uploadUrl?: string }
          if (uploadUrl) {
            saveSessionUrl(uploadUrl)
            const created = await new Promise<{
              id: string
              name?: string
              mimeType?: string
              webViewLink?: string
            } | null>((resolve, reject) => {
              const xhr = new XMLHttpRequest()
              activeUploadXhrsRef.current.set(upId, xhr)
              xhr.open('PUT', uploadUrl)
              xhr.setRequestHeader('Content-Type', mimeType)
              xhr.upload.onprogress = (ev) => {
                if (ev.lengthComputable) {
                  updateProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)))
                }
              }
              xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                  try {
                    resolve(JSON.parse(xhr.responseText))
                  } catch {
                    resolve(null)
                  }
                } else {
                  reject(new Error(`HTTP ${xhr.status}`))
                }
              }
              xhr.onabort = () => reject(new DOMException('Upload aborted', 'AbortError'))
              xhr.onerror = () => reject(new Error('Direct CORS upload failed'))
              xhr.send(blob)
            })
            finishSuccess(created)
            return
          }
        }

        // 3. Final fallback: Server multipart upload via XHR for real byte progress
        const form = new FormData()
        form.append('file', blob, fileName)
        form.append('accountId', targetAccount.id)
        if (targetFolderExternalId) {
          form.append('parentExternalId', targetFolderExternalId)
        }
        const resJson = await new Promise<{
          file?: { id: string; name?: string; mimeType?: string; webViewLink?: string }
        }>((resolve, reject) => {
          const xhr = new XMLHttpRequest()
          activeUploadXhrsRef.current.set(upId, xhr)
          xhr.open('POST', '/api/google/upload')
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              updateProgress(Math.min(99, Math.round((ev.loaded / ev.total) * 100)))
            }
          }
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              try {
                resolve(JSON.parse(xhr.responseText))
              } catch {
                resolve({})
              }
            } else {
              reject(new Error(`HTTP ${xhr.status}`))
            }
          }
          xhr.onabort = () => reject(new DOMException('Upload aborted', 'AbortError'))
          xhr.onerror = () => reject(new Error('Server multipart upload failed'))
          xhr.send(form)
        })
        finishSuccess(resJson.file)
      } catch (err) {
        void removePendingUpload(upId)
        setUploads((prev) => prev.filter((u) => u.id !== upId))
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          showToast(`Failed to upload "${fileName}"`)
        }
      } finally {
        activeUploadXhrsRef.current.delete(upId)
      }
    },
    [directTokens, poolMode, showToast],
  )

  useEffect(() => {
    try {
      const savedMode = window.localStorage.getItem('pails_pool_mode')
      if (savedMode === 'unified' || savedMode === 'split') {
        setPoolMode(savedMode)
      }
      // Instant stale-while-revalidate hydrate so folders & files appear immediately
      const cachedRaw = window.sessionStorage.getItem('pails_workspace_cache_v1')
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as {
          accounts?: DriveAccount[]
          folders?: DriveFolder[]
          files?: DriveFile[]
        }
        if (cached.accounts?.length) setAccounts(cached.accounts)
        if (cached.folders?.length) setFolders(cached.folders)
        if (cached.files?.length) setFiles(cached.files)
      }
    } catch {
      // ignore storage access issues
    }

    // Hydrate persisted uploads from IndexedDB immediately so refreshing mid-upload keeps the queue visible
    void listPendingUploads().then((persisted) => {
      if (persisted.length === 0) return
      const restoredItems: UploadingItem[] = persisted.map((rec) => ({
        id: rec.id,
        name: rec.name,
        kind: rec.kind,
        sizeLabel: rec.sizeLabel,
        sizeMb: rec.sizeMb,
        accountEmail: rec.accountEmail,
        accountId: rec.accountId,
        folderId: rec.folderId,
        progress: rec.progress,
        ringColor: rec.ringColor,
        paused: !rec.file,
        isLive: true,
        mimeType: rec.mimeType,
      }))
      setUploads((prev) => {
        const ids = new Set(restoredItems.map((r) => r.id))
        return [...restoredItems, ...prev.filter((p) => !ids.has(p.id))]
      })
    })

    void syncLiveGoogleWorkspace().then(async (syncResult) => {
      if (!syncResult || resumedQueueRef.current) return
      resumedQueueRef.current = true
      const pending = await listPendingUploads()
      if (pending.length === 0) return

      const resumableList: PersistedUploadRecord[] = []
      for (const rec of pending) {
        const alreadySynced =
          !rec.uploadUrl &&
          syncResult.files.some(
            (f) =>
              f.name === rec.name &&
              Math.abs((f.sizeMb || 0) - rec.sizeMb) < 0.08 &&
              (f.uploadedAgo === 'Just now' || f.uploadedAgo === '1m ago'),
          )
        if (alreadySynced) {
          void removePendingUpload(rec.id)
          setUploads((prev) => prev.filter((u) => u.id !== rec.id))
        } else if (rec.file) {
          resumableList.push(rec)
        }
      }

      if (resumableList.length > 0) {
        showToast(
          `Resuming ${resumableList.length} interrupted upload${resumableList.length === 1 ? '' : 's'}...`,
        )
        await runWithConcurrency(resumableList, 3, async (rec) => {
          const targetAcc =
            syncResult.accounts.find((a) => a.id === rec.accountId) ??
            syncResult.accounts.find((a) => a.status === 'connected') ??
            syncResult.accounts[0]
          if (!targetAcc || !rec.file) return
          await executeSingleLiveUpload({
            upId: rec.id,
            blob: rec.file,
            fileName: rec.name,
            mimeType: rec.mimeType,
            sizeBytes: rec.sizeBytes,
            targetAccount: targetAcc,
            resolvedFolderId: rec.folderId,
            targetFolderExternalId: rec.targetFolderExternalId,
            existingUploadUrl: rec.uploadUrl,
            tokensMap: syncResult.directTokens,
          })
        })
        void syncLiveGoogleWorkspace()
      }
    })
    const params = new URLSearchParams(window.location.search)
    const connectedEmail = params.get('connected')
    const oauthError = params.get('oauth_error')
    if (connectedEmail) {
      showToast(`Connected live Google Drive: ${connectedEmail}`)
      window.history.replaceState({}, '', window.location.pathname)
    } else if (oauthError) {
      showToast(`Google sign-in did not complete (${oauthError})`)
      window.history.replaceState({}, '', window.location.pathname)
    }
  }, [showToast, syncLiveGoogleWorkspace])

  // Local offline-only upload simulator (strictly excludes live Google OAuth transfers)
  useEffect(() => {
    const hasActive = uploads.some(
      (u) => !u.isLive && !u.id.startsWith('up-live-') && !u.paused && u.progress < 100,
    )
    if (!hasActive) return

    const timer = window.setInterval(() => {
      const finishedBatch: UploadingItem[] = []
      setUploads((prev) => {
        const next: UploadingItem[] = []
        for (const item of prev) {
          if (item.isLive || item.id.startsWith('up-live-') || item.paused) {
            next.push(item)
            continue
          }
          const bumped = Math.min(100, item.progress + 12)
          if (bumped >= 100) {
            if (!completedUploadIdsRef.current.has(item.id)) {
              completedUploadIdsRef.current.add(item.id)
              finishedBatch.push(item)
            }
          } else {
            next.push({ ...item, progress: bumped })
          }
        }
        return next
      })

      if (finishedBatch.length > 0) {
        window.setTimeout(() => {
          setFiles((prevFiles) => {
            let maxOrder = prevFiles.reduce((m, f) => Math.max(m, f.uploadedOrder ?? 0), 0)
            const added: DriveFile[] = finishedBatch.map((item) => {
              maxOrder += 1
              const targetAcc =
                accounts.find((a) => a.id === item.accountId || a.email === item.accountEmail) ??
                accounts[0]
              return {
                id: `fil-${item.id}`,
                folderId: item.folderId || folders[0]?.id || 'fld-stuffed',
                accountId: targetAcc?.id ?? 'acc-work',
                name: item.name,
                kind: item.kind,
                mimeType: item.mimeType,
                sizeMb: item.sizeMb ?? 2.8,
                sizeLabel: item.sizeLabel,
                uploadedAgo: 'Uploaded just now',
                uploadedOrder: maxOrder,
                openedCount: 1,
                owner: userName,
                ownerInitials: (userName.trim()[0] ?? 'E').toUpperCase(),
                ownerColor: targetAcc?.color ?? '#d96b27',
                previewUrl: item.previewUrl,
                textContent: item.textContent,
                summary: `Uploaded to ${item.accountEmail} via Pails unified pool.`,
              }
            })
            return [...added, ...prevFiles]
          })

          setAccounts((prevAccs) =>
            prevAccs.map((acc) => {
              const matching = finishedBatch.filter(
                (item) => item.accountId === acc.id || item.accountEmail === acc.email,
              )
              if (matching.length === 0) return acc
              const addedGb = matching.reduce((sum, item) => sum + (item.sizeMb ?? 2.8) / 1024, 0)
              return {
                ...acc,
                usedGb: Number(Math.min(acc.totalGb, acc.usedGb + addedGb).toFixed(2)),
                lastSynced: 'Synced just now',
              }
            }),
          )

          showToast(
            finishedBatch.length === 1
              ? `Uploaded "${finishedBatch[0].name}" to Drive`
              : `Uploaded ${finishedBatch.length} files to Drive`,
          )
        }, 0)
      }
    }, 280)

    return () => window.clearInterval(timer)
  }, [uploads, accounts, folders, userName, showToast])

  const effectiveTheme = previewTheme ?? glassTheme
  const storageTotals = useMemo(() => computeStorageTotals(accounts), [accounts])
  const firstName = userName.trim().split(/\s+/)[0] || 'there'

  const heroFolders = useMemo(
    () => folders.filter((f) => f.parentId === null).slice(0, 5),
    [folders],
  )

  const sharedFolders = useMemo(() => folders.filter((f) => Boolean(f.sharedBy)), [folders])
  const sharedFiles = useMemo(() => files.filter((f) => Boolean(f.shared)), [files])
  const starredFolders = useMemo(() => folders.filter((f) => Boolean(f.starred)), [folders])
  const starredFiles = useMemo(() => files.filter((f) => Boolean(f.starred)), [files])

  const getFolderTotalCount = useCallback(
    (folderId: string) => countFolderItems(folderId, folders, files),
    [folders, files],
  )

  const filteredHomeFiles = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    const list = files.filter((file) => {
      const matchesType = fileCategory === 'All files' || file.kind === fileCategory
      const matchesQuery =
        !q || file.name.toLowerCase().includes(q) || file.owner.toLowerCase().includes(q)
      return matchesType && matchesQuery
    })
    if (sortBy === 'size') return [...list].sort((a, b) => b.sizeMb - a.sizeMb)
    if (sortBy === 'recent') return sortFilesByRecency(list)
    return [...list].sort((a, b) => b.openedCount - a.openedCount)
  }, [files, fileCategory, searchQuery, sortBy])

  const searchedFolders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return []
    return folders.filter((f) => f.name.toLowerCase().includes(q))
  }, [folders, searchQuery])

  const recentlyAddedFiles = useMemo(() => sortFilesByRecency(files).slice(0, 4), [files])

  const previewFile = useMemo(
    () => files.find((f) => f.id === previewFileId) ?? null,
    [files, previewFileId],
  )

  const previewFolderPath = useMemo(
    () => (previewFile ? getFolderPath(previewFile.folderId, folders) : []),
    [previewFile, folders],
  )

  const previewMediaSiblings = useMemo(() => {
    if (!previewFile) return []
    const isRoot =
      previewFile.folderId === 'unified-root' || previewFile.folderId.startsWith('root-')
    return files.filter((f) => {
      const sameDir = isRoot
        ? f.folderId === 'unified-root' || f.folderId.startsWith('root-')
        : f.folderId === previewFile.folderId
      if (!sameDir) return false
      const fmt = detectViewerFormat(f)
      return fmt === 'image' || fmt === 'video'
    })
  }, [files, previewFile])

  const navigateToTab = useCallback((tab: NavTab) => {
    setActiveTab(tab)
    setHeroMenuOpen(false)
    setNotificationsOpen(false)
    if (tab === 'Library') {
      setCurrentFolderId(null)
    } else if (tab === 'Folders') {
      setCurrentFolderId(null)
      setAccountFilter('all')
    }
  }, [])

  const openFolderInExplorer = useCallback((folderId: string | null) => {
    setCurrentFolderId(folderId)
    setActiveTab('Folders')
    setHeroMenuOpen(false)
    setNotificationsOpen(false)
  }, [])

  const handleOpenFolderByAccount = useCallback((accId: string) => {
    setAccountFilter(accId)
    setCurrentFolderId(null)
    setActiveTab('Folders')
  }, [])

  const handleSearchChange = useCallback(
    (nextQuery: string) => {
      setSearchQuery(nextQuery)
      setShowAllHomeFiles(false)
      if (activeTab !== 'Library' && activeTab !== 'Folders') {
        setActiveTab('Library')
        setCurrentFolderId(null)
      }
    },
    [activeTab],
  )

  const handleSelectCategory = useCallback((category: HomeFileCategory) => {
    setFileCategory(category)
    setShowAllHomeFiles(false)
  }, [])

  const handleClearHomeFilters = useCallback(() => {
    setSearchQuery('')
    setFileCategory('All files')
    setShowAllHomeFiles(false)
  }, [])

  const handleToggleStarFile = useCallback(
    (fileId: string) => {
      const target = files.find((f) => f.id === fileId)
      const nextStarred = !target?.starred
      setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, starred: nextStarred } : f)))
      if (target?.isLiveGoogleItem && target.externalId) {
        void fetch('/api/google/files', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountId: target.accountId,
            externalId: target.externalId,
            starred: nextStarred,
          }),
        })
      }
    },
    [files],
  )

  const handleToggleStarFolder = useCallback(
    (folderId: string) => {
      const target = folders.find((fld) => fld.id === folderId)
      const nextStarred = !target?.starred
      setFolders((prev) =>
        prev.map((fld) => (fld.id === folderId ? { ...fld, starred: nextStarred } : fld)),
      )
      if (target?.isLiveGoogleItem && target.externalId) {
        void fetch('/api/google/files', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountId: target.accountId,
            externalId: target.externalId,
            starred: nextStarred,
          }),
        })
      }
    },
    [folders],
  )

  const handleRenameFile = useCallback(
    (fileId: string, nextName: string) => {
      const clean = nextName.trim()
      if (!clean) return
      const target = files.find((f) => f.id === fileId)
      setFiles((prev) => prev.map((f) => (f.id === fileId ? { ...f, name: clean } : f)))
      if (target?.isLiveGoogleItem && target.externalId) {
        void fetch('/api/google/files', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountId: target.accountId,
            externalId: target.externalId,
            name: clean,
          }),
        })
      }
      showToast(`Renamed file to "${clean}"`)
    },
    [files, showToast],
  )

  const handleDeleteFile = useCallback(
    (fileId: string) => {
      const target = files.find((f) => f.id === fileId)
      if (!target) return

      if (target.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl)
      }

      setFiles((prev) => prev.filter((f) => f.id !== fileId))
      if (previewFileId === fileId) {
        setPreviewFileId(null)
      }

      const freedGb = target.sizeMb / 1024
      setAccounts((prev) =>
        prev.map((acc) =>
          acc.id === target.accountId
            ? { ...acc, usedGb: Number(Math.max(0, acc.usedGb - freedGb).toFixed(2)) }
            : acc,
        ),
      )

      if (target.isLiveGoogleItem && target.externalId) {
        void fetch(
          `/api/google/files?accountId=${encodeURIComponent(target.accountId)}&externalId=${encodeURIComponent(target.externalId)}`,
          { method: 'DELETE' },
        )
      }

      showToast(`Deleted "${target.name}"`)
    },
    [files, previewFileId, showToast],
  )

  const handleDeleteFolder = useCallback(
    (folderId: string) => {
      const target = folders.find((f) => f.id === folderId)
      if (!target) return

      const idsToDelete = new Set<string>([folderId])
      let added = true
      while (added) {
        added = false
        for (const fld of folders) {
          if (fld.parentId && idsToDelete.has(fld.parentId) && !idsToDelete.has(fld.id)) {
            idsToDelete.add(fld.id)
            added = true
          }
        }
      }

      const removedFiles = files.filter((f) => idsToDelete.has(f.folderId))
      for (const rf of removedFiles) {
        if (rf.previewUrl?.startsWith('blob:')) {
          URL.revokeObjectURL(rf.previewUrl)
        }
      }

      setFolders((prev) => prev.filter((f) => !idsToDelete.has(f.id)))
      setFiles((prev) => prev.filter((f) => !idsToDelete.has(f.folderId)))

      if (currentFolderId && idsToDelete.has(currentFolderId)) {
        setCurrentFolderId(target.parentId)
      }

      setAccounts((prev) =>
        prev.map((acc) => {
          const accFreedGb = removedFiles
            .filter((rf) => rf.accountId === acc.id)
            .reduce((sum, rf) => sum + rf.sizeMb / 1024, 0)
          if (accFreedGb <= 0) return acc
          return {
            ...acc,
            usedGb: Number(Math.max(0, acc.usedGb - accFreedGb).toFixed(2)),
          }
        }),
      )

      if (target.isLiveGoogleItem && target.externalId) {
        void fetch(
          `/api/google/files?accountId=${encodeURIComponent(target.accountId)}&externalId=${encodeURIComponent(target.externalId)}`,
          { method: 'DELETE' },
        )
      }

      showToast(`Deleted folder "${target.name}"`)
    },
    [folders, files, currentFolderId, showToast],
  )

  const handleMoveFileAccount = useCallback(
    (fileId: string, targetAccountId: string) => {
      const target = accounts.find((a) => a.id === targetAccountId)
      if (!target || target.status !== 'connected') return
      setFiles((prev) =>
        prev.map((f) => (f.id === fileId ? { ...f, accountId: targetAccountId } : f)),
      )
      showToast(`Moved file to ${target.email}`)
    },
    [accounts, showToast],
  )

  const handleUpdateNote = useCallback(
    (fileId: string, nextLine: string) => {
      const clean = nextLine.trim()
      if (!clean) return
      setFiles((prev) =>
        prev.map((f) =>
          f.id === fileId ? { ...f, noteBody: [...(f.noteBody ?? [f.summary]), `• ${clean}`] } : f,
        ),
      )
      showToast('Saved note line to synced document')
    },
    [showToast],
  )

  const handleConnectAccount = useCallback(
    (payload: { label: string; email: string; plan: string; usedGb: number; totalGb: number }) => {
      const newAccount: DriveAccount = {
        id: `acc-${Date.now()}`,
        label: payload.label,
        email: payload.email,
        plan: payload.plan,
        usedGb: payload.usedGb,
        totalGb: payload.totalGb,
        color: '#0d9488',
        badgeBg: 'rgba(13, 148, 136, 0.14)',
        status: 'connected',
        scopes: ['Full Drive Read & Write', 'Folders & Metadata', 'Share Permissions'],
        lastSynced: 'Synced just now',
        breakdown: {
          docsGb: Number((payload.usedGb * 0.3).toFixed(1)),
          photosGb: Number((payload.usedGb * 0.4).toFixed(1)),
          videosGb: Number((payload.usedGb * 0.2).toFixed(1)),
          vectorsGb: Number((payload.usedGb * 0.1).toFixed(1)),
        },
      }
      setAccounts((prev) => [...prev, newAccount])
      showToast(`Connected ${payload.email} (+${payload.totalGb} GB added to pool)`)
    },
    [showToast],
  )

  const handleToggleAccountStatus = useCallback((accountId: string) => {
    setAccounts((prev) =>
      prev.map((a) =>
        a.id === accountId
          ? { ...a, status: a.status === 'connected' ? 'paused' : 'connected' }
          : a,
      ),
    )
  }, [])

  const handleSetPrimaryAccount = useCallback(
    (accountId: string) => {
      setAccounts((prev) => prev.map((a) => ({ ...a, isPrimary: a.id === accountId })))
      showToast('Updated primary upload Google Drive')
    },
    [showToast],
  )

  const handleRemoveAccount = useCallback(
    (accountId: string) => {
      const removed = accounts.find((a) => a.id === accountId)
      const remaining = accounts.filter((a) => a.id !== accountId)

      if (remaining.length === 0) {
        setAccounts([])
        setFolders([])
        setFiles([])
        setUploads([])
        setCurrentFolderId(null)
        setAccountFilter('all')
        setUserName('Workspace')
        setUserHandle('Not connected')
        if (removed?.isLiveOAuth) {
          void fetch('/api/google/disconnect', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ accountId }),
          })
        }
        showToast('Disconnected Google Drive')
        return
      }

      const promoted =
        remaining.find((a) => a.isPrimary && a.status === 'connected') ??
        remaining.find((a) => a.status === 'connected') ??
        remaining[0]

      const nextAccounts = remaining.map((a) =>
        removed?.isPrimary ? { ...a, isPrimary: a.id === promoted.id } : a,
      )

      setAccounts(nextAccounts)
      setFolders((prev) =>
        prev.map((fld) => (fld.accountId === accountId ? { ...fld, accountId: promoted.id } : fld)),
      )
      setFiles((prev) =>
        prev.map((fil) => (fil.accountId === accountId ? { ...fil, accountId: promoted.id } : fil)),
      )
      if (accountFilter === accountId) {
        setAccountFilter('all')
      }
      if (removed?.isLiveOAuth) {
        void fetch('/api/google/disconnect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accountId }),
        })
      }

      showToast(
        removed?.isPrimary
          ? `Disconnected ${removed.email}. Promoted ${promoted.label} as primary.`
          : 'Disconnected Google Drive from pool',
      )
    },
    [accounts, accountFilter, showToast],
  )

  const handleChangePoolMode = useCallback(
    (nextMode: PoolMode) => {
      setPoolMode(nextMode)
      if (nextMode === 'unified') {
        setAccountFilter('all')
      }
      try {
        window.localStorage.setItem('pails_pool_mode', nextMode)
      } catch {
        // ignore storage errors
      }
      showToast(
        nextMode === 'unified'
          ? 'Combined all connected Drives into one unified bucket'
          : 'Switched to per-Drive bucket classification',
      )
    },
    [showToast],
  )

  const createFolderRecord = useCallback(
    async ({
      name,
      parentId,
      accountId,
    }: {
      name: string
      parentId: string | null
      accountId: string
    }): Promise<{ id: string; externalId?: string } | null> => {
      const targetAccount =
        accounts.find((a) => a.id === accountId && a.status === 'connected') ??
        accounts.find((a) => a.status === 'connected') ??
        accounts[0]
      if (!targetAccount) return null

      const parentFolder = parentId ? folders.find((f) => f.id === parentId) : null

      if (targetAccount.isLiveOAuth) {
        try {
          const res = await fetch('/api/google/folders', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              accountId: targetAccount.id,
              name,
              parentExternalId: parentFolder?.externalId ?? null,
            }),
          })
          if (res.ok) {
            const json = (await res.json()) as { folder?: { id: string } }
            const extId = json.folder?.id
            return {
              id: extId ? `gf-${targetAccount.id}-${extId}` : `fld-${Date.now()}`,
              externalId: extId,
            }
          }
        } catch {
          // fallback below
        }
      }

      const created: DriveFolder = {
        id: `fld-${Date.now()}`,
        parentId,
        name,
        accountId: targetAccount.id,
        accent: 'pink',
        collaborators: [(userName.trim()[0] ?? 'E').toUpperCase()],
        updatedAgo: 'Just now',
        previewTypes: ['PDF', 'Notes'],
      }
      setFolders((prev) => [created, ...prev])
      return { id: created.id }
    },
    [accounts, folders, userName],
  )

  const handleCreateFolder = useCallback(
    async ({
      name,
      parentId,
      accountId,
    }: {
      name: string
      parentId: string | null
      accountId: string
    }) => {
      const targetAccount = accounts.find((a) => a.id === accountId)
      const created = await createFolderRecord({ name, parentId, accountId })
      if (!created) return
      if (targetAccount?.isLiveOAuth) {
        await syncLiveGoogleWorkspace()
      } else {
        setCurrentFolderId(parentId)
      }
      setActiveTab('Folders')
      showToast(`Created folder "${name}"`)
    },
    [accounts, createFolderRecord, showToast, syncLiveGoogleWorkspace],
  )

  const handleUploadFiles = useCallback(
    async (selectedFiles: File[], folderId: string, accountId: string, newFolderName?: string) => {
      const targetAccount =
        accounts.find((a) => a.id === accountId && a.status === 'connected') ??
        accounts.find((a) => a.status === 'connected') ??
        accounts[0]

      if (!targetAccount) {
        showToast('Connect or resume a Google Drive before uploading')
        return
      }

      let resolvedFolderId = folderId || 'unified-root'
      let targetFolderExternalId = folders.find((f) => f.id === resolvedFolderId)?.externalId

      if (newFolderName?.trim()) {
        const parentForNew =
          resolvedFolderId === 'unified-root' || resolvedFolderId.startsWith('root-')
            ? null
            : resolvedFolderId
        const createdFolder = await createFolderRecord({
          name: newFolderName.trim(),
          parentId: parentForNew,
          accountId: targetAccount.id,
        })
        if (createdFolder) {
          resolvedFolderId = createdFolder.id
          targetFolderExternalId = createdFolder.externalId
        }
      }

      if (targetAccount.isLiveOAuth) {
        const stamp = Date.now()
        const uploadItems: UploadingItem[] = selectedFiles.map((f, idx) => {
          const { sizeMb, sizeLabel } = formatByteSize(f.size)
          return {
            id: `up-live-${stamp}-${idx}`,
            name: f.name,
            kind: inferFileKindFromMeta(f.name, f.type),
            sizeLabel,
            sizeMb,
            accountEmail: poolMode === 'unified' ? 'Unified Bucket' : targetAccount.email,
            accountId: targetAccount.id,
            folderId: resolvedFolderId,
            progress: 0,
            ringColor: idx % 2 === 0 ? 'orange' : 'purple',
            paused: false,
            isLive: true,
            mimeType: f.type || 'application/octet-stream',
          }
        })
        setUploads((prev) => [...uploadItems, ...prev])

        await Promise.all(
          selectedFiles.map((f, idx) =>
            savePendingUpload({
              id: uploadItems[idx].id,
              file: f,
              name: f.name,
              kind: uploadItems[idx].kind,
              sizeLabel: uploadItems[idx].sizeLabel,
              sizeMb: uploadItems[idx].sizeMb ?? 0.1,
              sizeBytes: f.size,
              mimeType: f.type || 'application/octet-stream',
              accountId: targetAccount.id,
              accountEmail: uploadItems[idx].accountEmail,
              folderId: resolvedFolderId,
              targetFolderExternalId,
              progress: 0,
              ringColor: uploadItems[idx].ringColor,
              createdAt: stamp + idx,
            }),
          ),
        )

        await runWithConcurrency(selectedFiles, 3, async (f, idx) => {
          await executeSingleLiveUpload({
            upId: uploadItems[idx].id,
            blob: f,
            fileName: f.name,
            mimeType: f.type || 'application/octet-stream',
            sizeBytes: f.size,
            targetAccount,
            resolvedFolderId,
            targetFolderExternalId,
          })
        })
        void syncLiveGoogleWorkspace()
        return
      }

      const queued: UploadingItem[] = await Promise.all(
        selectedFiles.map(async (rawFile, idx) => {
          const { sizeMb, sizeLabel } = formatByteSize(rawFile.size)
          const kind = inferFileKindFromMeta(rawFile.name, rawFile.type)
          const previewUrl = URL.createObjectURL(rawFile)
          let textContent: string | undefined
          if (
            rawFile.size <= 512 * 1024 &&
            (rawFile.type.startsWith('text/') ||
              /\.(txt|md|csv|tsv|json|ts|tsx|js|jsx|py|html|css|xml|yml|yaml|sql|svg)$/i.test(
                rawFile.name,
              ))
          ) {
            try {
              textContent = await rawFile.text()
            } catch {
              textContent = undefined
            }
          }

          return {
            id: `up-${Date.now()}-${idx}`,
            name: rawFile.name,
            kind,
            sizeLabel,
            sizeMb,
            accountEmail: poolMode === 'unified' ? 'Unified Bucket' : targetAccount.email,
            accountId: targetAccount.id,
            folderId: resolvedFolderId,
            progress: 10,
            ringColor: idx % 2 === 0 ? 'orange' : 'purple',
            mimeType: rawFile.type || 'application/octet-stream',
            previewUrl,
            textContent,
          }
        }),
      )

      setUploads((prev) => [...queued, ...prev])
      showToast(
        queued.length === 1
          ? `Uploading "${queued[0].name}" to ${poolMode === 'unified' ? 'Unified Bucket' : targetAccount.email}`
          : `Uploading ${queued.length} files to ${poolMode === 'unified' ? 'Unified Bucket' : targetAccount.email}`,
      )
    },
    [
      accounts,
      createFolderRecord,
      executeSingleLiveUpload,
      folders,
      poolMode,
      showToast,
      syncLiveGoogleWorkspace,
    ],
  )

  const handleCancelUpload = useCallback((uploadId: string) => {
    const activeXhr = activeUploadXhrsRef.current.get(uploadId)
    if (activeXhr) {
      activeUploadXhrsRef.current.delete(uploadId)
      activeXhr.abort()
    }
    void removePendingUpload(uploadId)
    setUploads((prev) => {
      const target = prev.find((u) => u.id === uploadId)
      if (target?.previewUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl)
      }
      return prev.filter((u) => u.id !== uploadId)
    })
  }, [])

  const handleCreateFile = useCallback(
    async ({
      name,
      kind,
      folderId,
      accountId,
      newFolderName,
    }: {
      name: string
      kind: FileKind
      folderId: string
      accountId: string
      newFolderName?: string
    }) => {
      const targetAccount =
        accounts.find((a) => a.id === accountId && a.status === 'connected') ??
        accounts.find((a) => a.status === 'connected') ??
        accounts[0]

      if (targetAccount?.isLiveOAuth) {
        const stubFile = new File([`${name}\nCreated in Pails Unified Storage.\n`], name, {
          type: 'text/plain',
        })
        await handleUploadFiles([stubFile], folderId, targetAccount.id, newFolderName)
        return
      }

      let resolvedFolderId = folderId || 'unified-root'
      if (newFolderName?.trim()) {
        const parentForNew =
          resolvedFolderId === 'unified-root' || resolvedFolderId.startsWith('root-')
            ? null
            : resolvedFolderId
        const createdFolder = await createFolderRecord({
          name: newFolderName.trim(),
          parentId: parentForNew,
          accountId: targetAccount?.id ?? accountId,
        })
        if (createdFolder) {
          resolvedFolderId = createdFolder.id
        }
      }

      setFiles((prev) => {
        const maxOrder = prev.reduce((max, item) => Math.max(max, item.uploadedOrder ?? 0), 0)
        const created: DriveFile = {
          id: `fil-${Date.now()}`,
          folderId: resolvedFolderId,
          accountId: targetAccount?.id ?? accountId,
          name,
          kind,
          sizeMb: 0.1,
          sizeLabel: '12 KB',
          uploadedAgo: 'Uploaded just now',
          uploadedOrder: maxOrder + 1,
          openedCount: 1,
          owner: userName,
          ownerInitials: (userName.trim()[0] ?? 'E').toUpperCase(),
          ownerColor: '#d96b27',
          summary: 'Created inside your unified storage bucket.',
          noteBody:
            kind === 'Notes'
              ? ['• Fresh note ready for editing across your unified bucket.']
              : undefined,
        }
        return [created, ...prev]
      })
      showToast(`Added "${name}" to ${poolMode === 'unified' ? 'Unified Bucket' : 'Drive'}`)
    },
    [accounts, createFolderRecord, handleUploadFiles, poolMode, showToast, userName],
  )

  const handleToggleUploadPause = useCallback((uploadId: string) => {
    setUploads((prev) =>
      prev.map((item) =>
        item.id === uploadId && !item.isLive && !item.id.startsWith('up-live-')
          ? { ...item, paused: !item.paused }
          : item,
      ),
    )
  }, [])

  const handleToggleHeroMenu = useCallback(() => {
    setHeroMenuOpen((v) => !v)
    setNotificationsOpen(false)
  }, [])

  const handleToggleNotifications = useCallback(() => {
    setNotificationsOpen((prev) => {
      const next = !prev
      if (next) {
        setHasUnreadNotifications(false)
      }
      return next
    })
    setHeroMenuOpen(false)
  }, [])

  const handleOpenProfileModal = useCallback(() => {
    setPreviewTheme(null)
    setProfileModalOpen(true)
  }, [])

  const handleCloseProfileModal = useCallback(() => {
    setPreviewTheme(null)
    setProfileModalOpen(false)
  }, [])

  const handleUpdateProfile = useCallback(
    (next: {
      name: string
      handle: string
      role: string
      avatarGradient: string
      glassTheme: GlassThemeId
    }) => {
      setUserName(next.name)
      setUserHandle(next.handle)
      setUserRole(next.role)
      setAvatarGradient(next.avatarGradient)
      setGlassTheme(next.glassTheme)
      setPreviewTheme(null)
      showToast(`Updated profile for ${next.name}`)
    },
    [showToast],
  )

  const handleShareFile = useCallback((file: DriveFile) => {
    setShareTarget({
      kind: 'file',
      accountId: file.accountId,
      externalId: file.externalId,
      name: file.name,
    })
  }, [])

  const handleShareFolder = useCallback((folder: DriveFolder) => {
    setShareTarget({
      kind: 'folder',
      accountId: folder.accountId,
      externalId: folder.externalId,
      name: folder.name,
    })
  }, [])

  const refreshSharedInbox = useCallback(() => {
    setSharedInbox(readSharedInbox())
  }, [])

  const handleOpenSharedToken = useCallback((token: string) => {
    setActiveSharedToken(token)
    setActiveTab('Shared')
  }, [])

  const handleRemoveSharedToken = useCallback(
    (token: string) => {
      const next = removeFromSharedInbox(token)
      setSharedInbox(next)
      if (activeSharedToken === token) {
        setActiveSharedToken(null)
      }
      showToast('Removed shared link from app inbox')
    },
    [activeSharedToken, showToast],
  )

  const handleIncomingDeepLink = useCallback(
    async (rawUrl: string) => {
      if (!rawUrl) return
      try {
        const normalized = rawUrl.startsWith('unifieddrive://')
          ? rawUrl.replace('unifieddrive://', 'https://unified.local/')
          : rawUrl
        const parsedUrl = new URL(normalized, window.location.origin)

        if (parsedUrl.pathname === '/auth' || parsedUrl.hostname === 'auth') {
          const handoff = parsedUrl.searchParams.get('handoff')
          if (handoff) {
            const res = await fetch('/api/google/mobile-handoff', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ handoff }),
            })
            if (res.ok) {
              const json = (await res.json()) as { email?: string }
              await syncLiveGoogleWorkspace()
              showToast(`Connected ${json.email || 'Google Drive'} to mobile pool`)
            } else {
              showToast('Could not complete Google sign-in handoff')
            }
          }
          return
        }

        const shareMatch = extractShareTokenFromInput(rawUrl)
        if (shareMatch?.token) {
          setActiveSharedToken(shareMatch.token)
          setActiveTab('Shared')
          showToast('Opened shared folder directly inside your app')
        }
      } catch {
        // Ignore malformed deep links
      }
    },
    [showToast, syncLiveGoogleWorkspace],
  )

  useEffect(() => {
    refreshSharedInbox()
    const onInboxUpdate = () => refreshSharedInbox()
    window.addEventListener(SHARED_INBOX_EVENT, onInboxUpdate)

    const params = new URLSearchParams(window.location.search)
    const openShareParam = params.get('openShare')
    if (openShareParam) {
      setActiveSharedToken(openShareParam)
      setActiveTab('Shared')
      window.history.replaceState({}, '', window.location.pathname)
    }

    const win = window as unknown as {
      __unifiedReceiveDeepLink?: (url: string) => void
      __unifiedPendingSharesReady?: () => void
    }
    win.__unifiedReceiveDeepLink = (url: string) => {
      void handleIncomingDeepLink(url)
    }

    const initialLink = window.UnifiedNative?.consumeInitialDeepLink?.()
    if (initialLink) {
      void handleIncomingDeepLink(initialLink)
    }

    const drainAndroidSharedFiles = async () => {
      const incoming = await readPendingAndroidSharedFiles()
      if (incoming.length === 0) return
      const targetAcc = accounts.find((a) => a.status === 'connected') ?? accounts[0]
      if (!targetAcc) {
        showToast(
          `Received ${incoming.length} file${incoming.length === 1 ? '' : 's'} from Android — connect a Google Drive first to upload.`,
        )
        setConnectModalOpen(true)
        return
      }
      const bestAcc =
        [...accounts.filter((a) => a.status === 'connected')].sort(
          (a, b) => b.totalGb - b.usedGb - (a.totalGb - a.usedGb),
        )[0] ?? targetAcc
      showToast(
        `Uploading ${incoming.length} file${incoming.length === 1 ? '' : 's'} from Android to Unified Bucket...`,
      )
      await handleUploadFiles(incoming, 'unified-root', bestAcc.id)
    }

    win.__unifiedPendingSharesReady = () => {
      void drainAndroidSharedFiles()
    }
    void drainAndroidSharedFiles()

    return () => {
      window.removeEventListener(SHARED_INBOX_EVENT, onInboxUpdate)
    }
  }, [accounts, handleIncomingDeepLink, handleUploadFiles, refreshSharedInbox, showToast])

  return {
    // State
    activeTab,
    currentFolderId,
    accountFilter,
    poolMode,
    glassTheme,
    effectiveTheme,
    userName,
    userHandle,
    userRole,
    avatarGradient,
    accounts,
    folders,
    files,
    uploads,
    fileCategory,
    sortBy,
    searchQuery,
    showAllHomeFiles,
    heroMenuOpen,
    notificationsOpen,
    hasUnreadNotifications,
    profileModalOpen,
    connectModalOpen,
    createModalMode,
    previewFile,
    previewFolderPath,
    previewMediaSiblings,
    shareTarget,
    toastMessage,
    googleOAuthConfigured,
    directTokens,
    sharedInbox,
    activeSharedToken,

    // Derived values
    storageTotals,
    firstName,
    heroFolders,
    sharedFolders,
    sharedFiles,
    starredFolders,
    starredFiles,
    filteredHomeFiles,
    searchedFolders,
    recentlyAddedFiles,
    getFolderTotalCount,

    // Setters & handlers
    setCurrentFolderId,
    setAccountFilter,
    handleChangePoolMode,
    setGlassTheme,
    setPreviewTheme,
    setSortBy,
    setShowAllHomeFiles,
    setHeroMenuOpen,
    setNotificationsOpen,
    setConnectModalOpen,
    setCreateModalMode,
    setPreviewFileId,
    setShareTarget,
    handleShareFile,
    handleShareFolder,
    handleOpenSharedToken,
    handleRemoveSharedToken,
    setActiveSharedToken,
    refreshSharedInbox,
    dismissToast,
    navigateToTab,
    openFolderInExplorer,
    handleOpenFolderByAccount,
    handleSearchChange,
    handleSelectCategory,
    handleClearHomeFilters,
    handleToggleStarFile,
    handleToggleStarFolder,
    handleRenameFile,
    handleDeleteFile,
    handleDeleteFolder,
    handleMoveFileAccount,
    handleUpdateNote,
    handleConnectAccount,
    handleToggleAccountStatus,
    handleSetPrimaryAccount,
    handleRemoveAccount,
    handleCreateFolder,
    handleCreateFile,
    handleUploadFiles,
    handleToggleUploadPause,
    handleCancelUpload,
    handleToggleHeroMenu,
    handleToggleNotifications,
    handleOpenProfileModal,
    handleCloseProfileModal,
    handleUpdateProfile,
  }
}
