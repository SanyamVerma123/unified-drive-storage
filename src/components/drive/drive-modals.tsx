'use client'

import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'
import {
  detectViewerFormat,
  formatFileTitle,
  getFileExtension,
  GLASS_THEMES,
  parseCsvPreview,
  SUGGESTED_GOOGLE_ACCOUNTS,
  type DriveAccount,
  type DriveFile,
  type DriveFolder,
  type FileKind,
  type GlassThemeId,
} from './drive-data'
import { FilePocketThumb, GoogleDriveMark, UiIcon } from './drive-icons'
import {
  fetchFastMediaBlobUrl,
  getCachedMediaUrl,
  prefetchAdjacentMedia,
  type DirectAccountToken,
} from './fast-drive-client'
import {
  ANDROID_APK_DOWNLOAD_URL,
  ANDROID_APK_RELEASE_URL,
  isNativeAndroidApp,
  openExternalUrlOnMobile,
  openGoogleAuthInMobile,
  shareLinkNatively,
} from './mobile-bridge'
import type { PoolMode } from './use-drive-workspace'

const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/

/**
 * Shared accessible modal shell providing Escape-to-close, backdrop dismiss,
 * body scroll lock while mounted, and semantic dialog attributes.
 */
function GlassModalShell({
  labelledBy,
  onClose,
  maxWidthClass = 'max-w-[560px]',
  className = '',
  children,
}: {
  labelledBy: string
  onClose: () => void
  maxWidthClass?: string
  className?: string
  children: React.ReactNode
}) {
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onCloseRef.current()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  return (
    <div
      className="animate-glass-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-md sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onClick={(e) => e.stopPropagation()}
        className={`glass-modal animate-glass-modal w-full ${maxWidthClass} ${className}`}
      >
        {children}
      </div>
    </div>
  )
}

export function FilePreviewModal({
  file,
  accounts,
  poolMode,
  folderPath,
  mediaSiblings,
  directTokens,
  readOnly = false,
  onClose,
  onSelectFile,
  onShareFile,
  onToggleStar,
  onMoveAccount,
  onUpdateNote,
  onDeleteFile,
  onRenameFile,
  onOpenFolder,
}: {
  file: DriveFile
  accounts: DriveAccount[]
  poolMode: PoolMode
  folderPath: DriveFolder[]
  mediaSiblings?: DriveFile[]
  directTokens?: Record<string, DirectAccountToken>
  readOnly?: boolean
  onClose: () => void
  onSelectFile?: (fileId: string) => void
  onShareFile?: (file: DriveFile) => void
  onToggleStar: (fileId: string) => void
  onMoveAccount: (fileId: string, targetAccountId: string) => void
  onUpdateNote: (fileId: string, nextLine: string) => void
  onDeleteFile: (fileId: string) => void
  onRenameFile: (fileId: string, nextName: string) => void
  onOpenFolder: (folderId: string) => void
}) {
  const [pageIndex, setPageIndex] = useState(1)
  const [draftLine, setDraftLine] = useState('')
  const [isPlaying, setIsPlaying] = useState(false)
  const [videoProgress, setVideoProgress] = useState(28)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [isEditingName, setIsEditingName] = useState(false)
  const [draftName, setDraftName] = useState(file.name)
  const [copiedCode, setCopiedCode] = useState(false)
  const [fastMediaUrl, setFastMediaUrl] = useState<string | null>(null)
  const touchStartRef = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    setPageIndex(1)
    setDraftLine('')
    setIsPlaying(false)
    setVideoProgress(28)
    setConfirmDelete(false)
    setIsEditingName(false)
    setDraftName(file.name)
    setCopiedCode(false)
  }, [file.id, file.name])

  const ownerAccount = accounts.find((acc) => acc.id === file.accountId) ?? accounts[0]
  const totalPages = file.pages ?? 8
  const paletteSwatches =
    file.palette && file.palette.length > 0
      ? file.palette
      : ['#E89B6C', '#4B6B94', '#F5E6D8', '#222834']
  const displayTitle = formatFileTitle(file.name)
  const viewerFormat = detectViewerFormat(file)
  const ext = getFileExtension(file.name)

  // Swipe left/right navigation strictly for Photos & Videos in the same folder (not PDFs)
  const siblings = mediaSiblings ?? []
  const currentMediaIdx = siblings.findIndex((item) => item.id === file.id)
  const isMediaGallery =
    (viewerFormat === 'image' || viewerFormat === 'video') &&
    siblings.length > 1 &&
    currentMediaIdx >= 0 &&
    Boolean(onSelectFile)

  // Direct Google CDN media read + Blob LRU cache + adjacent swipe preloading
  useEffect(() => {
    let cancelled = false
    const cacheKey = `${file.accountId}:${file.externalId || file.id}:${file.mimeType || ''}`
    const cached = getCachedMediaUrl(cacheKey)
    setFastMediaUrl(cached)

    if (isMediaGallery) {
      prefetchAdjacentMedia(siblings, currentMediaIdx, directTokens)
    }

    const canFetchDirectBlob =
      (viewerFormat === 'image' ||
        viewerFormat === 'vector' ||
        viewerFormat === 'audio' ||
        viewerFormat === 'pdf' ||
        viewerFormat === 'slides') &&
      file.sizeMb <= 25

    if (!canFetchDirectBlob || cached) return

    void fetchFastMediaBlobUrl(file, directTokens).then((resolved) => {
      if (!cancelled && resolved) {
        setFastMediaUrl(resolved)
      }
    })

    return () => {
      cancelled = true
    }
  }, [currentMediaIdx, directTokens, file, isMediaGallery, siblings, viewerFormat])

  const activePreviewUrl = fastMediaUrl || file.previewUrl

  const goPrevMedia = () => {
    if (!isMediaGallery || !onSelectFile) return
    const prevIdx = (currentMediaIdx - 1 + siblings.length) % siblings.length
    onSelectFile(siblings[prevIdx].id)
  }

  const goNextMedia = () => {
    if (!isMediaGallery || !onSelectFile) return
    const nextIdx = (currentMediaIdx + 1) % siblings.length
    onSelectFile(siblings[nextIdx].id)
  }

  useEffect(() => {
    if (!isMediaGallery || !onSelectFile) return
    const handleArrowNav = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault()
        const prevIdx = (currentMediaIdx - 1 + siblings.length) % siblings.length
        onSelectFile(siblings[prevIdx].id)
      } else if (event.key === 'ArrowRight') {
        event.preventDefault()
        const nextIdx = (currentMediaIdx + 1) % siblings.length
        onSelectFile(siblings[nextIdx].id)
      }
    }
    window.addEventListener('keydown', handleArrowNav)
    return () => window.removeEventListener('keydown', handleArrowNav)
  }, [isMediaGallery, currentMediaIdx, siblings, onSelectFile])

  const handleStageTouchStart = (e: React.TouchEvent) => {
    if (!isMediaGallery || e.touches.length !== 1) return
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }

  const handleStageTouchEnd = (e: React.TouchEvent) => {
    if (!isMediaGallery || !touchStartRef.current || e.changedTouches.length !== 1) return
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y
    touchStartRef.current = null
    if (Math.abs(dx) >= 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) goNextMedia()
      else goPrevMedia()
    }
  }

  const handleDownload = async () => {
    const directBlob = await fetchFastMediaBlobUrl(file, directTokens)
    const downloadHref =
      directBlob ||
      (file.isLiveGoogleItem && file.previewUrl ? `${file.previewUrl}&download=1` : file.previewUrl)
    if (downloadHref) {
      const a = document.createElement('a')
      a.href = downloadHref
      a.download = file.name
      document.body.appendChild(a)
      a.click()
      a.remove()
      return
    }
    const content =
      file.textContent ??
      (file.noteBody ? file.noteBody.join('\n') : `${file.name}\n\n${file.summary}`)
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  }

  const handleOpenWithExternalApp = async () => {
    // 1. Inside the Android APK, resolve a short-lived signed HTTPS stream link and trigger Android OS "Open With" chooser (Gallery, VLC, PDF Reader)
    if (isNativeAndroidApp()) {
      if (file.previewUrl?.startsWith('/api/share/content')) {
        openExternalUrlOnMobile(file.previewUrl, file.name, file.mimeType || '*/*')
        return
      }
      if (file.externalId && file.accountId && file.accountId !== 'shared') {
        try {
          const res = await fetch('/api/google/open-link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              accountId: file.accountId,
              fileId: file.externalId,
              mimeType: file.mimeType,
              name: file.name,
            }),
          })
          if (res.ok) {
            const json = (await res.json()) as { url?: string }
            if (json.url) {
              openExternalUrlOnMobile(json.url, file.name, file.mimeType || '*/*')
              return
            }
          }
        } catch {
          // fall through to standard share/open below
        }
      }
    }

    // 2. Prefer Web Share OS sheet (Gallery, Drive, PDF Viewer, Docs, etc.) when supported
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        if (file.previewUrl) {
          const res = await fetch(file.previewUrl)
          const blob = await res.blob()
          const shareFile = new File([blob], file.name, {
            type: file.mimeType || blob.type || 'application/octet-stream',
          })
          if (!navigator.canShare || navigator.canShare({ files: [shareFile] })) {
            await navigator.share({ files: [shareFile], title: file.name })
            return
          }
        }
        if (file.webViewLink) {
          await navigator.share({ title: file.name, url: file.webViewLink })
          return
        }
      } catch {
        // User cancelled or file-share unsupported; fall back to browser/OS handler below
      }
    }

    // 2. Open directly in a new tab so browser/OS launches the default handler (Drive, PDF, Gallery, Media Player)
    if (file.previewUrl) {
      window.open(file.previewUrl, '_blank', 'noopener,noreferrer')
      return
    }
    if (file.webViewLink) {
      window.open(file.webViewLink, '_blank', 'noopener,noreferrer')
      return
    }

    // 3. For inline text/notes without a binary URL, open a Blob tab in the browser
    const content =
      file.textContent ??
      (file.noteBody ? file.noteBody.join('\n') : `${file.name}\n\n${file.summary}`)
    const blob = new Blob([content], { type: file.mimeType || 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    window.open(url, '_blank', 'noopener,noreferrer')
  }

  return (
    <GlassModalShell
      labelledBy="file-viewer-title"
      onClose={onClose}
      maxWidthClass="max-w-[1060px]"
      className="flex max-h-[92vh] flex-col overflow-hidden rounded-[28px]"
    >
      {/* Top Drive Viewer Bar */}
      <div className="flex flex-col gap-3 border-b glass-divider px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex w-full min-w-0 items-center gap-3 sm:flex-1">
          <div className="shrink-0">
            <FilePocketThumb kind={file.kind} size="sm" />
          </div>
          <div className="min-w-0 flex-1">
            {isEditingName ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (draftName.trim()) {
                    onRenameFile(file.id, draftName.trim())
                  }
                  setIsEditingName(false)
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  aria-label="Rename file"
                  className="glass-input h-8 w-full max-w-[280px] rounded-lg px-2.5 text-xs font-semibold outline-none"
                />
                <button
                  type="submit"
                  className="glass-btn-primary shrink-0 rounded-full px-3 py-1 text-[11px] font-semibold text-white"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(file.name)
                    setIsEditingName(false)
                  }}
                  className="glass-btn shrink-0 rounded-full px-2.5 py-1 text-[11px]"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <h2 id="file-viewer-title" className="truncate text-sm font-semibold sm:text-base">
                  {file.name}
                </h2>
                {!readOnly && (
                  <button
                    type="button"
                    onClick={() => setIsEditingName(true)}
                    className="glass-btn shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium glass-muted hover:text-current"
                  >
                    Rename
                  </button>
                )}
              </div>
            )}
            <div className="mt-0.5 flex items-center gap-1.5 overflow-hidden whitespace-nowrap text-[11px] glass-muted">
              <span className="shrink-0">{ext || file.kind}</span>
              <span className="shrink-0">•</span>
              <span className="shrink-0">{file.sizeLabel}</span>
              <span className="shrink-0">•</span>
              {ownerAccount && poolMode === 'split' ? (
                <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium">
                  <GoogleDriveMark size={12} />
                  <span className="truncate">{ownerAccount.email}</span>
                </span>
              ) : (
                <span className="inline-flex min-w-0 items-center gap-1 truncate font-medium">
                  <GoogleDriveMark size={12} />
                  <span className="truncate">Unified Bucket</span>
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close file viewer"
            className="glass-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full sm:hidden"
          >
            <UiIcon name="close" size={17} />
          </button>
        </div>

        <div className="flex w-full items-center gap-2 overflow-x-auto pb-0.5 sm:w-auto sm:shrink-0 sm:pb-0">
          <button
            type="button"
            onClick={handleOpenWithExternalApp}
            aria-label="Open file with external app or viewer"
            className="glass-btn-primary flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-white"
          >
            <UiIcon name="external" size={14} />
            <span>Open</span>
          </button>
          <button
            type="button"
            onClick={handleDownload}
            aria-label="Download file"
            className="glass-btn flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
          >
            <UiIcon name="download" size={14} />
            <span className="hidden sm:inline">Download</span>
          </button>
          {!readOnly && onShareFile && (
            <button
              type="button"
              onClick={() => onShareFile(file)}
              aria-label="Share file via Pails link"
              className="glass-btn flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium"
            >
              <UiIcon name="shared" size={14} />
              <span className="hidden sm:inline">Share</span>
            </button>
          )}
          {!readOnly && (
            <button
              type="button"
              onClick={() => onToggleStar(file.id)}
              aria-pressed={Boolean(file.starred)}
              className={`glass-btn flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-xs font-medium ${
                file.starred ? 'text-amber-500' : ''
              }`}
            >
              <UiIcon name="star" size={15} filled={Boolean(file.starred)} />
              <span className="hidden sm:inline">{file.starred ? 'Starred' : 'Star'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close file viewer"
            className="glass-btn hidden h-9 w-9 shrink-0 items-center justify-center rounded-full sm:flex"
          >
            <UiIcon name="close" size={17} />
          </button>
        </div>
      </div>

      {/* Viewer Body: Left Universal Content Stage + Right Drive Inspector */}
      <div className="grid min-h-0 flex-1 overflow-y-auto lg:grid-cols-[minmax(0,1fr)_310px]">
        {/* Left Preview Stage (supports swipe left/right between photos & videos in same folder) */}
        <div
          className="relative flex flex-col justify-between p-4 sm:p-7"
          style={isMediaGallery ? { touchAction: 'pan-y' } : undefined}
          onTouchStart={handleStageTouchStart}
          onTouchEnd={handleStageTouchEnd}
        >
          {isMediaGallery && (
            <div className="mb-2.5 flex items-center justify-between gap-2 text-[11px]">
              <span className="glass-pill rounded-full px-3 py-1 font-medium">
                {currentMediaIdx + 1} / {siblings.length} in folder · Swipe or use arrows
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={goPrevMedia}
                  aria-label="Previous photo or video in folder"
                  className="glass-btn flex h-8 w-8 items-center justify-center rounded-full"
                >
                  <UiIcon name="arrow-left" size={14} />
                </button>
                <button
                  type="button"
                  onClick={goNextMedia}
                  aria-label="Next photo or video in folder"
                  className="glass-btn flex h-8 w-8 items-center justify-center rounded-full"
                >
                  <UiIcon name="arrow-right" size={14} />
                </button>
              </div>
            </div>
          )}
          {viewerFormat === 'image' ? (
            <div className="glass-subpanel relative flex min-h-[280px] flex-1 flex-col justify-between overflow-hidden rounded-[22px] p-5 sm:min-h-[360px]">
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#f6a570]/25 via-[#7ba2f0]/20 to-[#1e293b]/30" />
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2">
                <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium">
                  High-Res Image Preview
                </span>
                <span className="glass-pill rounded-full px-3 py-1 text-[11px]">
                  {file.dimensions ?? (file.mimeType || 'Image Asset')}
                </span>
              </div>
              {activePreviewUrl ? (
                <div className="relative z-10 my-5 flex flex-1 items-center justify-center overflow-hidden rounded-[18px] border border-white/40 bg-black/20 p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={activePreviewUrl}
                    alt={file.name}
                    className="max-h-[360px] w-auto max-w-full rounded-xl object-contain shadow-lg"
                  />
                </div>
              ) : (
                <div
                  className="relative z-10 my-6 mx-auto flex aspect-[16/10] w-full max-w-[440px] flex-col justify-end overflow-hidden rounded-[18px] border border-white/75 p-5 text-white shadow-xl"
                  style={{
                    background: `linear-gradient(135deg, ${paletteSwatches[1] ?? '#2c3a57'}, ${paletteSwatches[0] ?? '#e89b6c'})`,
                  }}
                >
                  <div className="absolute right-7 top-6 h-12 w-12 rounded-full bg-amber-200/80 blur-[1px]" />
                  <div className="absolute -bottom-8 -left-6 h-32 w-48 rotate-12 rounded-[28px] bg-[#1e293b]/55" />
                  <div className="absolute -bottom-10 right-2 h-36 w-52 -rotate-12 rounded-[28px] bg-[#334155]/65" />
                  <div className="relative z-10">
                    <p className="text-[10px] uppercase tracking-[0.2em] text-white/80">
                      Google Drive Media Stream
                    </p>
                    <p className="mt-1 font-serif text-xl">{displayTitle}</p>
                  </div>
                </div>
              )}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="glass-muted">{file.summary}</span>
                <div className="flex items-center gap-1.5" aria-label="Extracted color palette">
                  {paletteSwatches.map((hex) => (
                    <span
                      key={hex}
                      title={hex}
                      className="h-4 w-4 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : viewerFormat === 'video' ? (
            <div className="glass-subpanel relative flex min-h-[300px] flex-1 flex-col justify-between overflow-hidden rounded-[22px] p-5 sm:min-h-[360px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium">
                  Video Stream · {ext || 'MP4'}
                </span>
                <span className="glass-pill rounded-full px-3 py-1 text-[11px]">
                  {file.dimensions ?? file.sizeLabel}
                </span>
              </div>

              {file.previewUrl ? (
                <div className="my-5 overflow-hidden rounded-[20px] border border-white/30 bg-black shadow-2xl">
                  <video
                    src={file.previewUrl}
                    controls
                    playsInline
                    className="max-h-[360px] w-full object-contain"
                  />
                </div>
              ) : (
                <div className="relative my-5 mx-auto flex aspect-[16/9] w-full max-w-[480px] flex-col justify-between overflow-hidden rounded-[20px] border border-white/30 bg-gradient-to-br from-[#131428] via-[#26215c] to-[#4c1d95] p-5 text-white shadow-2xl">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.18em] text-white/75">
                    <span>Drive Cinema Player</span>
                    <span>{isPlaying ? 'Playing' : 'Paused'}</span>
                  </div>

                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      aria-label={isPlaying ? 'Pause video preview' : 'Play video preview'}
                      className="flex h-14 w-14 items-center justify-center rounded-full border border-white/45 bg-white/20 text-white backdrop-blur-md transition hover:scale-105 hover:bg-white/30"
                    >
                      <UiIcon name={isPlaying ? 'pause' : 'play'} size={22} filled />
                    </button>
                  </div>

                  <div>
                    <p className="mb-2 truncate font-serif text-lg">{displayTitle}</p>
                    <div className="flex items-center gap-3 text-[10px] text-white/80">
                      <span>
                        00:{String(Math.round((videoProgress / 100) * 58)).padStart(2, '0')}
                      </span>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={videoProgress}
                        onChange={(e) => setVideoProgress(Number(e.target.value))}
                        aria-label="Video timeline scrub"
                        className="h-1.5 flex-1 cursor-pointer accent-[#fb923c]"
                      />
                      <span>02:18</span>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-xs glass-muted">{file.summary}</p>
            </div>
          ) : viewerFormat === 'audio' ? (
            <div className="glass-subpanel flex min-h-[300px] flex-1 flex-col justify-between rounded-[22px] p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium">
                  Audio Track · {ext || 'AUDIO'}
                </span>
                <span className="text-[11px] glass-muted">{file.sizeLabel}</span>
              </div>
              <div className="my-6 flex flex-col items-center justify-center gap-4 rounded-[20px] border glass-divider bg-gradient-to-br from-[#1f2937] via-[#312e81] to-[#4c1d95] p-6 text-white shadow-xl">
                <span className="flex h-16 w-16 items-center justify-center rounded-full border border-white/35 bg-white/15">
                  <UiIcon name="play" size={24} filled />
                </span>
                <p className="text-center font-serif text-xl">{displayTitle}</p>
                {activePreviewUrl ? (
                  <audio src={activePreviewUrl} controls className="w-full max-w-md" />
                ) : (
                  <p className="text-xs text-white/75">Audio stream ready across pooled Drive</p>
                )}
              </div>
              <p className="text-xs glass-muted">{file.summary}</p>
            </div>
          ) : viewerFormat === 'spreadsheet' ? (
            <div className="glass-subpanel flex min-h-[300px] flex-1 flex-col justify-between rounded-[22px] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="glass-success-badge rounded-full px-3 py-1 text-[11px] font-semibold">
                  Spreadsheet Viewer · {ext || 'SHEET'}
                </span>
                <span className="text-[11px] glass-muted">Tabular Grid Preview</span>
              </div>
              {(() => {
                const rows = parseCsvPreview(
                  file.textContent ||
                    `Column,Value,Notes\nDocument,${file.name},${file.sizeLabel}\nDrive Account,${ownerAccount?.email ?? 'Unified Pool'},Synced`,
                )
                const headers = rows[0] ?? []
                const body = rows.slice(1)
                return (
                  <div className="glass-card my-4 overflow-x-auto rounded-2xl">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b glass-divider text-[10px] uppercase tracking-wider glass-muted">
                        <tr>
                          {headers.map((h, i) => (
                            <th key={i} className="px-3.5 py-2.5 font-semibold">
                              {h || `Col ${i + 1}`}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--glass-divider)]">
                        {body.map((row, rIdx) => (
                          <tr key={rIdx} className="glass-surface-hover">
                            {headers.map((_, cIdx) => (
                              <td key={cIdx} className="px-3.5 py-2">
                                {row[cIdx] ?? ''}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
              })()}
              <p className="text-xs glass-muted">{file.summary}</p>
            </div>
          ) : viewerFormat === 'code' ? (
            <div className="glass-subpanel flex min-h-[300px] flex-1 flex-col justify-between rounded-[22px] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium">
                  Source / Data File · {ext || 'TEXT'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(file.textContent ?? file.summary)
                    setCopiedCode(true)
                    window.setTimeout(() => setCopiedCode(false), 1800)
                  }}
                  className="glass-btn rounded-full px-3 py-1 text-[11px] font-medium"
                >
                  {copiedCode ? 'Copied' : 'Copy content'}
                </button>
              </div>
              <pre className="my-4 max-h-[340px] overflow-auto rounded-2xl border border-white/20 bg-[#141722] p-4 font-mono text-[11px] leading-5 text-slate-100">
                <code>{file.textContent ?? file.summary}</code>
              </pre>
              <p className="text-xs glass-muted">{file.summary}</p>
            </div>
          ) : viewerFormat === 'note' ? (
            <div className="glass-subpanel flex min-h-[300px] flex-1 flex-col justify-between rounded-[22px] p-5 sm:p-7">
              <div>
                <div className="flex items-center justify-between border-b glass-divider pb-3">
                  <span className="glass-success-badge rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em]">
                    Synced Drive Document · {ext || 'DOC'}
                  </span>
                  <span className="text-[11px] glass-muted">Read & Write Enabled</span>
                </div>
                <h3 className="mt-4 font-serif text-2xl">{displayTitle}</h3>
                <p className="mt-1 text-xs glass-muted">{file.summary}</p>
                {file.textContent ? (
                  <div className="glass-card mt-4 max-h-[260px] overflow-y-auto whitespace-pre-wrap rounded-2xl p-4 text-xs leading-6 sm:text-sm">
                    {file.textContent}
                  </div>
                ) : (
                  <div className="mt-5 space-y-2.5 text-xs leading-6 sm:text-sm">
                    {(file.noteBody ?? [file.summary]).map((line, idx) => (
                      <p key={idx} className="glass-card rounded-xl px-3.5 py-2.5">
                        {line}
                      </p>
                    ))}
                  </div>
                )}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!draftLine.trim()) return
                  onUpdateNote(file.id, draftLine.trim())
                  setDraftLine('')
                }}
                className="mt-5 flex gap-2"
              >
                <input
                  value={draftLine}
                  onChange={(e) => setDraftLine(e.target.value)}
                  placeholder="Add a quick note line to this document..."
                  aria-label="New note line"
                  className="glass-input h-10 min-w-0 flex-1 rounded-full px-4 text-xs outline-none"
                />
                <button
                  type="submit"
                  disabled={!draftLine.trim()}
                  className="glass-btn-primary rounded-full px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"
                >
                  Save Note
                </button>
              </form>
            </div>
          ) : viewerFormat === 'vector' ? (
            <div className="glass-subpanel flex min-h-[300px] flex-1 flex-col justify-between rounded-[22px] p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium">
                  Vector Artboard · 100%
                </span>
                <span className="text-[11px] glass-muted">SVG / Bezier Paths</span>
              </div>
              <div className="my-5 flex items-center justify-center rounded-[18px] border border-white/65 bg-white/85 p-6">
                {activePreviewUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activePreviewUrl}
                    alt={file.name}
                    className="max-h-[280px] w-auto max-w-full object-contain"
                  />
                ) : (
                  <svg viewBox="0 0 320 160" className="h-44 w-full max-w-[380px]">
                    <defs>
                      <linearGradient id="vecGrad" x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#c084fc" />
                        <stop offset="100%" stopColor="#ec4899" />
                      </linearGradient>
                    </defs>
                    <rect
                      x="18"
                      y="18"
                      width="284"
                      height="124"
                      rx="16"
                      fill="none"
                      stroke="#cbd5e1"
                      strokeDasharray="4 4"
                    />
                    <path
                      d="M48 118 C 96 26, 224 26, 272 118"
                      fill="none"
                      stroke="url(#vecGrad)"
                      strokeWidth="4"
                    />
                    <line x1="48" y1="118" x2="96" y2="26" stroke="#9333ea" strokeWidth="1.2" />
                    <line x1="272" y1="118" x2="224" y2="26" stroke="#9333ea" strokeWidth="1.2" />
                    <circle cx="96" cy="26" r="4.5" fill="#fff" stroke="#9333ea" strokeWidth="2" />
                    <circle cx="224" cy="26" r="4.5" fill="#fff" stroke="#9333ea" strokeWidth="2" />
                    <rect x="43" y="113" width="10" height="10" rx="2" fill="#7e22ce" />
                    <rect x="267" y="113" width="10" height="10" rx="2" fill="#7e22ce" />
                  </svg>
                )}
              </div>
              <p className="text-xs glass-muted">{file.summary}</p>
            </div>
          ) : viewerFormat === 'binary' ? (
            <div className="glass-subpanel flex min-h-[300px] flex-1 flex-col justify-between rounded-[22px] p-5 sm:p-7">
              <div className="flex items-center justify-between">
                <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium">
                  Universal File Inspector · {ext || 'FILE'}
                </span>
                <span className="text-[11px] glass-muted">{file.sizeLabel}</span>
              </div>
              <div className="glass-card my-6 flex flex-col items-center gap-3 rounded-2xl p-8 text-center">
                <FilePocketThumb kind={file.kind} size="lg" />
                <h4 className="font-serif text-xl">{file.name}</h4>
                <p className="max-w-sm text-xs leading-5 glass-muted">
                  {file.mimeType || 'Binary document'} stored securely in{' '}
                  <strong>{ownerAccount?.email ?? 'your unified pool'}</strong>. Download or open
                  directly in Google Drive.
                </p>
                <div className="mt-2 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenWithExternalApp}
                    className="glass-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
                  >
                    <UiIcon name="external" size={14} />
                    Open With App
                  </button>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="glass-btn inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                  >
                    <UiIcon name="download" size={14} />
                    Download File
                  </button>
                </div>
              </div>
              <p className="text-xs glass-muted">{file.summary}</p>
            </div>
          ) : (
            /* PDF & Presentation Document Preview */
            <div className="glass-subpanel flex min-h-[300px] flex-1 flex-col justify-between rounded-[22px] p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium">
                  {viewerFormat === 'slides' ? 'Presentation Deck' : 'PDF Document'} ·{' '}
                  {file.previewUrl ? file.sizeLabel : `Page ${pageIndex} of ${totalPages}`}
                </span>
                {!file.previewUrl && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={pageIndex <= 1}
                      onClick={() => setPageIndex((p) => Math.max(1, p - 1))}
                      className="glass-btn rounded-full px-2.5 py-1 text-[11px] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Prev
                    </button>
                    <button
                      type="button"
                      disabled={pageIndex >= totalPages}
                      onClick={() => setPageIndex((p) => Math.min(totalPages, p + 1))}
                      className="glass-btn rounded-full px-2.5 py-1 text-[11px] disabled:cursor-not-allowed disabled:opacity-45"
                    >
                      Next
                    </button>
                  </div>
                )}
              </div>
              {activePreviewUrl ? (
                <iframe
                  title={file.name}
                  src={activePreviewUrl}
                  className="my-4 h-[380px] w-full rounded-[18px] border border-white/60 bg-white"
                />
              ) : (
                <div className="my-5 mx-auto w-full max-w-[460px] rounded-[18px] border border-white/85 bg-white/95 p-6 text-zinc-800 shadow-lg">
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
                    <span className="rounded-md bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">
                      {viewerFormat === 'slides' ? 'SLIDE' : 'SECTION'}{' '}
                      {String(pageIndex).padStart(2, '0')}
                    </span>
                    <span className="text-[10px] text-zinc-400">{file.sizeLabel}</span>
                  </div>
                  <h4 className="mt-4 font-serif text-xl text-zinc-900">{displayTitle}</h4>
                  <p className="mt-2 text-xs leading-5 text-zinc-600">{file.summary}</p>
                  <div className="mt-4 grid grid-cols-2 gap-2.5">
                    <div className="h-14 rounded-xl bg-gradient-to-br from-orange-100 to-amber-50 p-2.5">
                      <div className="h-1.5 w-10 rounded-full bg-orange-300" />
                      <div className="mt-2 h-1.5 w-16 rounded-full bg-orange-200" />
                    </div>
                    <div className="h-14 rounded-xl bg-gradient-to-br from-blue-50 to-indigo-50 p-2.5">
                      <div className="h-1.5 w-12 rounded-full bg-blue-300" />
                      <div className="mt-2 h-1.5 w-14 rounded-full bg-blue-200" />
                    </div>
                  </div>
                </div>
              )}
              <p className="text-xs glass-muted">
                Stored on {ownerAccount?.label} ({ownerAccount?.email})
              </p>
            </div>
          )}
        </div>

        {/* Right Inspector & Cross-Drive Storage Controls */}
        <div className="flex flex-col justify-between border-t glass-divider p-5 lg:border-l lg:border-t-0">
          <div>
            <h3 className="font-serif text-lg">Drive Details</h3>
            <p className="mt-0.5 text-[11px] glass-muted">
              Location, owner & pooled storage routing
            </p>

            {/* Breadcrumb Path */}
            <div className="glass-surface-subtle mt-4 rounded-2xl p-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider glass-muted">
                Folder Path
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1 text-xs">
                {folderPath.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose()
                    }}
                    className="font-medium underline-offset-2 hover:underline"
                  >
                    All Drives (Root)
                  </button>
                ) : (
                  folderPath.map((fld, idx) => (
                    <React.Fragment key={fld.id}>
                      {idx > 0 && <span className="glass-muted">/</span>}
                      <button
                        type="button"
                        onClick={() => {
                          onClose()
                          onOpenFolder(fld.id)
                        }}
                        className="font-medium underline-offset-2 hover:underline"
                      >
                        {fld.name}
                      </button>
                    </React.Fragment>
                  ))
                )}
              </div>
            </div>

            {/* Storage Bucket Summary (or Per-Drive Move in Split mode) */}
            {poolMode === 'split' ? (
              <div className="mt-4">
                <p className="block text-[11px] font-semibold glass-muted">
                  Stored on Connected Google Drive
                </p>
                <div className="mt-2 space-y-1.5">
                  {accounts.map((acc) => {
                    const active = acc.id === file.accountId
                    const isPaused = acc.status === 'paused'
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        disabled={isPaused && !active}
                        onClick={() => onMoveAccount(file.id, acc.id)}
                        className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                          active
                            ? 'glass-control-active font-semibold'
                            : 'glass-btn disabled:cursor-not-allowed disabled:opacity-45'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <GoogleDriveMark size={14} />
                          <span className="truncate">{acc.email}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 text-[10px] glass-muted">
                          {isPaused ? (
                            <span className="glass-warning-badge rounded-full px-1.5 py-0.5 text-[9px] font-semibold">
                              Paused
                            </span>
                          ) : (
                            <span>{(acc.totalGb - acc.usedGb).toFixed(1)} GB free</span>
                          )}
                          {active && (
                            <span className="glass-accent-text flex h-4 w-4 items-center justify-center rounded-full">
                              <UiIcon name="check" size={12} />
                            </span>
                          )}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div className="glass-surface-subtle mt-3 rounded-2xl p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider glass-muted">
                  Storage Bucket
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-xs font-semibold">
                  <GoogleDriveMark size={13} />
                  <span>Unified Bucket (Auto-pooled)</span>
                </p>
              </div>
            )}

            <dl className="mt-5 space-y-2.5 border-t glass-divider pt-4 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="glass-muted">Owner</dt>
                <dd className="font-medium">{file.owner}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="glass-muted">Activity</dt>
                <dd className="font-medium">{file.uploadedAgo}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="glass-muted">Times opened</dt>
                <dd className="font-medium">{file.openedCount} views</dd>
              </div>
            </dl>
          </div>

          {/* Delete File with Confirmation */}
          {!readOnly && (
            <div className="mt-5 border-t glass-divider pt-4">
              {confirmDelete ? (
                <div className="glass-surface-subtle space-y-2.5 rounded-2xl p-3">
                  <p className="text-xs font-semibold glass-danger-text">Delete “{file.name}”?</p>
                  <p className="text-[11px] glass-muted">
                    Removes this file from your workspace and frees {file.sizeLabel} in your pool.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="glass-btn flex-1 rounded-full py-1.5 text-[11px] font-medium"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteFile(file.id)
                        onClose()
                      }}
                      className="flex-1 rounded-full bg-rose-600 py-1.5 text-[11px] font-semibold text-white transition hover:bg-rose-700"
                    >
                      Confirm Delete
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="glass-btn glass-danger-text flex w-full items-center justify-center gap-1.5 rounded-full py-2.5 text-xs font-semibold"
                >
                  <UiIcon name="trash" size={14} />
                  <span>Delete File</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </GlassModalShell>
  )
}

export function ConnectDriveModal({
  existingEmails,
  googleOAuthConfigured,
  onClose,
  onConnectAccount,
}: {
  existingEmails: string[]
  googleOAuthConfigured: boolean
  onClose: () => void
  onConnectAccount: (payload: {
    label: string
    email: string
    plan: string
    usedGb: number
    totalGb: number
  }) => void
}) {
  const [step, setStep] = useState<'account' | 'consent'>('account')
  const [email, setEmail] = useState('')
  const [label, setLabel] = useState('')
  const [totalGb, setTotalGb] = useState<number>(15)
  const [error, setError] = useState('')

  const availablePresets = SUGGESTED_GOOGLE_ACCOUNTS.filter(
    (preset) => !existingEmails.includes(preset.email.toLowerCase()),
  )

  const handleStartLiveGoogleAuth = (e: React.FormEvent) => {
    e.preventDefault()
    const clean = email.trim().toLowerCase()
    if (clean && !EMAIL_REGEX.test(clean)) {
      setError('Enter a valid Gmail or Google Workspace email address (e.g. name@gmail.com).')
      return
    }
    if (clean && existingEmails.includes(clean)) {
      setError('That Google Drive account is already in your storage pool.')
      return
    }
    setError('')
    const params = new URLSearchParams()
    if (clean) params.set('email', clean)
    if (label.trim()) params.set('label', label.trim())
    if (isNativeAndroidApp()) {
      params.set('mobile', '1')
      const authUrl = `/api/google/auth?${params.toString()}`
      if (openGoogleAuthInMobile(authUrl)) {
        onClose()
        return
      }
    }
    window.location.href = `/api/google/auth?${params.toString()}`
  }

  const handleContinueToConsent = (e: React.FormEvent) => {
    e.preventDefault()
    if (googleOAuthConfigured) {
      handleStartLiveGoogleAuth(e)
      return
    }
    const clean = email.trim().toLowerCase()
    if (!EMAIL_REGEX.test(clean)) {
      setError('Enter a valid Gmail or Google Workspace email address (e.g. name@gmail.com).')
      return
    }
    if (existingEmails.includes(clean)) {
      setError('That Google Drive account is already in your storage pool.')
      return
    }
    setError('')
    setStep('consent')
  }

  return (
    <GlassModalShell
      labelledBy="connect-drive-title"
      onClose={onClose}
      maxWidthClass="max-w-[490px]"
      className="max-h-[92vh] overflow-y-auto rounded-[28px] p-6 sm:p-8"
    >
      <div className="flex items-start justify-between">
        <div className="glass-icon-tile flex h-13 w-13 items-center justify-center rounded-[18px]">
          <GoogleDriveMark size={28} />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Google Drive connection dialog"
          className="glass-btn flex h-9 w-9 items-center justify-center rounded-full"
        >
          <UiIcon name="close" size={16} />
        </button>
      </div>

      {step === 'account' ? (
        <form onSubmit={handleContinueToConsent} noValidate className="mt-5">
          <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
            {googleOAuthConfigured
              ? 'LIVE GOOGLE OAUTH · MULTI-ACCOUNT POOL'
              : 'STEP 1 OF 2 · GOOGLE ACCOUNT SIGN-IN'}
          </p>
          <h2 id="connect-drive-title" className="mt-1.5 font-serif text-3xl tracking-tight">
            Connect a Google Drive
          </h2>
          <p className="mt-2 text-xs leading-5 glass-muted">
            Sign in with any Gmail or Google Workspace email ID to combine its free and total Drive
            capacity into one unified storage pool.
          </p>

          {!googleOAuthConfigured && availablePresets.length > 0 && (
            <div className="mt-4">
              <p className="text-[11px] font-semibold glass-muted">Quick-add sample accounts</p>
              <div className="mt-2 space-y-2">
                {availablePresets.map((preset) => (
                  <button
                    key={preset.email}
                    type="button"
                    onClick={() => {
                      setEmail(preset.email)
                      setLabel(preset.label)
                      setTotalGb(preset.totalGb)
                      setError('')
                    }}
                    className="glass-btn flex w-full items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs"
                  >
                    <span className="flex items-center gap-2.5">
                      <GoogleDriveMark size={16} />
                      <span>
                        <strong className="block font-semibold">{preset.email}</strong>
                        <span className="text-[11px] glass-muted">{preset.plan}</span>
                      </span>
                    </span>
                    <span className="glass-pill rounded-full px-2.5 py-1 text-[10px] font-semibold">
                      +{preset.totalGb} GB
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-4 space-y-3">
            <label className="block text-xs font-semibold">
              Preferred Gmail / Google Email ID
              <input
                type="email"
                value={email}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'connect-drive-email-error' : undefined}
                onChange={(e) => {
                  setEmail(e.target.value)
                  if (error) setError('')
                }}
                placeholder="you@gmail.com"
                className="glass-input mt-1.5 h-11 w-full rounded-xl px-3.5 text-xs font-normal outline-none"
              />
            </label>
            <div className={googleOAuthConfigured ? '' : 'grid grid-cols-2 gap-3'}>
              <label className="block text-xs font-semibold">
                Drive Nickname (Optional)
                <input
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Personal Drive"
                  className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none"
                />
              </label>
              {!googleOAuthConfigured && (
                <label className="block text-xs font-semibold">
                  Account Quota
                  <select
                    value={totalGb}
                    onChange={(e) => setTotalGb(Number(e.target.value))}
                    className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none"
                  >
                    <option value={15}>15 GB (Free Gmail)</option>
                    <option value={30}>30 GB (Workspace)</option>
                    <option value={100}>100 GB (Google One)</option>
                    <option value={200}>200 GB (Google One)</option>
                  </select>
                </label>
              )}
            </div>
          </div>

          {!googleOAuthConfigured && (
            <div className="glass-surface-subtle mt-4 rounded-2xl p-3 text-[11px] leading-5 glass-muted">
              Live Google sign-in activates automatically once{' '}
              <code className="font-mono font-semibold">GOOGLE_CLIENT_ID</code> &amp;{' '}
              <code className="font-mono font-semibold">GOOGLE_CLIENT_SECRET</code> are added. Until
              then, linking runs in local workspace mode.
            </div>
          )}

          {error && (
            <p
              id="connect-drive-email-error"
              className="glass-danger-text mt-3 text-xs font-medium"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            className="glass-btn-primary mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xs font-semibold text-white"
          >
            <GoogleDriveMark size={16} />
            {googleOAuthConfigured ? 'Sign in with Google & Connect' : 'Continue to Permissions'}
            <UiIcon name="arrow-right" size={15} />
          </button>

          <p className="mt-4 text-center text-[11px] glass-muted">
            By connecting, you agree to our{' '}
            <Link href="/terms-of-service" className="underline hover:text-current">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link href="/privacy-policy" className="underline hover:text-current">
              Privacy Policy
            </Link>
            .
          </p>
        </form>
      ) : (
        <div className="mt-5">
          <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
            STEP 2 OF 2 · DRIVE ACCESS PERMISSIONS
          </p>
          <h2 id="connect-drive-title" className="mt-1.5 font-serif text-2xl tracking-tight">
            Grant Pails access to {email}
          </h2>
          <p className="mt-1.5 text-xs leading-5 glass-muted">
            Review the Google Drive permissions requested before adding this account to your unified
            storage pool.
          </p>

          <div className="glass-surface-subtle mt-4 space-y-2.5 rounded-2xl p-4 text-xs">
            {[
              'View, upload, edit, organize, and manage Google Drive files and folders',
              'Read account storage quota and usage to combine into your unified pool',
              'Route new uploads automatically to connected drives with available free space',
            ].map((perm) => (
              <div key={perm} className="flex items-start gap-2.5">
                <span className="glass-success-badge mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full">
                  <UiIcon name="check" size={11} />
                </span>
                <span>{perm}</span>
              </div>
            ))}
          </div>

          <p className="mt-3 text-[11px] glass-muted">
            You can pause synchronization or disconnect this account at any time from Workspace
            Settings.
          </p>

          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              onClick={() => setStep('account')}
              className="glass-btn flex-1 rounded-full py-3 text-xs font-semibold"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => {
                onConnectAccount({
                  label: label.trim() || email.split('@')[0],
                  email: email.trim().toLowerCase(),
                  plan:
                    totalGb >= 100 ? `Google One · ${totalGb} GB` : `Google Drive · ${totalGb} GB`,
                  usedGb: totalGb >= 100 ? 14.5 : 2.4,
                  totalGb,
                })
                onClose()
              }}
              className="glass-btn-primary flex flex-[2] items-center justify-center gap-2 rounded-full py-3 text-xs font-semibold text-white"
            >
              <GoogleDriveMark size={16} />
              Authorize & Add +{totalGb} GB Pool
            </button>
          </div>
        </div>
      )}
    </GlassModalShell>
  )
}

export function ProfileGlassModal({
  userName,
  userHandle,
  userRole,
  avatarGradient,
  glassTheme,
  onUpdateProfile,
  onPreviewTheme,
  onClose,
}: {
  userName: string
  userHandle: string
  userRole: string
  avatarGradient: string
  glassTheme: GlassThemeId
  onUpdateProfile: (next: {
    name: string
    handle: string
    role: string
    avatarGradient: string
    glassTheme: GlassThemeId
  }) => void
  onPreviewTheme?: (theme: GlassThemeId) => void
  onClose: () => void
}) {
  const [name, setName] = useState(userName)
  const [handle, setHandle] = useState(userHandle)
  const [role, setRole] = useState(userRole)
  const [grad, setGrad] = useState(avatarGradient)
  const [draftTheme, setDraftTheme] = useState<GlassThemeId>(glassTheme)
  const [copiedApk, setCopiedApk] = useState(false)

  const avatarChoices = [
    { label: 'Warm Amber Sunset', value: 'from-[#ea580c] to-[#f59e0b]' },
    { label: 'Rose Violet', value: 'from-[#ec4899] to-[#8b5cf6]' },
    { label: 'Azure Cyan', value: 'from-[#2563eb] to-[#06b6d4]' },
    { label: 'Emerald Teal', value: 'from-[#059669] to-[#14b8a6]' },
  ]

  const cancelAndRevert = () => {
    if (draftTheme !== glassTheme) {
      onPreviewTheme?.(glassTheme)
    }
    onClose()
  }

  const saveAndClose = (e: React.FormEvent) => {
    e.preventDefault()
    onUpdateProfile({
      name: name.trim() || 'Workspace',
      handle: handle.trim() || 'Not connected',
      role: role.trim() || 'Unified Bucket',
      avatarGradient: grad,
      glassTheme: draftTheme,
    })
    onClose()
  }

  return (
    <GlassModalShell
      labelledBy="profile-studio-title"
      onClose={cancelAndRevert}
      maxWidthClass="max-w-[580px]"
      className="max-h-[92vh] overflow-y-auto rounded-[28px] p-6 sm:p-8"
    >
      <form onSubmit={saveAndClose}>
        <div className="flex items-start justify-between">
          <div>
            <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
              PERSONAL PROFILE & GLASS STUDIO
            </p>
            <h2 id="profile-studio-title" className="mt-1 font-serif text-3xl tracking-tight">
              Profile & Atmosphere
            </h2>
            <p className="mt-1 text-xs glass-muted">
              Update your identity and pick a curated backdrop engineered for glassmorphism.
            </p>
          </div>
          <button
            type="button"
            onClick={cancelAndRevert}
            aria-label="Close profile dialog"
            className="glass-btn flex h-9 w-9 items-center justify-center rounded-full"
          >
            <UiIcon name="close" size={16} />
          </button>
        </div>

        {/* Live Identity Card */}
        <div className="glass-subpanel mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4">
          <div className="flex items-center gap-3.5">
            <span
              className={`flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br ${grad} text-lg font-bold text-white shadow-md`}
            >
              {(name.trim()[0] ?? 'E').toUpperCase()}
            </span>
            <div>
              <p className="text-sm font-semibold">{name.trim() || 'Workspace'}</p>
              <p className="text-xs glass-muted">
                {role.trim() || 'Unified Bucket'} · {handle.trim() || 'Not connected'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Avatar color">
            {avatarChoices.map((choice) => (
              <button
                key={choice.value}
                type="button"
                onClick={() => setGrad(choice.value)}
                aria-label={`Select ${choice.label} avatar gradient`}
                aria-pressed={grad === choice.value}
                className={`h-6 w-6 rounded-full bg-gradient-to-br ${choice.value} ${
                  grad === choice.value ? 'ring-2 ring-amber-500 ring-offset-2' : 'opacity-75'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Editable Profile Fields */}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="text-xs font-semibold">
            Your Name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={40}
              className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none"
            />
          </label>
          <label className="text-xs font-semibold">
            Title / Role
            <input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              maxLength={50}
              className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none"
            />
          </label>
          <label className="text-xs font-semibold">
            Primary Email
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              maxLength={60}
              className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none"
            />
          </label>
        </div>

        {/* Curated Glassmorphism Backgrounds */}
        <div className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-xl">Glassmorphism Backgrounds</h3>
            <span className="text-[11px] glass-muted">Click any atmosphere to preview live</span>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {GLASS_THEMES.map((theme) => {
              const active = draftTheme === theme.id
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    setDraftTheme(theme.id)
                    onPreviewTheme?.(theme.id)
                  }}
                  aria-pressed={active}
                  className={`rounded-2xl p-1.5 text-left transition ${
                    active ? 'glass-control-active ring-2 ring-[var(--glass-accent)]' : 'glass-btn'
                  }`}
                >
                  <span
                    className={`${theme.previewClass} relative block h-14 w-full overflow-hidden rounded-xl border glass-divider`}
                  >
                    <span className="absolute inset-2 rounded-lg border border-white/60 bg-white/30 backdrop-blur-xs" />
                    {active && (
                      <span className="absolute right-1.5 top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[var(--glass-accent)] text-white shadow-xs">
                        <UiIcon name="check" size={11} />
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 block truncate px-0.5 text-[11px] font-semibold">
                    {theme.name}
                  </span>
                  <span className="block truncate px-0.5 text-[9px] glass-muted">
                    {theme.subtitle}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Android Mobile APK Link in User Settings */}
        <div className="glass-subpanel mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="glass-success-badge rounded-full px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em]">
                {isNativeAndroidApp() ? 'Installed APK' : 'Android App'}
              </span>
              <span className="text-xs font-semibold">Unified Drive Mobile APK</span>
            </div>
            <p className="mt-1 text-[11px] glass-muted">
              Install on your Android phone to share photos &amp; videos straight from Gallery and
              open shared folders inside your app.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard?.writeText(ANDROID_APK_DOWNLOAD_URL)
                setCopiedApk(true)
                window.setTimeout(() => setCopiedApk(false), 2000)
              }}
              className="glass-btn rounded-full px-3 py-1.5 text-[11px] font-medium"
            >
              {copiedApk ? 'Copied Link' : 'Copy APK URL'}
            </button>
            <a
              href={ANDROID_APK_RELEASE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="glass-btn rounded-full px-3 py-1.5 text-[11px] font-medium"
            >
              Release
            </a>
            <a
              href={ANDROID_APK_DOWNLOAD_URL}
              download="UnifiedDrive-mobile.apk"
              target="_blank"
              rel="noopener noreferrer"
              className="glass-btn-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-white"
            >
              <UiIcon name="download" size={12} />
              <span>Download APK</span>
            </a>
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t glass-divider pt-4">
          <span className="text-[11px] glass-muted">Applies across every glass bar & button</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cancelAndRevert}
              className="glass-btn rounded-full px-4 py-2.5 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="glass-btn-primary rounded-full px-6 py-2.5 text-xs font-semibold text-white"
            >
              Save Profile & Theme
            </button>
          </div>
        </div>
      </form>
    </GlassModalShell>
  )
}

export function CreateItemModal({
  mode,
  poolMode,
  accounts,
  folders,
  defaultFolderId,
  onClose,
  onCreateFolder,
  onCreateFile,
  onUploadFiles,
}: {
  mode: 'folder' | 'file'
  poolMode: PoolMode
  accounts: DriveAccount[]
  folders: DriveFolder[]
  defaultFolderId: string | null
  onClose: () => void
  onCreateFolder: (payload: { name: string; parentId: string | null; accountId: string }) => void
  onCreateFile: (payload: {
    name: string
    kind: FileKind
    folderId: string
    accountId: string
    newFolderName?: string
  }) => void
  onUploadFiles: (
    files: File[],
    folderId: string,
    accountId: string,
    newFolderName?: string,
  ) => void
}) {
  const connectedAccounts = accounts.filter((acc) => acc.status === 'connected')
  const bestAccount = [...connectedAccounts].sort(
    (a, b) => b.totalGb - b.usedGb - (a.totalGb - a.usedGb),
  )[0]

  const [fileSubMode, setFileSubMode] = useState<'upload' | 'create'>('upload')
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [isDragging, setIsDragging] = useState(false)
  const [name, setName] = useState('')
  const [kind, setKind] = useState<FileKind>('PDF')
  const [accountId, setAccountId] = useState(bestAccount?.id ?? '')
  const [parentId, setParentId] = useState<string>(defaultFolderId ?? '')
  const [folderId, setFolderId] = useState<string>(defaultFolderId ?? 'unified-root')
  const [createNewFolderInline, setCreateNewFolderInline] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)

  const resolvedAccountId = poolMode === 'unified' ? (bestAccount?.id ?? '') : accountId
  const folderReady = !createNewFolderInline || Boolean(newFolderName.trim())

  const canSubmit =
    mode === 'folder'
      ? Boolean(name.trim() && connectedAccounts.length > 0 && resolvedAccountId)
      : fileSubMode === 'upload'
        ? Boolean(
            selectedFiles.length > 0 &&
            connectedAccounts.length > 0 &&
            resolvedAccountId &&
            folderReady,
          )
        : Boolean(name.trim() && connectedAccounts.length > 0 && resolvedAccountId && folderReady)

  const handleFilesPicked = (list: FileList | null) => {
    if (!list || list.length === 0) return
    setSelectedFiles((prev) => [...prev, ...Array.from(list)])
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    if (mode === 'folder') {
      onCreateFolder({
        name: name.trim(),
        parentId: parentId || null,
        accountId: resolvedAccountId,
      })
    } else if (fileSubMode === 'upload') {
      onUploadFiles(
        selectedFiles,
        createNewFolderInline ? 'unified-root' : folderId,
        resolvedAccountId,
        createNewFolderInline ? newFolderName.trim() : undefined,
      )
    } else {
      const ext =
        kind === 'PDF'
          ? '.pdf'
          : kind === 'Photos'
            ? '.png'
            : kind === 'Vectors'
              ? '.svg'
              : kind === 'Video'
                ? '.mp4'
                : '.doc'
      const finalName = name.trim().includes('.') ? name.trim() : `${name.trim()}${ext}`
      onCreateFile({
        name: finalName,
        kind,
        folderId: createNewFolderInline ? 'unified-root' : folderId,
        accountId: resolvedAccountId,
        newFolderName: createNewFolderInline ? newFolderName.trim() : undefined,
      })
    }
    onClose()
  }

  return (
    <GlassModalShell
      labelledBy="create-item-title"
      onClose={onClose}
      maxWidthClass="max-w-[480px]"
      className="max-h-[92vh] overflow-y-auto rounded-[26px] p-6 sm:p-7"
    >
      <form onSubmit={handleSubmit}>
        <div className="flex items-center justify-between">
          <h2 id="create-item-title" className="font-serif text-2xl">
            {mode === 'folder' ? 'Create New Folder' : 'Upload or Create File'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create dialog"
            className="glass-btn flex h-8 w-8 items-center justify-center rounded-full"
          >
            <UiIcon name="close" size={15} />
          </button>
        </div>

        {mode === 'file' && (
          <div className="glass-surface-subtle mt-4 grid grid-cols-2 gap-1 rounded-full p-1 text-xs">
            <button
              type="button"
              onClick={() => setFileSubMode('upload')}
              className={`rounded-full py-1.5 font-semibold transition ${
                fileSubMode === 'upload' ? 'glass-control-active' : 'glass-muted'
              }`}
            >
              Upload from Device
            </button>
            <button
              type="button"
              onClick={() => setFileSubMode('create')}
              className={`rounded-full py-1.5 font-semibold transition ${
                fileSubMode === 'create' ? 'glass-control-active' : 'glass-muted'
              }`}
            >
              New Quick Doc
            </button>
          </div>
        )}

        <div className="mt-4 space-y-3.5">
          {mode === 'file' && fileSubMode === 'upload' ? (
            <div>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={(e) => handleFilesPicked(e.target.files)}
                className="sr-only"
                aria-label="Choose files to upload"
              />
              <div
                onDragOver={(e) => {
                  e.preventDefault()
                  setIsDragging(true)
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault()
                  setIsDragging(false)
                  handleFilesPicked(e.dataTransfer.files)
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }
                }}
                className={`glass-subpanel flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition ${
                  isDragging
                    ? 'animate-drop-pulse border-[var(--glass-accent)] bg-[var(--glass-surface-hover)]'
                    : 'glass-divider hover:border-[var(--glass-accent)]'
                }`}
              >
                <span className="glass-icon-tile flex h-11 w-11 items-center justify-center rounded-2xl">
                  <UiIcon name="upload" size={20} className="glass-accent-text" />
                </span>
                <p className="mt-2.5 text-xs font-semibold">
                  Drop any file here, or click to browse
                </p>
                <p className="mt-1 text-[11px] glass-muted">
                  PDF, Docs, Sheets, Slides, Images, Video, Audio, Code, or Archives
                </p>
              </div>

              {selectedFiles.length > 0 && (
                <div className="mt-3 max-h-32 space-y-1.5 overflow-y-auto pr-1">
                  {selectedFiles.map((f, idx) => (
                    <div
                      key={`${f.name}-${idx}`}
                      className="glass-surface-subtle flex items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-xs"
                    >
                      <span className="min-w-0 flex-1 truncate font-medium">{f.name}</span>
                      <span className="shrink-0 text-[10px] glass-muted">
                        {f.size / (1024 * 1024) >= 1
                          ? `${(f.size / (1024 * 1024)).toFixed(1)} MB`
                          : `${Math.max(1, Math.round(f.size / 1024))} KB`}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={`Remove ${f.name}`}
                        className="glass-muted hover:text-current"
                      >
                        <UiIcon name="close" size={12} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <label className="block text-xs font-semibold">
              {mode === 'folder' ? 'Folder Name' : 'File or Note Title'}
              <input
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={mode === 'folder' ? 'e.g. Client Deliverables' : 'e.g. Brand Strategy'}
                className="glass-input mt-1.5 h-10 w-full rounded-xl px-3.5 text-xs font-normal outline-none"
              />
            </label>
          )}

          {mode === 'folder' ? (
            <label className="block text-xs font-semibold">
              Parent Folder
              <select
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none"
              >
                <option value="">Unified Bucket (Root)</option>
                {folders.map((fld) => (
                  <option key={fld.id} value={fld.id}>
                    {fld.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="space-y-3">
              {fileSubMode === 'create' && (
                <label className="block text-xs font-semibold">
                  Content Type
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as FileKind)}
                    className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none"
                  >
                    <option value="PDF">PDF Document</option>
                    <option value="Photos">Photo / Render</option>
                    <option value="Vectors">Vector Artwork</option>
                    <option value="Notes">Google Doc / Note</option>
                    <option value="Video">Video Clip</option>
                  </select>
                </label>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold">Bucket Destination</span>
                  <button
                    type="button"
                    onClick={() => setCreateNewFolderInline((v) => !v)}
                    className="glass-accent-text text-[11px] font-semibold hover:underline"
                  >
                    {createNewFolderInline ? 'Choose existing / bucket' : '+ New Folder'}
                  </button>
                </div>

                {createNewFolderInline ? (
                  <input
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="Enter new folder name..."
                    aria-label="New folder name"
                    className="glass-input mt-1.5 h-10 w-full rounded-xl px-3.5 text-xs font-normal outline-none"
                  />
                ) : (
                  <select
                    value={folderId}
                    onChange={(e) => setFolderId(e.target.value)}
                    aria-label="Bucket destination"
                    className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none"
                  >
                    <option value="unified-root">
                      Upload directly to Unified Bucket (No folder)
                    </option>
                    {folders.map((fld) => (
                      <option key={fld.id} value={fld.id}>
                        Folder: {fld.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>
          )}

          {poolMode === 'split' && (
            <label className="block text-xs font-semibold">
              Destination Google Drive Bucket
              <select
                value={accountId}
                disabled={connectedAccounts.length === 0}
                onChange={(e) => setAccountId(e.target.value)}
                className="glass-input mt-1.5 h-10 w-full rounded-xl px-3 text-xs font-normal outline-none disabled:cursor-not-allowed disabled:opacity-55"
              >
                {connectedAccounts.length === 0 ? (
                  <option value="">No active Google Drives</option>
                ) : (
                  connectedAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.email} ({Math.max(0, acc.totalGb - acc.usedGb).toFixed(1)} GB free)
                    </option>
                  ))
                )}
              </select>
            </label>
          )}

          {connectedAccounts.length === 0 && (
            <p className="glass-danger-text text-[11px] font-medium">
              No active Google Drive connected yet. Click &ldquo;Connect Drive&rdquo; in the top bar
              (or resume a paused Drive in Settings) before uploading or creating items.
            </p>
          )}
        </div>

        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="glass-btn rounded-full px-4 py-2.5 text-xs font-medium"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="glass-btn-primary rounded-full px-5 py-2.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            {mode === 'folder'
              ? 'Create Folder'
              : fileSubMode === 'upload'
                ? `Upload ${selectedFiles.length > 0 ? `(${selectedFiles.length})` : 'Files'}`
                : 'Add to Drive'}
          </button>
        </div>
      </form>
    </GlassModalShell>
  )
}

export function ShareLinkModal({
  target,
  onClose,
}: {
  target: {
    kind: 'folder' | 'file'
    accountId: string
    externalId?: string
    name: string
  }
  onClose: () => void
}) {
  const [shareUrl, setShareUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    const generate = async () => {
      if (!target.externalId) {
        setError(
          'This item is local only. Upload or create it while connected to Google Drive to generate a cloud share link.',
        )
        setLoading(false)
        return
      }
      setLoading(true)
      setError('')
      try {
        const res = await fetch('/api/share/create', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            kind: target.kind,
            accountId: target.accountId,
            externalId: target.externalId,
            name: target.name,
          }),
        })
        const json = (await res.json()) as { shareUrl?: string; error?: string }
        if (cancelled) return
        if (!res.ok || !json.shareUrl) {
          setError(json.error || 'Could not generate share link.')
        } else {
          setShareUrl(json.shareUrl)
        }
      } catch {
        if (!cancelled) setError('Network error while creating share link.')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    void generate()
    return () => {
      cancelled = true
    }
  }, [target])

  const handleCopy = async () => {
    if (!shareUrl) return
    await navigator.clipboard?.writeText(shareUrl)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2000)
  }

  const handleNativeShare = async () => {
    if (!shareUrl) return
    const title = `Shared via Pails: ${target.name}`
    const text =
      target.kind === 'folder'
        ? `Open the "${target.name}" folder directly in Unified Drive`
        : `Open ${target.name} in Unified Drive`
    if (shareLinkNatively(title, text, shareUrl)) return
    if (typeof navigator === 'undefined' || !navigator.share) return
    try {
      await navigator.share({
        title,
        text,
        url: shareUrl,
      })
    } catch {
      // user cancelled
    }
  }

  return (
    <GlassModalShell
      labelledBy="share-link-title"
      onClose={onClose}
      maxWidthClass="max-w-[520px]"
      className="max-h-[92vh] overflow-y-auto rounded-[28px] p-6 sm:p-7"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
            {target.kind === 'folder'
              ? 'ENTIRE FOLDER CLOUD SHARE URL'
              : 'SCOPED PAILS CLOUD SHARE'}
          </p>
          <h2 id="share-link-title" className="mt-1 font-serif text-2xl tracking-tight">
            Share “{target.name}”
          </h2>
          <p className="glass-muted mt-1 text-xs leading-5">
            {target.kind === 'folder'
              ? 'Send this single URL to share the entire folder, its subfolders, photos, videos, and files cleanly inside Pails—no Google Drive sign-in needed, and recipients can save it directly into their mobile app.'
              : 'Recipients open this exact file directly inside your Pails app—no Google Drive link, sign-in, or access to any other folders.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close share dialog"
          className="glass-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
        >
          <UiIcon name="close" size={15} />
        </button>
      </div>

      <div className="mt-5">
        {loading ? (
          <div className="glass-subpanel rounded-2xl p-5 text-center text-xs glass-muted">
            Generating encrypted Pails {target.kind} link...
          </div>
        ) : error ? (
          <div className="glass-subpanel rounded-2xl p-4 text-xs glass-danger-text">{error}</div>
        ) : (
          <div className="space-y-3">
            <div className="glass-surface-subtle flex items-center gap-2 rounded-2xl p-2">
              <input
                readOnly
                value={shareUrl}
                aria-label="Pails share link"
                onClick={(e) => e.currentTarget.select()}
                className="min-w-0 flex-1 bg-transparent px-2 text-xs outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="glass-btn-primary shrink-0 rounded-full px-4 py-2 text-xs font-semibold text-white"
              >
                {copied ? 'Copied!' : target.kind === 'folder' ? 'Copy Folder URL' : 'Copy Link'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] glass-muted">
              <span>Valid 30 days · Works in Browser &amp; Mobile APK</span>
              <div className="flex flex-wrap items-center gap-1.5">
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-current"
                >
                  <UiIcon name="external" size={12} />
                  <span>Preview</span>
                </a>
                {(isNativeAndroidApp() ||
                  (typeof navigator !== 'undefined' && typeof navigator.share === 'function')) && (
                  <button
                    type="button"
                    onClick={handleNativeShare}
                    className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-current"
                  >
                    <UiIcon name="shared" size={13} />
                    <span>Send via Apps</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </GlassModalShell>
  )
}
