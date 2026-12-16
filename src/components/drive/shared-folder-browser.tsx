'use client'

import Link from 'next/link'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  detectViewerFormat,
  formatByteSize,
  formatFileTitle,
  getFileExtension,
  type DriveFile,
  type DriveFolder,
  type GlassThemeId,
} from '@/components/drive/drive-data'
import { FilePocketThumb, FolderPocketThumb, UiIcon } from '@/components/drive/drive-icons'
import { FilePreviewModal } from '@/components/drive/drive-modals'
import { isNativeAndroidApp, shareLinkNatively } from '@/components/drive/mobile-bridge'
import {
  readSharedInbox,
  removeFromSharedInbox,
  saveToSharedInbox,
} from '@/components/drive/shared-inbox'

interface SharedResponse {
  kind: 'folder' | 'file'
  rootId?: string
  rootName: string
  currentFolderId?: string
  currentFolderName?: string
  ownerLabel: string
  expiresAt?: number
  folders: DriveFolder[]
  files: DriveFile[]
  error?: string
}

type ShareFilterTab = 'all' | 'folders' | 'photos' | 'videos' | 'docs'

export function SharedFolderBrowser({
  token,
  initialFolderId = null,
  embedded = false,
  onBack,
  onSavedChange,
}: {
  token: string
  initialFolderId?: string | null
  embedded?: boolean
  onBack?: () => void
  onSavedChange?: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [shareKind, setShareKind] = useState<'folder' | 'file'>('folder')
  const [ownerLabel, setOwnerLabel] = useState('')
  const [rootName, setRootName] = useState('Shared Cloud Folder')
  const [rootId, setRootId] = useState<string | null>(null)
  const [currentFolderName, setCurrentFolderName] = useState('Shared Cloud Folder')
  const [expiresAt, setExpiresAt] = useState<number | null>(null)
  const [folderStack, setFolderStack] = useState<{ id: string; name: string }[]>([])
  const [folders, setFolders] = useState<DriveFolder[]>([])
  const [files, setFiles] = useState<DriveFile[]>([])
  const [previewFileId, setPreviewFileId] = useState<string | null>(null)

  const [filterTab, setFilterTab] = useState<ShareFilterTab>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid')
  const [copiedUrl, setCopiedUrl] = useState(false)
  const [isSavedInApp, setIsSavedInApp] = useState(false)
  const [theme, setTheme] = useState<GlassThemeId>('sunlit-amber')
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({})

  const loadFolder = useCallback(
    async (folderId?: string | null) => {
      if (!token) return
      setLoading(true)
      setError('')
      try {
        const url = new URL('/api/share/data', window.location.origin)
        url.searchParams.set('token', token)
        if (folderId) url.searchParams.set('folderId', folderId)

        const res = await fetch(url.toString(), { cache: 'no-store' })
        const data = (await res.json()) as SharedResponse
        if (!res.ok) {
          setError(data.error || 'Unable to load shared content.')
          setLoading(false)
          return
        }

        setShareKind(data.kind)
        setOwnerLabel(data.ownerLabel)
        setRootName(data.rootName)
        setCurrentFolderName(data.currentFolderName || data.rootName)
        setExpiresAt(data.expiresAt ?? null)

        if (data.rootId) {
          const rid = data.rootId
          setRootId(rid)
          setFolderStack((prev) => {
            if (prev.length === 0) {
              if (folderId && folderId !== rid && data.currentFolderName) {
                return [
                  { id: rid, name: data.rootName },
                  { id: folderId, name: data.currentFolderName },
                ]
              }
              return [{ id: rid, name: data.rootName }]
            }
            return prev
          })
        }

        setFolders(data.folders ?? [])
        setFiles(data.files ?? [])

        // Automatically remember opened shared folders & files in the user's "Shared with Me" app inbox!
        saveToSharedInbox({
          token,
          kind: data.kind,
          name: data.rootName,
          ownerLabel: data.ownerLabel,
        })
        setIsSavedInApp(true)
        onSavedChange?.()

        if (data.kind === 'file' && data.files?.[0]) {
          setPreviewFileId(data.files[0].id)
        }
      } catch {
        setError('Failed to connect to Pails shared cloud.')
      } finally {
        setLoading(false)
      }
    },
    [onSavedChange, token],
  )

  useEffect(() => {
    setFolderStack([])
    setRootId(null)
    setPreviewFileId(null)
    setIsSavedInApp(readSharedInbox().some((item) => item.token === token))
    void loadFolder(initialFolderId)
  }, [initialFolderId, loadFolder, token])

  const previewFile = useMemo(
    () => files.find((f) => f.id === previewFileId) ?? null,
    [files, previewFileId],
  )

  const mediaSiblings = useMemo(
    () =>
      files.filter((f) => {
        const fmt = detectViewerFormat(f)
        return fmt === 'image' || fmt === 'video'
      }),
    [files],
  )

  const stats = useMemo(() => {
    let photoCount = 0
    let videoCount = 0
    let docCount = 0
    let totalMb = 0
    for (const f of files) {
      totalMb += f.sizeMb || 0
      const fmt = detectViewerFormat(f)
      if (fmt === 'image' || fmt === 'vector') photoCount += 1
      else if (fmt === 'video') videoCount += 1
      else docCount += 1
    }
    return {
      folderCount: folders.length,
      photoCount,
      videoCount,
      docCount,
      totalLabel: formatByteSize(totalMb * 1024 * 1024).sizeLabel,
    }
  }, [files, folders.length])

  const filteredFolders = useMemo(() => {
    if (filterTab !== 'all' && filterTab !== 'folders') return []
    const q = searchQuery.trim().toLowerCase()
    if (!q) return folders
    return folders.filter((f) => f.name.toLowerCase().includes(q))
  }, [filterTab, folders, searchQuery])

  const filteredFiles = useMemo(() => {
    if (filterTab === 'folders') return []
    const q = searchQuery.trim().toLowerCase()
    return files.filter((f) => {
      const fmt = detectViewerFormat(f)
      if (filterTab === 'photos' && fmt !== 'image' && fmt !== 'vector') return false
      if (filterTab === 'videos' && fmt !== 'video') return false
      if (filterTab === 'docs' && (fmt === 'image' || fmt === 'vector' || fmt === 'video')) {
        return false
      }
      if (!q) return true
      return (
        f.name.toLowerCase().includes(q) ||
        f.kind.toLowerCase().includes(q) ||
        (f.mimeType || '').toLowerCase().includes(q)
      )
    })
  }, [files, filterTab, searchQuery])

  const syncFolderQueryParam = (nextFolderId: string | null) => {
    if (embedded || typeof window === 'undefined') return
    const url = new URL(window.location.href)
    if (!nextFolderId || nextFolderId === rootId) {
      url.searchParams.delete('folder')
    } else {
      url.searchParams.set('folder', nextFolderId)
    }
    window.history.replaceState({}, '', url.toString())
  }

  const openSubfolder = (fld: DriveFolder) => {
    setFolderStack((prev) => [...prev, { id: fld.id, name: fld.name }])
    setFilterTab('all')
    syncFolderQueryParam(fld.id)
    void loadFolder(fld.id)
  }

  const jumpToBreadcrumb = (idx: number) => {
    const target = folderStack[idx]
    if (!target) return
    setFolderStack((prev) => prev.slice(0, idx + 1))
    syncFolderQueryParam(idx === 0 ? null : target.id)
    void loadFolder(target.id)
  }

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined')
      return `https://unified-drive-storage.vercel.app/share/${token}`
    const origin = window.location.origin.startsWith('http')
      ? window.location.origin
      : 'https://unified-drive-storage.vercel.app'
    const base = new URL(`/share/${token}`, origin)
    const current = folderStack[folderStack.length - 1]
    if (current && rootId && current.id !== rootId) {
      base.searchParams.set('folder', current.id)
    }
    return base.toString()
  }, [folderStack, rootId, token])

  const handleCopyShareUrl = async () => {
    await navigator.clipboard?.writeText(shareUrl)
    setCopiedUrl(true)
    window.setTimeout(() => setCopiedUrl(false), 2000)
  }

  const handleNativeShareUrl = async () => {
    const title = `Shared via Unified Drive: ${currentFolderName}`
    const text = `Open "${currentFolderName}" in Unified Drive`
    if (shareLinkNatively(title, text, shareUrl)) return
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text, url: shareUrl })
      } catch {
        // user cancelled
      }
    }
  }

  const toggleSaveInApp = () => {
    if (isSavedInApp) {
      removeFromSharedInbox(token)
      setIsSavedInApp(false)
    } else {
      saveToSharedInbox({
        token,
        kind: shareKind,
        name: rootName,
        ownerLabel: ownerLabel || 'Shared Owner',
      })
      setIsSavedInApp(true)
    }
    onSavedChange?.()
  }

  const expiryDays = expiresAt
    ? Math.max(1, Math.ceil((expiresAt - Date.now()) / (24 * 60 * 60 * 1000)))
    : null

  const innerContent = (
    <div
      className={
        embedded
          ? 'mx-auto max-w-[1160px] px-4 py-5 sm:px-8 sm:py-7'
          : 'glass-window mx-auto max-w-[1220px] rounded-[30px] p-4 sm:p-8'
      }
    >
      {/* Top Recipient / Shared Folder Hero */}
      <section className="glass-hero relative overflow-hidden rounded-[26px] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              {embedded && onBack && (
                <button
                  type="button"
                  onClick={onBack}
                  className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                >
                  <UiIcon name="arrow-left" size={13} />
                  <span>All Shared</span>
                </button>
              )}
              {!embedded && (
                <Link
                  href="/"
                  className="glass-btn-primary inline-flex h-7 w-7 items-center justify-center rounded-xl text-white"
                  aria-label="Open Pails Home"
                >
                  <UiIcon name="cloud" size={14} />
                </Link>
              )}
              <span className="glass-success-badge inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.12em]">
                <UiIcon name={shareKind === 'folder' ? 'folder' : 'cloud'} size={11} />
                {shareKind === 'folder' ? 'Entire Cloud Folder Shared' : 'Shared Cloud File'}
              </span>
              {expiryDays !== null && (
                <span className="glass-pill rounded-full px-2.5 py-1 text-[10px] font-medium glass-muted">
                  Active · {expiryDays}d left
                </span>
              )}
            </div>

            <h1 className="mt-3 truncate font-serif text-3xl tracking-tight sm:text-4xl">
              {currentFolderName}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-2.5 text-xs">
              <span className="glass-pill inline-flex items-center gap-2 rounded-full px-3 py-1">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#ea580c] to-[#f59e0b] text-[9px] font-bold text-white">
                  {(ownerLabel || 'U').slice(0, 2).toUpperCase()}
                </span>
                <span className="font-medium">
                  Shared by <strong>{ownerLabel || 'Cloud Owner'}</strong>
                </span>
              </span>
              <span className="glass-muted text-[11px]">
                Private scoped access · Only this {shareKind} is visible
              </span>
            </div>

            {/* Folder Contents Summary Stats */}
            {!loading && !error && (
              <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
                {stats.folderCount > 0 && (
                  <span className="glass-surface-subtle rounded-full px-3 py-1 font-semibold">
                    {stats.folderCount} Folder{stats.folderCount === 1 ? '' : 's'}
                  </span>
                )}
                {stats.photoCount > 0 && (
                  <span className="glass-surface-subtle rounded-full px-3 py-1 font-semibold">
                    {stats.photoCount} Photo{stats.photoCount === 1 ? '' : 's'}
                  </span>
                )}
                {stats.videoCount > 0 && (
                  <span className="glass-surface-subtle rounded-full px-3 py-1 font-semibold">
                    {stats.videoCount} Video{stats.videoCount === 1 ? '' : 's'}
                  </span>
                )}
                {stats.docCount > 0 && (
                  <span className="glass-surface-subtle rounded-full px-3 py-1 font-semibold">
                    {stats.docCount} File{stats.docCount === 1 ? '' : 's'}
                  </span>
                )}
                {files.length > 0 && (
                  <span className="glass-surface-subtle glass-muted rounded-full px-3 py-1">
                    {stats.totalLabel}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right CTA Strip */}
          <div className="flex flex-wrap items-center gap-2">
            {mediaSiblings.length > 0 && (
              <button
                type="button"
                onClick={() => setPreviewFileId(mediaSiblings[0].id)}
                className="glass-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
              >
                <UiIcon name="play" size={13} filled />
                <span>Slideshow ({mediaSiblings.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCopyShareUrl}
              className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
            >
              <UiIcon name={copiedUrl ? 'check' : 'shared'} size={13} />
              <span>{copiedUrl ? 'URL Copied!' : 'Copy Folder URL'}</span>
            </button>

            {(isNativeAndroidApp() ||
              (typeof navigator !== 'undefined' && typeof navigator.share === 'function')) && (
              <button
                type="button"
                onClick={handleNativeShareUrl}
                aria-label="Share folder URL via apps"
                className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-medium"
              >
                <UiIcon name="external" size={13} />
                <span className="hidden sm:inline">Send</span>
              </button>
            )}

            <button
              type="button"
              onClick={toggleSaveInApp}
              aria-pressed={isSavedInApp}
              className={`glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium ${
                isSavedInApp ? 'glass-control-active font-semibold' : ''
              }`}
            >
              <UiIcon name={isSavedInApp ? 'check' : 'star'} size={13} filled={isSavedInApp} />
              <span>{isSavedInApp ? 'Saved in App' : 'Save to App'}</span>
            </button>

            {!embedded && (
              <>
                <a
                  href={`unifieddrive://share/${token}`}
                  className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium sm:hidden"
                >
                  <UiIcon name="storage" size={13} />
                  <span>Open App</span>
                </a>
                <Link
                  href={`/?openShare=${encodeURIComponent(token)}`}
                  className="glass-btn hidden items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold sm:inline-flex"
                >
                  <UiIcon name="home" size={13} />
                  <span>Open in My Workspace</span>
                </Link>
                <button
                  type="button"
                  onClick={() =>
                    setTheme((prev) =>
                      prev === 'sunlit-amber' ? 'obsidian-aurora' : 'sunlit-amber',
                    )
                  }
                  aria-label="Toggle dark or sunlit glass theme"
                  className="glass-btn flex h-9 w-9 items-center justify-center rounded-full"
                  title="Switch Light / Dark glass"
                >
                  <UiIcon name="sparkle" size={14} />
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Breadcrumbs + Search + Category Filter Bar */}
      {!error && (
        <div className="mt-5 space-y-3 border-b glass-divider pb-4">
          {folderStack.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {folderStack.map((crumb, idx) => (
                <React.Fragment key={crumb.id}>
                  {idx > 0 && <UiIcon name="chevron-right" size={13} className="glass-muted" />}
                  <button
                    type="button"
                    onClick={() => jumpToBreadcrumb(idx)}
                    className={`glass-btn rounded-full px-3 py-1 font-medium ${
                      idx === folderStack.length - 1 ? 'glass-control-active font-semibold' : ''
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              ))}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {(
                [
                  { id: 'all', label: `All (${folders.length + files.length})` },
                  ...(folders.length > 0
                    ? [{ id: 'folders', label: `Folders (${folders.length})` }]
                    : []),
                  ...(stats.photoCount > 0
                    ? [{ id: 'photos', label: `Photos (${stats.photoCount})` }]
                    : []),
                  ...(stats.videoCount > 0
                    ? [{ id: 'videos', label: `Videos (${stats.videoCount})` }]
                    : []),
                  ...(stats.docCount > 0
                    ? [{ id: 'docs', label: `Docs (${stats.docCount})` }]
                    : []),
                ] as { id: ShareFilterTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterTab(tab.id)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                    filterTab === tab.id ? 'glass-btn-primary text-white' : 'glass-btn'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <div className="glass-input flex h-9 items-center gap-2 rounded-full px-3 text-xs">
                <UiIcon name="search" size={13} className="glass-muted" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter items..."
                  aria-label="Filter shared items"
                  className="w-32 bg-transparent text-xs outline-none sm:w-44"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear filter"
                    className="glass-muted hover:text-current"
                  >
                    <UiIcon name="close" size={12} />
                  </button>
                )}
              </div>

              <div className="glass-surface-subtle flex items-center gap-1 rounded-full p-1">
                <button
                  type="button"
                  onClick={() => setLayoutMode('grid')}
                  aria-label="Grid view"
                  aria-pressed={layoutMode === 'grid'}
                  className={`rounded-full p-1.5 transition ${
                    layoutMode === 'grid' ? 'glass-control-active' : 'glass-muted'
                  }`}
                >
                  <UiIcon name="grid" size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setLayoutMode('list')}
                  aria-label="List view"
                  aria-pressed={layoutMode === 'list'}
                  className={`rounded-full p-1.5 transition ${
                    layoutMode === 'list' ? 'glass-control-active' : 'glass-muted'
                  }`}
                >
                  <UiIcon name="list" size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Stage */}
      <div className="mt-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div
                key={n}
                className="glass-subpanel h-24 animate-pulse rounded-[22px] p-4 opacity-70"
              />
            ))}
          </div>
        ) : error ? (
          <div className="glass-subpanel rounded-[24px] p-8 text-center">
            <span className="glass-surface-subtle mx-auto flex h-12 w-12 items-center justify-center rounded-2xl glass-danger-text">
              <UiIcon name="close" size={20} />
            </span>
            <p className="mt-3 font-serif text-xl">{error}</p>
            <p className="glass-muted mt-1 text-xs">
              Ask the owner for an updated folder share link, or return home.
            </p>
            <div className="mt-5 flex justify-center gap-2">
              {embedded && onBack ? (
                <button
                  type="button"
                  onClick={onBack}
                  className="glass-btn-primary rounded-full px-5 py-2 text-xs font-semibold text-white"
                >
                  Back to Shared List
                </button>
              ) : (
                <Link
                  href="/"
                  className="glass-btn-primary rounded-full px-5 py-2 text-xs font-semibold text-white"
                >
                  Go to Unified Drive
                </Link>
              )}
            </div>
          </div>
        ) : filteredFolders.length === 0 && filteredFiles.length === 0 ? (
          <div className="glass-subpanel rounded-[24px] p-10 text-center">
            <p className="font-serif text-xl">
              {folders.length === 0 && files.length === 0
                ? 'This shared folder is empty'
                : 'No shared items match your filter'}
            </p>
            <p className="glass-muted mt-1 text-xs">
              {searchQuery || filterTab !== 'all'
                ? 'Clear filters to view everything inside this shared folder.'
                : 'The owner has not placed any files inside this folder yet.'}
            </p>
          </div>
        ) : (
          <div className="space-y-7">
            {/* Subfolders */}
            {filteredFolders.length > 0 && (
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-serif text-xl">Folders</h2>
                  <span className="glass-muted text-[11px]">Tap to open subfolder</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {filteredFolders.map((fld) => (
                    <button
                      key={fld.id}
                      type="button"
                      onClick={() => openSubfolder(fld)}
                      className="glass-card group flex items-center gap-3.5 rounded-[22px] p-4 text-left transition hover:-translate-y-0.5"
                    >
                      <FolderPocketThumb
                        accent={fld.accent}
                        previewTypes={fld.previewTypes}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold group-hover:text-[var(--glass-accent-text)]">
                          {fld.name}
                        </p>
                        <p className="glass-muted mt-0.5 text-[11px]">
                          Open subfolder · {fld.updatedAgo}
                        </p>
                      </div>
                      <UiIcon
                        name="chevron-right"
                        size={16}
                        className="glass-muted shrink-0 transition group-hover:translate-x-0.5"
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Visual Files Grid / Table */}
            {filteredFiles.length > 0 && (
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="font-serif text-xl">Files & Media ({filteredFiles.length})</h2>
                  <span className="glass-muted hidden text-[11px] sm:inline">
                    Tap any photo or video to view & swipe full-screen
                  </span>
                </div>

                {layoutMode === 'grid' ? (
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredFiles.map((file) => {
                      const ext = getFileExtension(file.name)
                      const fmt = detectViewerFormat(file)
                      const thumbBroken = Boolean(brokenThumbs[file.id])
                      const isVisualMedia =
                        (fmt === 'image' || fmt === 'video') &&
                        Boolean(file.thumbnailUrl || (fmt === 'image' && file.previewUrl)) &&
                        !thumbBroken
                      const thumbSrc = file.thumbnailUrl || file.previewUrl

                      return (
                        <div
                          key={file.id}
                          className="glass-card group flex flex-col overflow-hidden rounded-[22px] transition hover:-translate-y-0.5"
                        >
                          {(fmt === 'image' || fmt === 'video') && (
                            <button
                              type="button"
                              onClick={() => setPreviewFileId(file.id)}
                              className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-br from-[#1f2937] via-[#312e81] to-[#4c1d95] text-left"
                            >
                              {isVisualMedia && thumbSrc ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={thumbSrc}
                                  alt={file.name}
                                  loading="lazy"
                                  onError={() =>
                                    setBrokenThumbs((prev) => ({ ...prev, [file.id]: true }))
                                  }
                                  className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                                />
                              ) : (
                                <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-white/85">
                                  <FilePocketThumb kind={file.kind} size="md" />
                                  <span className="text-[11px] font-medium">
                                    Tap to {fmt === 'video' ? 'stream video' : 'open image'}
                                  </span>
                                </div>
                              )}
                              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                              {fmt === 'video' && (
                                <span className="absolute inset-0 flex items-center justify-center">
                                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/60 bg-black/45 text-white shadow-lg backdrop-blur-md">
                                    <UiIcon name="play" size={20} filled />
                                  </span>
                                </span>
                              )}
                              <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                                <span className="rounded-full bg-black/55 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
                                  {fmt === 'video' ? 'VIDEO' : ext || 'PHOTO'}
                                </span>
                              </div>
                            </button>
                          )}

                          <div className="flex items-center gap-3 p-3.5">
                            <button
                              type="button"
                              onClick={() => setPreviewFileId(file.id)}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left"
                            >
                              {fmt !== 'image' && fmt !== 'video' && (
                                <FilePocketThumb kind={file.kind} size="md" />
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-xs font-semibold group-hover:text-[var(--glass-accent-text)]">
                                    {formatFileTitle(file.name)}
                                  </p>
                                  {ext && fmt !== 'image' && fmt !== 'video' && (
                                    <span className="glass-surface-subtle glass-muted shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase">
                                      {ext}
                                    </span>
                                  )}
                                </div>
                                <p className="glass-muted mt-0.5 text-[11px]">
                                  {file.kind} · {file.sizeLabel} · {file.uploadedAgo}
                                </p>
                              </div>
                            </button>

                            {file.previewUrl && (
                              <a
                                href={`${file.previewUrl}&download=1`}
                                download={file.name}
                                aria-label={`Download ${file.name}`}
                                title="Download file"
                                className="glass-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                              >
                                <UiIcon name="download" size={13} />
                              </a>
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : (
                  <div className="glass-card overflow-hidden rounded-[22px]">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b glass-divider text-[10px] uppercase tracking-wider glass-muted">
                          <tr>
                            <th className="px-4 py-3">Name</th>
                            <th className="px-3 py-3">Type</th>
                            <th className="px-3 py-3">Size</th>
                            <th className="px-3 py-3">Updated</th>
                            <th className="px-3 py-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--glass-divider)]">
                          {filteredFiles.map((file) => (
                            <tr
                              key={file.id}
                              onClick={() => setPreviewFileId(file.id)}
                              className="cursor-pointer glass-surface-hover"
                            >
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-2.5">
                                  <FilePocketThumb kind={file.kind} size="sm" />
                                  <span className="font-semibold">{file.name}</span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5 glass-muted">{file.kind}</td>
                              <td className="px-3 py-2.5 font-medium">{file.sizeLabel}</td>
                              <td className="px-3 py-2.5 glass-muted">{file.uploadedAgo}</td>
                              <td className="px-3 py-2.5 text-right">
                                {file.previewUrl && (
                                  <a
                                    href={`${file.previewUrl}&download=1`}
                                    download={file.name}
                                    onClick={(e) => e.stopPropagation()}
                                    aria-label={`Download ${file.name}`}
                                    className="glass-btn inline-flex h-7 w-7 items-center justify-center rounded-full"
                                  >
                                    <UiIcon name="download" size={12} />
                                  </a>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>

      {previewFile && (
        <FilePreviewModal
          file={previewFile}
          accounts={[]}
          poolMode="unified"
          folderPath={[]}
          mediaSiblings={mediaSiblings}
          readOnly
          onClose={() => setPreviewFileId(null)}
          onSelectFile={(id) => setPreviewFileId(id)}
          onToggleStar={() => {}}
          onMoveAccount={() => {}}
          onUpdateNote={() => {}}
          onDeleteFile={() => {}}
          onRenameFile={() => {}}
          onOpenFolder={() => {}}
        />
      )}
    </div>
  )

  if (embedded) return innerContent

  return (
    <main className={`glass-stage theme-${theme} min-h-screen px-3 py-4 sm:px-6 sm:py-8`}>
      {innerContent}
    </main>
  )
}
