'use client'

import React, { useEffect, useRef } from 'react'
import Image from 'next/image'
import {
  COLLABORATORS,
  formatFileTitle,
  getFileExtension,
  type DriveAccount,
  type DriveFile,
  type DriveFolder,
  type UploadingItem,
} from './drive-data'
import { FilePocketThumb, FolderPocketThumb, GoogleDriveMark, UiIcon } from './drive-icons'
import { UnifiedStorageStrip } from './storage-views'
import type { HomeFileCategory, HomeSortOption, PoolMode } from './use-drive-workspace'

const FILE_CATEGORIES: HomeFileCategory[] = [
  'All files',
  'PDF',
  'Photos',
  'Vectors',
  'Notes',
  'Video',
]

function HeroAvatarCluster({ list }: { list: string[] }) {
  const palettes = [
    'from-[#e08b67] to-[#9c4221]',
    'from-[#6085b5] to-[#2c4365]',
    'from-[#52525b] to-[#18181b]',
  ]
  return (
    <div className="flex -space-x-2">
      {list.slice(0, 3).map((code, idx) => (
        <span
          key={`${code}-${idx}`}
          className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-white/90 bg-gradient-to-br ${palettes[idx % palettes.length]} text-[8px] font-bold text-white shadow-xs`}
        >
          {code}
        </span>
      ))}
    </div>
  )
}

function UploadRing({
  progress,
  ringColor,
  paused,
  isLive,
  onToggle,
}: {
  progress: number
  ringColor: 'orange' | 'purple'
  paused?: boolean
  isLive?: boolean
  onToggle: () => void
}) {
  const radius = 14
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (progress / 100) * circumference
  const stroke = ringColor === 'orange' ? '#e87948' : '#9333ea'

  const svgContent = (
    <>
      <svg width="36" height="36" viewBox="0 0 36 36" className="-rotate-90" aria-hidden="true">
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke="var(--glass-track-bg)"
          strokeWidth="3"
        />
        <circle
          cx="18"
          cy="18"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="upload-ring-circle"
        />
      </svg>
      {isLive ? (
        <span className="glass-accent-text absolute text-[9px] font-bold">{progress}</span>
      ) : (
        <UiIcon name={paused ? 'play' : 'pause'} size={11} className="glass-accent-text absolute" />
      )}
    </>
  )

  if (isLive) {
    return (
      <div
        aria-label={`Upload progress ${progress}%`}
        className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
      >
        {svgContent}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={paused ? 'Resume upload' : 'Pause upload'}
      title={paused ? 'Resume upload' : 'Pause upload'}
      className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition hover:scale-105"
    >
      {svgContent}
    </button>
  )
}

interface LibraryHomeViewProps {
  firstName: string
  accounts: DriveAccount[]
  poolMode: PoolMode
  heroFolders: DriveFolder[]
  sharedFolders: DriveFolder[]
  searchedFolders: DriveFolder[]
  filteredHomeFiles: DriveFile[]
  recentlyAddedFiles: DriveFile[]
  uploads: UploadingItem[]
  storageTotalGb: number
  fileCategory: HomeFileCategory
  sortBy: HomeSortOption
  searchQuery: string
  showAllHomeFiles: boolean
  heroMenuOpen: boolean
  notificationsOpen: boolean
  hasUnreadNotifications: boolean
  sidebarSearchRef: React.RefObject<HTMLInputElement | null>
  getFolderTotalCount: (folderId: string) => number
  onToggleHeroMenu: () => void
  onCloseHeroMenu: () => void
  onToggleNotifications: () => void
  onCloseNotifications: () => void
  onOpenFolder: (folderId: string | null) => void
  onOpenConnect: () => void
  onOpenStorageHub: () => void
  onOpenShared: () => void
  onOpenCreateModal: (mode: 'folder' | 'file') => void
  onOpenFile: (fileId: string) => void
  onSearchChange: (value: string) => void
  onClearFilters: () => void
  onSelectCategory: (category: HomeFileCategory) => void
  onChangeSort: (sort: HomeSortOption) => void
  onToggleShowAllFiles: () => void
  onToggleUploadPause: (uploadId: string) => void
  onCancelUpload: (uploadId: string) => void
}

export function LibraryHomeView({
  firstName,
  accounts,
  poolMode,
  heroFolders,
  sharedFolders,
  searchedFolders,
  filteredHomeFiles,
  recentlyAddedFiles,
  uploads,
  storageTotalGb,
  fileCategory,
  sortBy,
  searchQuery,
  showAllHomeFiles,
  heroMenuOpen,
  notificationsOpen,
  hasUnreadNotifications,
  sidebarSearchRef,
  getFolderTotalCount,
  onToggleHeroMenu,
  onCloseHeroMenu,
  onToggleNotifications,
  onCloseNotifications,
  onOpenFolder,
  onOpenConnect,
  onOpenStorageHub,
  onOpenShared,
  onOpenCreateModal,
  onOpenFile,
  onSearchChange,
  onClearFilters,
  onSelectCategory,
  onChangeSort,
  onToggleShowAllFiles,
  onToggleUploadPause,
  onCancelUpload,
}: LibraryHomeViewProps) {
  const heroMenuContainerRef = useRef<HTMLDivElement>(null)
  const notificationsContainerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!heroMenuOpen && !notificationsOpen) return

    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (heroMenuOpen && !heroMenuContainerRef.current?.contains(target)) {
        onCloseHeroMenu()
      }
      if (notificationsOpen && !notificationsContainerRef.current?.contains(target)) {
        onCloseNotifications()
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (heroMenuOpen) onCloseHeroMenu()
        if (notificationsOpen) onCloseNotifications()
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('touchstart', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('touchstart', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [heroMenuOpen, notificationsOpen, onCloseHeroMenu, onCloseNotifications])

  const trimmedQuery = searchQuery.trim()
  const visibleHomeFiles = showAllHomeFiles ? filteredHomeFiles : filteredHomeFiles.slice(0, 9)

  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_350px]">
      {/* LEFT MAIN CANVAS */}
      <div className="min-w-0 p-3.5 sm:p-6">
        {/* Golden Cloudscape Hero Card */}
        <section className="relative overflow-visible rounded-[24px] p-4 text-white shadow-[0_14px_38px_rgba(62,40,24,0.16)] sm:p-6">
          <div className="absolute inset-0 overflow-hidden rounded-[24px]">
            <Image
              src="/images/clouds.png"
              alt="Golden hour clouds"
              fill
              priority
              sizes="(max-width: 1280px) 100vw, 1100px"
              className="object-cover object-[center_45%]"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-[#241811]/72 via-[#3a271b]/45 to-[#1f1610]/30" />
          </div>

          {/* Greeting + Circular Glass Action Buttons */}
          <div className="relative z-20 flex items-start justify-between gap-3">
            <div>
              <h1 className="font-serif text-[26px] leading-tight tracking-tight text-white drop-shadow-xs sm:text-[34px]">
                Good morning, {firstName}
              </h1>
              <p className="mt-0.5 text-xs text-white/95 drop-shadow-xs sm:text-sm">
                Hope you have an amazing work today!
              </p>
            </div>

            <div className="flex items-center gap-2">
              {/* + / x Context Menu */}
              <div ref={heroMenuContainerRef} className="relative">
                <button
                  type="button"
                  onClick={onToggleHeroMenu}
                  aria-label="Create or connect"
                  aria-expanded={heroMenuOpen}
                  aria-haspopup="menu"
                  className="flex h-10 w-10 items-center justify-center rounded-full border border-white/85 bg-white/90 text-zinc-900 shadow-md backdrop-blur-xl transition hover:scale-105"
                >
                  <UiIcon name={heroMenuOpen ? 'close' : 'plus'} size={18} />
                </button>

                {heroMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Workspace actions"
                    className="glass-dark-popover animate-glass-popover absolute right-0 top-12 z-30 w-56 rounded-[20px] p-2 text-xs text-white"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onCloseHeroMenu()
                        onOpenCreateModal('file')
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left font-medium transition hover:bg-white/15"
                    >
                      <span>New File</span>
                      <UiIcon name="upload" size={13} className="text-white/75" />
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onCloseHeroMenu()
                        onOpenCreateModal('folder')
                      }}
                      className="mt-0.5 flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left font-medium transition hover:bg-white/15"
                    >
                      <span>New Folder</span>
                      <UiIcon name="folder" size={13} className="text-white/75" />
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        onCloseHeroMenu()
                        onOpenConnect()
                      }}
                      className="mt-0.5 flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left font-medium transition hover:bg-white/15"
                    >
                      <span>Connect Google Drive</span>
                      <UiIcon name="plus" size={13} className="text-white/75" />
                    </button>
                  </div>
                )}
              </div>

              {/* Bell Notifications */}
              <div ref={notificationsContainerRef} className="relative">
                <button
                  type="button"
                  onClick={onToggleNotifications}
                  aria-label="Notifications"
                  aria-expanded={notificationsOpen}
                  aria-haspopup="dialog"
                  className="relative flex h-10 w-10 items-center justify-center rounded-full border border-white/85 bg-white/90 text-zinc-900 shadow-md backdrop-blur-xl transition hover:scale-105"
                >
                  <UiIcon name="bell" size={17} />
                  {hasUnreadNotifications && (
                    <span
                      aria-hidden="true"
                      className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-[#ef4444]"
                    />
                  )}
                </button>

                {notificationsOpen && (
                  <div
                    role="dialog"
                    aria-label="Drive Pool Activity"
                    className="glass-dark-popover animate-glass-popover absolute right-0 top-12 z-30 w-68 rounded-[20px] p-3.5 text-xs text-white"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-semibold">Drive Pool Activity</p>
                      <span className="rounded-full bg-white/12 px-2 py-0.5 text-[10px] text-white/80">
                        Live
                      </span>
                    </div>
                    <p className="mt-2 text-[11px] leading-4 text-white/85">
                      •{' '}
                      {accounts.length > 0
                        ? `${accounts.length} Google ${accounts.length === 1 ? 'Drive' : 'Drives'} synced (${storageTotalGb} GB combined capacity).`
                        : 'No Google Drives connected yet. Connect an account to start pooling storage.'}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Responsive Hero Folder Grid or Clean Onboarding Card */}
          {heroFolders.length > 0 ? (
            <div className="relative z-10 mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {heroFolders.map((folder) => {
                const count = getFolderTotalCount(folder.id)
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => onOpenFolder(folder.id)}
                    className="glass-card-strong group rounded-[20px] p-3.5 text-left transition hover:-translate-y-1 sm:p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <FolderPocketThumb
                        accent={folder.accent}
                        previewTypes={folder.previewTypes}
                        size="sm"
                      />
                      <HeroAvatarCluster list={folder.collaborators} />
                    </div>
                    <p className="mt-5 truncate text-sm font-bold group-hover:text-[var(--glass-accent-text)] sm:mt-6">
                      {folder.name}
                    </p>
                    <p className="glass-muted mt-0.5 text-[11px]">
                      {count} {count === 1 ? 'Total Item' : 'Total Items'}
                    </p>
                  </button>
                )
              })}
            </div>
          ) : (
            <div className="glass-card-strong relative z-10 mt-5 flex flex-wrap items-center justify-between gap-4 rounded-[20px] p-4 sm:p-5">
              <div>
                <p className="text-sm font-bold">
                  {accounts.length > 0
                    ? 'Your unified bucket is ready'
                    : 'Connect your Google Drives into one bucket'}
                </p>
                <p className="glass-muted mt-0.5 text-xs">
                  {accounts.length > 0
                    ? 'Upload any file or create a folder to organize your storage.'
                    : 'Link one or more Gmail / Google accounts to combine storage and manage files seamlessly.'}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {accounts.length === 0 ? (
                  <button
                    type="button"
                    onClick={onOpenConnect}
                    className="glass-btn-primary inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white"
                  >
                    <GoogleDriveMark size={14} />
                    <span>Connect Google Drive</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenCreateModal('folder')}
                      className="glass-btn rounded-full px-4 py-2 text-xs font-semibold"
                    >
                      New Folder
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenCreateModal('file')}
                      className="glass-btn-primary rounded-full px-4 py-2 text-xs font-semibold text-white"
                    >
                      Upload File
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Combined Storage Collection Strip */}
        <div className="mt-4 sm:mt-5">
          <UnifiedStorageStrip
            accounts={accounts}
            poolMode={poolMode}
            onOpenConnect={onOpenConnect}
            onOpenStorageHub={onOpenStorageHub}
          />
        </div>

        {/* Matching Folders when searching */}
        {searchedFolders.length > 0 && (
          <div className="mt-5">
            <p className="glass-muted mb-2 text-xs font-semibold">
              Matching Folders ({searchedFolders.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {searchedFolders.map((fld) => (
                <button
                  key={fld.id}
                  type="button"
                  onClick={() => onOpenFolder(fld.id)}
                  className="glass-btn inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold"
                >
                  <FolderPocketThumb
                    accent={fld.accent}
                    previewTypes={fld.previewTypes}
                    size="sm"
                  />
                  <span>{fld.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* MY FILES SECTION */}
        <section className="mt-6 sm:mt-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-serif text-2xl tracking-tight">My files</h2>
              <span className="glass-muted text-xs font-medium">
                {filteredHomeFiles.length} {filteredHomeFiles.length === 1 ? 'file' : 'files'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <label className="sr-only" htmlFor="sort-files">
                Sort files
              </label>
              <select
                id="sort-files"
                value={sortBy}
                onChange={(e) => onChangeSort(e.target.value as HomeSortOption)}
                className="glass-btn rounded-full px-3.5 py-1.5 text-xs font-medium"
              >
                <option value="opened">Most opened</option>
                <option value="recent">Recently added</option>
                <option value="size">Largest size</option>
              </select>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
            {FILE_CATEGORIES.map((cat) => {
              const active = fileCategory === cat
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectCategory(cat)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-xs transition ${
                    active
                      ? 'glass-control-active font-semibold'
                      : 'glass-btn glass-muted font-medium'
                  }`}
                >
                  {cat}
                </button>
              )
            })}
          </div>

          {/* 3-Column Glass File Cards */}
          {filteredHomeFiles.length === 0 ? (
            <div className="glass-subpanel mt-4 flex flex-col items-center gap-3 rounded-2xl p-8 text-center">
              <p className="glass-muted text-xs leading-5">
                {trimmedQuery && fileCategory !== 'All files'
                  ? `No ${fileCategory} files match “${trimmedQuery}”.`
                  : trimmedQuery
                    ? `No files match “${trimmedQuery}”.`
                    : fileCategory !== 'All files'
                      ? `No ${fileCategory} files in your unified bucket yet.`
                      : accounts.length === 0
                        ? 'Connect a Google Drive to start uploading and viewing files in your unified bucket.'
                        : 'No files in your unified bucket yet.'}
              </p>
              {accounts.length === 0 && !trimmedQuery && fileCategory === 'All files' && (
                <button
                  type="button"
                  onClick={onOpenConnect}
                  className="glass-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
                >
                  <GoogleDriveMark size={13} />
                  <span>Connect Google Drive</span>
                </button>
              )}
              {(trimmedQuery || fileCategory !== 'All files') && (
                <button
                  type="button"
                  onClick={onClearFilters}
                  className="glass-btn rounded-full px-4 py-1.5 text-xs font-semibold"
                >
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {visibleHomeFiles.map((file) => {
                  const ownerAcc = accounts.find((a) => a.id === file.accountId)
                  const ext = getFileExtension(file.name)
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => onOpenFile(file.id)}
                      className="glass-card group flex items-center gap-3 rounded-[20px] p-2.5 text-left transition hover:-translate-y-0.5"
                    >
                      <FilePocketThumb kind={file.kind} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-[13px] font-semibold group-hover:text-[var(--glass-accent-text)]">
                            {formatFileTitle(file.name)}
                          </p>
                          {ext && (
                            <span className="glass-surface-subtle glass-muted shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold">
                              {ext}
                            </span>
                          )}
                        </div>
                        <p className="glass-muted mt-0.5 text-[11px]">
                          {file.kind} <span className="opacity-50">•</span> {file.sizeLabel}
                        </p>
                        <p className="glass-muted mt-1 flex items-center gap-1 truncate text-[10px]">
                          <GoogleDriveMark size={10} />
                          <span className="truncate">
                            {poolMode === 'unified'
                              ? `Unified Bucket · ${file.uploadedAgo}`
                              : `${ownerAcc ? ownerAcc.email.split('@')[0] : 'drive'} · ${file.uploadedAgo}`}
                          </span>
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>

              {filteredHomeFiles.length > 9 && (
                <div className="mt-3.5 flex justify-center">
                  <button
                    type="button"
                    onClick={onToggleShowAllFiles}
                    className="glass-btn rounded-full px-4 py-1.5 text-xs font-semibold"
                  >
                    {showAllHomeFiles ? 'Show top 9' : `Show all (${filteredHomeFiles.length})`}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* RECENT SHARED FOLDERS */}
        {sharedFolders.length > 0 && (
          <section className="mt-7">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-2xl tracking-tight">Recent shared folders</h2>
              <button
                type="button"
                onClick={onOpenShared}
                className="glass-muted text-xs font-medium hover:underline"
              >
                View more
              </button>
            </div>

            <div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {sharedFolders.map((folder) => (
                <button
                  key={folder.id}
                  type="button"
                  onClick={() => onOpenFolder(folder.id)}
                  className="glass-card group flex items-center gap-3.5 rounded-[20px] p-3 text-left transition hover:-translate-y-0.5"
                >
                  <FolderPocketThumb
                    accent={folder.accent}
                    previewTypes={folder.previewTypes}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold group-hover:text-[var(--glass-accent-text)]">
                      {folder.name}
                    </p>
                    <p className="glass-muted mt-0.5 text-[11px]">{folder.sharedBy?.invitedAgo}</p>
                    {folder.sharedBy && (
                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
                        <span className="glass-muted">From</span>
                        <span
                          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[8px] font-bold text-white"
                          style={{ backgroundColor: folder.sharedBy.avatarBg }}
                        >
                          {folder.sharedBy.initials}
                        </span>
                        <span className="truncate font-medium">{folder.sharedBy.name}</span>
                      </div>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* RIGHT SIDEBAR COLUMN */}
      <aside className="glass-divider border-t p-4 sm:p-6 xl:border-l xl:border-t-0">
        {/* Signature Burnt-Amber Search Card on xl desktop */}
        <div className="hidden rounded-[22px] bg-gradient-to-r from-[#b95817] via-[#cc6c24] to-[#b25016] p-3.5 shadow-[0_10px_24px_rgba(185,88,23,0.24)] xl:block">
          <label className="glass-input flex h-11 items-center gap-2 rounded-full border-0 px-4 shadow-inner">
            <input
              ref={sidebarSearchRef}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Quick search..."
              aria-label="Quick search"
              className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[var(--glass-muted-color)]"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="glass-muted transition hover:text-[var(--glass-text)]"
              >
                <UiIcon name="close" size={14} />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="glass-surface-subtle glass-muted rounded-md px-1.5 py-0.5 font-sans text-[10px] font-medium"
              >
                /
              </kbd>
            )}
            <UiIcon name="search" size={16} className="glass-accent-text shrink-0" />
          </label>
        </div>

        {/* Recently Added */}
        <div className="xl:mt-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-xl">Recently added</h2>
            <button
              type="button"
              onClick={() => onOpenFolder(null)}
              className="glass-muted text-[11px] hover:underline"
            >
              All folders
            </button>
          </div>
          <div className="mt-3 space-y-2.5">
            {recentlyAddedFiles.length === 0 ? (
              <div className="glass-subpanel glass-muted rounded-[18px] p-4 text-center text-xs">
                No files uploaded yet.
              </div>
            ) : (
              recentlyAddedFiles.map((file) => {
                const ext = getFileExtension(file.name)
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => onOpenFile(file.id)}
                    className="glass-card group flex w-full items-center gap-3 rounded-[18px] p-2.5 text-left transition hover:-translate-y-0.5"
                  >
                    <FilePocketThumb kind={file.kind} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-xs font-semibold group-hover:text-[var(--glass-accent-text)]">
                          {formatFileTitle(file.name)}
                        </p>
                        {ext && (
                          <span className="glass-surface-subtle glass-muted shrink-0 rounded px-1 py-0.5 text-[9px] font-semibold">
                            {ext}
                          </span>
                        )}
                      </div>
                      <p className="glass-muted mt-0.5 text-[10px]">
                        {file.kind} • {file.sizeLabel}
                      </p>
                      <p className="glass-muted mt-0.5 text-[10px]">{file.uploadedAgo}</p>
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </div>

        {/* Recent Collaborators */}
        {COLLABORATORS.length > 0 && (
          <div className="mt-6">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl">Recent collaborators</h2>
              <button
                type="button"
                onClick={onOpenShared}
                className="glass-muted text-[11px] hover:underline"
              >
                View more
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
              {COLLABORATORS.map((person) => (
                <button
                  key={person.id}
                  type="button"
                  onClick={() => onOpenFolder(person.folderId)}
                  className="glass-card group overflow-hidden rounded-[18px] p-2 text-left transition hover:-translate-y-0.5"
                >
                  <div
                    className={`relative flex h-20 w-full items-end overflow-hidden rounded-[13px] bg-gradient-to-br ${person.gradient} p-2 text-white`}
                  >
                    <span className="absolute right-2 top-2 rounded-full bg-white/20 px-1.5 py-0.5 text-[9px] font-bold backdrop-blur-xs">
                      {person.initials}
                    </span>
                    <span className="text-[9px] text-white/90">{person.role}</span>
                  </div>
                  <p className="mt-2 truncate text-xs font-semibold">{person.name}</p>
                  <p className="glass-muted mt-0.5 flex items-center gap-1 truncate text-[10px]">
                    <span
                      className="h-2 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: person.accentDot }}
                    />
                    <span className="truncate">{person.folderName}</span>
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Uploads Widget */}
        <div className="glass-card-strong mt-6 rounded-[22px] p-4">
          <div className="flex items-center justify-between">
            <p className="glass-muted text-xs font-medium">
              {uploads.length > 0
                ? `${uploads.length} ${uploads.length === 1 ? 'File' : 'Files'} Uploading`
                : 'Upload Queue'}
            </p>
            <button
              type="button"
              onClick={() => onOpenCreateModal('file')}
              className="glass-accent-text text-[11px] font-semibold hover:underline"
            >
              + Upload
            </button>
          </div>
          {uploads.length === 0 ? (
            <button
              type="button"
              onClick={() => onOpenCreateModal('file')}
              className="glass-subpanel mt-3 flex w-full flex-col items-center gap-1 rounded-[16px] border border-dashed glass-divider p-4 text-center transition hover:bg-[var(--glass-surface-hover)]"
            >
              <UiIcon name="upload" size={16} className="glass-accent-text" />
              <span className="text-xs font-semibold">All uploads complete</span>
              <span className="text-[10px] glass-muted">Click or drop files to upload</span>
            </button>
          ) : (
            <div className="mt-3 space-y-2.5">
              {uploads.map((item) => (
                <div
                  key={item.id}
                  className="glass-subpanel flex items-center gap-2.5 rounded-[16px] p-2.5"
                >
                  <FilePocketThumb kind={item.kind} size="sm" uploadingGrey />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">{formatFileTitle(item.name)}</p>
                    <p className="glass-muted mt-0.5 text-[10px]">
                      {item.kind} • {item.sizeLabel} • {item.progress}%
                    </p>
                    <p className="glass-muted mt-0.5 truncate text-[10px]">
                      {item.paused
                        ? item.isLive
                          ? 'Interrupted — re-select file to resume'
                          : 'Paused'
                        : item.isLive && item.progress === 0
                          ? `Starting upload to ${item.accountEmail}...`
                          : item.isLive && item.progress >= 99
                            ? `Finalizing in ${item.accountEmail}...`
                            : `Uploading to ${item.accountEmail}...`}
                    </p>
                  </div>
                  <UploadRing
                    progress={item.progress}
                    ringColor={item.ringColor}
                    paused={item.paused}
                    isLive={item.isLive}
                    onToggle={() => onToggleUploadPause(item.id)}
                  />
                  <button
                    type="button"
                    onClick={() => onCancelUpload(item.id)}
                    aria-label={`Cancel upload ${item.name}`}
                    className="glass-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-full glass-muted hover:text-current"
                  >
                    <UiIcon name="close" size={12} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
