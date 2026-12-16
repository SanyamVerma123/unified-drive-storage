'use client'

import React, { useMemo, useState } from 'react'
import {
  countFolderItems,
  formatFileTitle,
  getFileExtension,
  getFolderPath,
  type DriveAccount,
  type DriveFile,
  type DriveFolder,
} from './drive-data'
import { FilePocketThumb, FolderPocketThumb, GoogleDriveMark, UiIcon } from './drive-icons'
import type { PoolMode } from './use-drive-workspace'

export interface FolderExplorerProps {
  accounts: DriveAccount[]
  poolMode: PoolMode
  folders: DriveFolder[]
  files: DriveFile[]
  currentFolderId: string | null
  accountFilter: string
  searchQuery: string
  onClearSearch: () => void
  onSelectFolder: (folderId: string | null) => void
  onSelectAccountFilter: (accountId: string) => void
  onOpenFile: (file: DriveFile) => void
  onShareFile: (file: DriveFile) => void
  onShareFolder: (folder: DriveFolder) => void
  onToggleStarFile: (fileId: string) => void
  onDeleteFile: (fileId: string) => void
  onDeleteFolder: (folderId: string) => void
  onRequestNewFolder: () => void
  onRequestNewFile: () => void
}

function AvatarStack({ initials }: { initials: string[] }) {
  const tones = [
    'from-[#e08b67] to-[#b45339]',
    'from-[#6085b5] to-[#3b557d]',
    'from-[#6b7280] to-[#374151]',
    'from-[#c084fc] to-[#7e22ce]',
  ]
  return (
    <div className="flex -space-x-2">
      {initials.slice(0, 3).map((item, idx) => (
        <span
          key={`${item}-${idx}`}
          className={`flex h-6 w-6 items-center justify-center rounded-full border-2 border-white/90 bg-gradient-to-br ${tones[idx % tones.length]} text-[9px] font-bold text-white shadow-xs`}
        >
          {item}
        </span>
      ))}
    </div>
  )
}

export function FolderExplorer({
  accounts,
  poolMode,
  folders,
  files,
  currentFolderId,
  accountFilter,
  searchQuery,
  onClearSearch,
  onSelectFolder,
  onSelectAccountFilter,
  onOpenFile,
  onShareFile,
  onShareFolder,
  onToggleStarFile,
  onDeleteFile,
  onDeleteFolder,
  onRequestNewFolder,
  onRequestNewFile,
}: FolderExplorerProps) {
  const [layoutMode, setLayoutMode] = useState<'grid' | 'list'>('grid')
  const [expandedIds, setExpandedIds] = useState<string[]>([])
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const toggleTreeExpand = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
  }

  const normalizedQuery = searchQuery.trim().toLowerCase()
  const isSearching = normalizedQuery.length > 0

  // Breadcrumb chain from root -> currentFolderId
  const breadcrumbs = useMemo(
    () => getFolderPath(currentFolderId, folders),
    [folders, currentFolderId],
  )

  // Visible folders at current level (or filtered by searchQuery)
  const visibleFolders = useMemo(() => {
    return folders.filter((fld) => {
      const matchesLevel = fld.parentId === currentFolderId
      const matchesAccount = accountFilter === 'all' || fld.accountId === accountFilter
      if (!matchesLevel || !matchesAccount) return false
      if (!normalizedQuery) return true
      return fld.name.toLowerCase().includes(normalizedQuery)
    })
  }, [folders, currentFolderId, accountFilter, normalizedQuery])

  // Visible files inside the opened folder, root-level bucket files, or matching files when searching
  const visibleFiles = useMemo(() => {
    return files.filter((file) => {
      const isRootFile = file.folderId === 'unified-root' || file.folderId.startsWith('root-')
      const matchesScope = currentFolderId
        ? file.folderId === currentFolderId
        : isSearching || isRootFile
      const matchesAccount =
        poolMode === 'unified' || accountFilter === 'all' || file.accountId === accountFilter
      if (!matchesScope || !matchesAccount) return false
      if (!normalizedQuery) return true
      return (
        file.name.toLowerCase().includes(normalizedQuery) ||
        file.kind.toLowerCase().includes(normalizedQuery) ||
        file.summary.toLowerCase().includes(normalizedQuery)
      )
    })
  }, [files, currentFolderId, accountFilter, poolMode, normalizedQuery, isSearching])

  const currentFolder = folders.find((f) => f.id === currentFolderId) ?? null
  const rootFolders = useMemo(() => folders.filter((f) => f.parentId === null), [folders])
  const activeAccount = accounts.find((acc) => acc.id === accountFilter)

  const handleRowKeyDown = (e: React.KeyboardEvent, action: () => void) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      action()
    }
  }

  const renderTreeBranch = (folder: DriveFolder, depth = 0) => {
    const subFolders = folders.filter((f) => f.parentId === folder.id)
    const directFiles = files.filter((f) => f.folderId === folder.id)
    const hasChildren = subFolders.length + directFiles.length > 0
    const isExpanded = expandedIds.includes(folder.id)
    const isSelected = currentFolderId === folder.id
    const matchesFilter = accountFilter === 'all' || folder.accountId === accountFilter

    return (
      <div key={folder.id} className={depth > 0 ? 'ml-3.5 border-l glass-divider pl-2.5' : ''}>
        <div
          className={`group flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-xs transition ${
            isSelected ? 'glass-control-active font-semibold' : 'glass-surface-hover'
          } ${matchesFilter ? '' : 'opacity-45'}`}
        >
          {hasChildren ? (
            <button
              type="button"
              aria-expanded={isExpanded}
              aria-label={isExpanded ? `Collapse ${folder.name}` : `Expand ${folder.name}`}
              onClick={() => toggleTreeExpand(folder.id)}
              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md glass-muted transition hover:text-current"
            >
              <UiIcon name={isExpanded ? 'chevron-down' : 'chevron-right'} size={13} />
            </button>
          ) : (
            <span className="h-5 w-5 shrink-0" aria-hidden="true" />
          )}

          <button
            type="button"
            aria-current={isSelected ? 'location' : undefined}
            onClick={() => {
              onSelectFolder(folder.id)
              if (hasChildren && !expandedIds.includes(folder.id)) {
                setExpandedIds((prev) => [...prev, folder.id])
              }
            }}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <FolderPocketThumb
              accent={folder.accent}
              previewTypes={folder.previewTypes}
              size="sm"
            />
            <span className="truncate">{folder.name}</span>
          </button>
          <span className="shrink-0 text-[10px] glass-muted">
            {subFolders.length + directFiles.length}
          </span>
        </div>

        {hasChildren && isExpanded && (
          <div className="mt-0.5 space-y-0.5">
            {subFolders.map((sub) => renderTreeBranch(sub, depth + 1))}
            {directFiles.map((file) => {
              const fileMatchesFilter = accountFilter === 'all' || file.accountId === accountFilter
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onOpenFile(file)}
                  className={`ml-6 flex w-[calc(100%-1.5rem)] items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[11px] glass-surface-hover ${
                    fileMatchesFilter ? '' : 'opacity-45'
                  }`}
                >
                  <FilePocketThumb kind={file.kind} size="sm" />
                  <span className="min-w-0 flex-1 truncate">{file.name}</span>
                </button>
              )
            })}
          </div>
        )}
      </div>
    )
  }

  const totalMatches = visibleFolders.length + visibleFiles.length

  return (
    <div className="px-4 py-5 sm:px-8 sm:py-7">
      {/* Explorer Header + Google Drive Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => onSelectFolder(null)}
              className={`glass-btn inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-medium ${
                currentFolderId === null ? 'glass-control-active font-semibold' : ''
              }`}
            >
              <GoogleDriveMark size={14} />
              <span>{poolMode === 'unified' ? 'Unified Bucket' : 'All Drives'}</span>
            </button>
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1
              return (
                <React.Fragment key={crumb.id}>
                  <UiIcon name="chevron-right" size={14} className="glass-muted" />
                  <button
                    type="button"
                    onClick={() => onSelectFolder(crumb.id)}
                    aria-current={isLast ? 'location' : undefined}
                    className={`glass-btn rounded-full px-3 py-1.5 font-medium ${
                      isLast ? 'glass-control-active font-semibold' : ''
                    }`}
                  >
                    {crumb.name}
                  </button>
                </React.Fragment>
              )
            })}
          </div>
          <h1 className="mt-3 font-serif text-2xl tracking-tight sm:text-[32px]">
            {currentFolder
              ? currentFolder.name
              : poolMode === 'unified'
                ? 'Unified Storage Bucket'
                : 'All Drive Folders'}
          </h1>
          <p className="mt-0.5 text-xs glass-muted">
            {currentFolder
              ? 'Open a subfolder to drill deeper, or select any file to preview or open externally.'
              : poolMode === 'unified'
                ? 'All connected Google Drives combined into one seamless bucket.'
                : 'Browse folders across your divided Google Drive buckets.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {currentFolder && (!currentFolder.isLiveGoogleItem || currentFolder.externalId) && (
            <button
              type="button"
              onClick={() => onShareFolder(currentFolder)}
              className="glass-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
            >
              <UiIcon name="shared" size={14} />
              <span>Share Folder URL</span>
            </button>
          )}
          <button
            type="button"
            onClick={onRequestNewFolder}
            className="glass-btn flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium"
          >
            <UiIcon name="plus" size={14} />
            <span>New Folder</span>
          </button>
          <button
            type="button"
            onClick={onRequestNewFile}
            className="glass-btn-primary flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
          >
            <UiIcon name="upload" size={14} />
            <span>Upload File</span>
          </button>
        </div>
      </div>

      {/* Account Filter Pills (only shown in Split mode) + Layout Switcher */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-b glass-divider pb-4">
        {poolMode === 'split' ? (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => onSelectAccountFilter('all')}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                accountFilter === 'all' ? 'glass-btn-primary text-white' : 'glass-btn'
              }`}
            >
              All Connected ({accounts.length})
            </button>
            {accounts.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => onSelectAccountFilter(acc.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  accountFilter === acc.id ? 'glass-btn-primary text-white' : 'glass-btn'
                }`}
              >
                <GoogleDriveMark size={12} />
                <span>{acc.email.split('@')[0]}</span>
                {acc.status === 'paused' && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-semibold">
                    Paused
                  </span>
                )}
              </button>
            ))}
          </div>
        ) : (
          <div className="glass-pill inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-medium">
            <GoogleDriveMark size={13} />
            <span>
              1 Unified Bucket · {accounts.filter((a) => a.status === 'connected').length} Connected
              Drive{accounts.filter((a) => a.status === 'connected').length === 1 ? '' : 's'}
            </span>
          </div>
        )}

        <div
          role="group"
          aria-label="Explorer layout"
          className="glass-surface-subtle flex items-center gap-1 rounded-full p-1"
        >
          <button
            type="button"
            onClick={() => setLayoutMode('grid')}
            aria-label="Grid view"
            aria-pressed={layoutMode === 'grid'}
            className={`rounded-full p-1.5 transition ${
              layoutMode === 'grid' ? 'glass-control-active' : 'glass-muted hover:text-current'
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
              layoutMode === 'list' ? 'glass-control-active' : 'glass-muted hover:text-current'
            }`}
          >
            <UiIcon name="list" size={14} />
          </button>
        </div>
      </div>

      {/* Active Search Filter Banner */}
      {isSearching && (
        <div className="glass-surface-subtle mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2">
            <UiIcon name="search" size={14} className="glass-accent-text" />
            <span>
              Showing <strong>{totalMatches}</strong> match{totalMatches === 1 ? '' : 'es'} for{' '}
              <span className="font-semibold">“{searchQuery.trim()}”</span>
              {currentFolder ? ` inside ${currentFolder.name}` : ' across Drive folders & files'}
            </span>
          </div>
          <button
            type="button"
            onClick={onClearSearch}
            className="glass-btn inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-medium"
          >
            <UiIcon name="close" size={12} />
            <span>Clear search</span>
          </button>
        </div>
      )}

      {/* Split Layout: Left Folders & Files Stage | Right Full Tree Structure */}
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1fr)_315px]">
        {/* Left Main Content */}
        <div className="min-w-0 space-y-6">
          {currentFolder && (
            <div className="glass-subpanel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => onSelectFolder(currentFolder.parentId)}
                  className="glass-btn flex h-8 w-8 items-center justify-center rounded-full"
                  aria-label="Go up one folder"
                >
                  <UiIcon name="arrow-left" size={15} />
                </button>
                <div>
                  <p className="text-xs font-semibold">Viewing folder: {currentFolder.name}</p>
                  <p className="text-[11px] glass-muted">
                    {visibleFolders.length} subfolder{visibleFolders.length === 1 ? '' : 's'} ·{' '}
                    {visibleFiles.length} file{visibleFiles.length === 1 ? '' : 's'} · Updated{' '}
                    {currentFolder.updatedAgo}
                  </p>
                </div>
              </div>
              <AvatarStack initials={currentFolder.collaborators} />
            </div>
          )}

          {/* Root / Filter / Search Empty State */}
          {!currentFolder && visibleFolders.length === 0 && visibleFiles.length === 0 && (
            <div className="glass-subpanel rounded-2xl p-8 text-center">
              <div className="glass-icon-tile mx-auto flex h-12 w-12 items-center justify-center rounded-2xl">
                <UiIcon
                  name={isSearching ? 'search' : 'folder'}
                  size={20}
                  className="glass-muted"
                />
              </div>
              <p className="mt-3 text-sm font-semibold">
                {isSearching
                  ? `No folders or files match “${searchQuery.trim()}”`
                  : activeAccount
                    ? `No folders stored in ${activeAccount.email} yet`
                    : 'No folders in this view'}
              </p>
              <p className="mt-1 text-xs glass-muted">
                {isSearching
                  ? 'Try another keyword or clear your search filter to see all folders.'
                  : 'Create a folder on this Google Drive or switch back to All Connected drives.'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {isSearching && (
                  <button
                    type="button"
                    onClick={onClearSearch}
                    className="glass-btn rounded-full px-4 py-2 text-xs font-medium"
                  >
                    Clear search
                  </button>
                )}
                {accountFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => onSelectAccountFilter('all')}
                    className="glass-btn rounded-full px-4 py-2 text-xs font-medium"
                  >
                    Show All Connected Drives
                  </button>
                )}
                <button
                  type="button"
                  onClick={onRequestNewFolder}
                  className="glass-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
                >
                  <UiIcon name="plus" size={14} />
                  New Folder
                </button>
              </div>
            </div>
          )}

          {/* Folders / Subfolders Section (supports both Grid and List views!) */}
          {visibleFolders.length > 0 && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-serif text-xl">{currentFolder ? 'Subfolders' : 'Folders'}</h2>
                <span className="text-[11px] glass-muted">
                  {visibleFolders.length} folder{visibleFolders.length === 1 ? '' : 's'}
                </span>
              </div>

              {layoutMode === 'grid' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleFolders.map((fld) => {
                    const ownerDrive = accounts.find((a) => a.id === fld.accountId)
                    const totalItems = countFolderItems(fld.id, folders, files)
                    const isConfirming = confirmDeleteId === fld.id
                    return (
                      <div
                        key={fld.id}
                        className="glass-card group flex flex-col justify-between rounded-[22px] p-4 transition hover:-translate-y-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => onSelectFolder(fld.id)}
                          className="flex flex-1 flex-col justify-between text-left"
                        >
                          <div className="flex w-full items-start justify-between gap-2">
                            <FolderPocketThumb
                              accent={fld.accent}
                              previewTypes={fld.previewTypes}
                              size="md"
                            />
                            <AvatarStack initials={fld.collaborators} />
                          </div>
                          <div className="mt-5 w-full">
                            <p className="truncate text-sm font-semibold transition group-hover:text-[var(--glass-accent-text)]">
                              {fld.name}
                            </p>
                            <div className="mt-1 flex items-center justify-between gap-2 text-[11px] glass-muted">
                              <span>
                                {totalItems} {totalItems === 1 ? 'Item' : 'Items'}
                              </span>
                              {poolMode === 'split' && ownerDrive && (
                                <span className="inline-flex items-center gap-1 truncate">
                                  <GoogleDriveMark size={11} />
                                  {ownerDrive.email.split('@')[0]}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>

                        {!fld.isLiveGoogleItem || fld.externalId ? (
                          <div className="mt-3 flex items-center justify-end gap-1.5 border-t glass-divider pt-2.5">
                            {isConfirming ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="glass-btn rounded-full px-2.5 py-1 text-[10px] font-medium"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmDeleteId(null)
                                    onDeleteFolder(fld.id)
                                  }}
                                  className="rounded-full bg-rose-600 px-2.5 py-1 text-[10px] font-semibold text-white transition hover:bg-rose-700"
                                >
                                  Delete Folder
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onShareFolder(fld)}
                                  aria-label={`Share folder ${fld.name}`}
                                  className="glass-btn inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium"
                                >
                                  <UiIcon name="shared" size={11} />
                                  <span>Share</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(fld.id)}
                                  aria-label={`Delete folder ${fld.name}`}
                                  className="glass-btn glass-danger-text inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium"
                                >
                                  <UiIcon name="trash" size={11} />
                                  <span>Delete</span>
                                </button>
                              </>
                            )}
                          </div>
                        ) : null}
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
                          <th className="px-4 py-3">Folder Name</th>
                          <th className="px-3 py-3">Google Drive</th>
                          <th className="px-3 py-3">Items</th>
                          <th className="px-3 py-3">Updated</th>
                          <th className="px-3 py-3">Members</th>
                          <th className="px-3 py-3 text-right">Share</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--glass-divider)]">
                        {visibleFolders.map((fld) => {
                          const ownerDrive = accounts.find((a) => a.id === fld.accountId)
                          const totalItems = countFolderItems(fld.id, folders, files)
                          return (
                            <tr
                              key={fld.id}
                              tabIndex={0}
                              onClick={() => onSelectFolder(fld.id)}
                              onKeyDown={(e) => handleRowKeyDown(e, () => onSelectFolder(fld.id))}
                              className="cursor-pointer glass-surface-hover"
                            >
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-3">
                                  <FolderPocketThumb
                                    accent={fld.accent}
                                    previewTypes={fld.previewTypes}
                                    size="sm"
                                  />
                                  <span className="font-semibold">{fld.name}</span>
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="inline-flex items-center gap-1.5 text-[11px] glass-muted">
                                  <GoogleDriveMark size={12} />
                                  {ownerDrive?.email ?? 'Drive'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-medium">
                                {totalItems} {totalItems === 1 ? 'item' : 'items'}
                              </td>
                              <td className="px-3 py-2.5 text-[11px] glass-muted">
                                {fld.updatedAgo}
                              </td>
                              <td className="px-3 py-2.5">
                                <AvatarStack initials={fld.collaborators} />
                              </td>
                              <td className="px-3 py-2.5 text-right">
                                {(!fld.isLiveGoogleItem || fld.externalId) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      onShareFolder(fld)
                                    }}
                                    aria-label={`Share folder ${fld.name}`}
                                    className="glass-btn inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-medium"
                                  >
                                    <UiIcon name="shared" size={11} />
                                    <span>Share URL</span>
                                  </button>
                                )}
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}

          {/* Files inside the selected folder OR root bucket files OR matching search files */}
          {(currentFolder || visibleFiles.length > 0 || isSearching) && (
            <section>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-serif text-xl">
                  {currentFolder
                    ? `Files in ${currentFolder.name}`
                    : isSearching
                      ? 'Matching Files'
                      : 'Bucket Files'}
                </h2>
                <span className="text-[11px] glass-muted">
                  Click any file to open viewer or launch external app
                </span>
              </div>

              {visibleFiles.length === 0 ? (
                <div className="glass-subpanel rounded-2xl p-8 text-center">
                  <p className="text-sm font-medium">
                    {isSearching
                      ? `No files match “${searchQuery.trim()}” in ${currentFolder?.name ?? 'this folder'}`
                      : 'No files directly inside this folder yet'}
                  </p>
                  <p className="mt-1 text-xs glass-muted">
                    {isSearching
                      ? 'Clear your search filter or try a different keyword.'
                      : 'Open a subfolder above or upload a new file to this Google Drive folder.'}
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    {isSearching ? (
                      <button
                        type="button"
                        onClick={onClearSearch}
                        className="glass-btn rounded-full px-4 py-2 text-xs font-medium"
                      >
                        Clear search
                      </button>
                    ) : (
                      currentFolder && (
                        <button
                          type="button"
                          onClick={onRequestNewFile}
                          className="glass-btn-primary inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white"
                        >
                          <UiIcon name="upload" size={14} />
                          Upload to {currentFolder.name}
                        </button>
                      )
                    )}
                  </div>
                </div>
              ) : layoutMode === 'grid' ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {visibleFiles.map((file) => {
                    const acc = accounts.find((a) => a.id === file.accountId)
                    const ext = getFileExtension(file.name)
                    return (
                      <div
                        key={file.id}
                        className="glass-card group flex items-center gap-3 rounded-[20px] p-3 transition hover:-translate-y-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenFile(file)}
                          className="flex min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <FilePocketThumb kind={file.kind} size="md" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold transition group-hover:text-[var(--glass-accent-text)]">
                              {formatFileTitle(file.name)}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] glass-muted">
                              {ext && (
                                <span className="glass-surface-subtle rounded px-1.5 py-0.2 text-[9px] font-semibold uppercase">
                                  {ext}
                                </span>
                              )}
                              <span>
                                {file.kind} · {file.sizeLabel}
                              </span>
                            </p>
                            <p className="mt-1 inline-flex items-center gap-1 truncate text-[10px] glass-muted">
                              <GoogleDriveMark size={10} />
                              {poolMode === 'unified'
                                ? `Unified Bucket · ${file.uploadedAgo}`
                                : `${acc ? acc.email.split('@')[0] : 'Drive'} · ${file.uploadedAgo}`}
                            </p>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onShareFile(file)}
                          aria-label={`Share ${file.name}`}
                          title="Share via Pails link"
                          className="glass-btn glass-muted flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:text-current"
                        >
                          <UiIcon name="shared" size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleStarFile(file.id)}
                          aria-label={
                            file.starred ? `Remove star from ${file.name}` : `Star ${file.name}`
                          }
                          aria-pressed={Boolean(file.starred)}
                          className={`glass-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                            file.starred ? 'text-amber-500' : 'glass-muted'
                          }`}
                        >
                          <UiIcon name="star" size={14} filled={Boolean(file.starred)} />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (confirmDeleteId === file.id) {
                              setConfirmDeleteId(null)
                              onDeleteFile(file.id)
                            } else {
                              setConfirmDeleteId(file.id)
                            }
                          }}
                          aria-label={
                            confirmDeleteId === file.id
                              ? `Confirm delete ${file.name}`
                              : `Delete ${file.name}`
                          }
                          title={
                            confirmDeleteId === file.id ? 'Click again to delete' : 'Delete file'
                          }
                          className={`flex h-8 shrink-0 items-center justify-center rounded-full transition ${
                            confirmDeleteId === file.id
                              ? 'bg-rose-600 px-2.5 text-[10px] font-semibold text-white'
                              : 'glass-btn glass-danger-text w-8'
                          }`}
                        >
                          {confirmDeleteId === file.id ? (
                            'Delete?'
                          ) : (
                            <UiIcon name="trash" size={13} />
                          )}
                        </button>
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
                          <th className="px-4 py-3">File Name</th>
                          <th className="px-3 py-3">Google Drive</th>
                          <th className="px-3 py-3">Last Updated</th>
                          <th className="px-3 py-3">Size</th>
                          <th className="px-3 py-3">Owner</th>
                          <th className="px-3 py-3 text-right">Star</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--glass-divider)]">
                        {visibleFiles.map((file) => {
                          const acc = accounts.find((a) => a.id === file.accountId)
                          const ext = getFileExtension(file.name)
                          return (
                            <tr
                              key={file.id}
                              tabIndex={0}
                              onClick={() => onOpenFile(file)}
                              onKeyDown={(e) => handleRowKeyDown(e, () => onOpenFile(file))}
                              className="cursor-pointer glass-surface-hover"
                            >
                              <td className="px-4 py-2.5">
                                <div className="flex items-center gap-3">
                                  <FilePocketThumb kind={file.kind} size="sm" />
                                  <div className="min-w-0">
                                    <span className="font-semibold">
                                      {formatFileTitle(file.name)}
                                    </span>
                                    {ext && (
                                      <span className="ml-2 glass-surface-subtle rounded px-1.5 py-0.5 text-[9px] font-semibold uppercase glass-muted">
                                        {ext}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="inline-flex items-center gap-1.5 text-[11px] glass-muted">
                                  <GoogleDriveMark size={12} />
                                  {acc?.email ?? 'Drive'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 text-[11px] glass-muted">
                                {file.uploadedAgo}
                              </td>
                              <td className="px-3 py-2.5 font-medium">{file.sizeLabel}</td>
                              <td className="px-3 py-2.5 text-[11px]">{file.owner}</td>
                              <td className="px-3 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    onToggleStarFile(file.id)
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.stopPropagation()
                                    }
                                  }}
                                  aria-label={
                                    file.starred
                                      ? `Remove star from ${file.name}`
                                      : `Star ${file.name}`
                                  }
                                  aria-pressed={Boolean(file.starred)}
                                  className={`glass-btn inline-flex h-7 w-7 items-center justify-center rounded-full ${
                                    file.starred ? 'text-amber-500' : 'glass-muted'
                                  }`}
                                >
                                  <UiIcon name="star" size={13} filled={Boolean(file.starred)} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    if (confirmDeleteId === file.id) {
                                      setConfirmDeleteId(null)
                                      onDeleteFile(file.id)
                                    } else {
                                      setConfirmDeleteId(file.id)
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                      e.stopPropagation()
                                    }
                                  }}
                                  aria-label={
                                    confirmDeleteId === file.id
                                      ? `Confirm delete ${file.name}`
                                      : `Delete ${file.name}`
                                  }
                                  className={`ml-1.5 inline-flex h-7 items-center justify-center rounded-full transition ${
                                    confirmDeleteId === file.id
                                      ? 'bg-rose-600 px-2 text-[10px] font-semibold text-white'
                                      : 'glass-btn glass-danger-text w-7'
                                  }`}
                                >
                                  {confirmDeleteId === file.id ? (
                                    'Confirm'
                                  ) : (
                                    <UiIcon name="trash" size={12} />
                                  )}
                                </button>
                              </td>
                            </tr>
                          )
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right Full Tree Structure Panel (Desktop only — hidden on mobile) */}
        <aside className="glass-subpanel hidden rounded-[24px] p-4 xl:block">
          <div className="flex items-center justify-between border-b glass-divider pb-3">
            <div>
              <h2 className="font-serif text-lg">Workspace Tree</h2>
              <p className="text-[11px] glass-muted">
                {activeAccount
                  ? `Highlighting ${activeAccount.email.split('@')[0]}`
                  : 'Jump to any folder or file'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onSelectFolder(null)}
              className="glass-btn rounded-full px-2.5 py-1 text-[10px] font-semibold"
            >
              Root
            </button>
          </div>
          <div className="mt-3 max-h-[520px] space-y-1 overflow-y-auto pr-1">
            {rootFolders.map((root) => renderTreeBranch(root, 0))}
          </div>
        </aside>
      </div>
    </div>
  )
}
