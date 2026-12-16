'use client'

import React, { useState } from 'react'
import {
  countFolderItems,
  formatFileTitle,
  getFileExtension,
  type DriveFile,
  type DriveFolder,
} from './drive-data'
import { FilePocketThumb, FolderPocketThumb, UiIcon } from './drive-icons'
import { SharedFolderBrowser } from './shared-folder-browser'
import { extractShareTokenFromInput, type SharedInboxEntry } from './shared-inbox'

export function SharedView({
  sharedFolders,
  sharedFiles,
  sharedInbox,
  activeSharedToken,
  onOpenSharedToken,
  onCloseSharedToken,
  onRemoveSharedToken,
  onSharedInboxRefresh,
  onOpenFolder,
  onOpenFile,
  onReturnLibrary,
}: {
  sharedFolders: DriveFolder[]
  sharedFiles: DriveFile[]
  sharedInbox: SharedInboxEntry[]
  activeSharedToken: string | null
  onOpenSharedToken: (token: string) => void
  onCloseSharedToken: () => void
  onRemoveSharedToken: (token: string) => void
  onSharedInboxRefresh: () => void
  onOpenFolder: (folderId: string | null) => void
  onOpenFile: (fileId: string) => void
  onReturnLibrary: () => void
}) {
  const [linkInput, setLinkInput] = useState('')
  const [linkError, setLinkError] = useState('')

  if (activeSharedToken) {
    return (
      <SharedFolderBrowser
        token={activeSharedToken}
        embedded
        onBack={onCloseSharedToken}
        onSavedChange={onSharedInboxRefresh}
      />
    )
  }

  const handleOpenLink = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = extractShareTokenFromInput(linkInput)
    if (!parsed) {
      setLinkError('Paste a valid Pails /share/... link or unifieddrive://share/... URL.')
      return
    }
    setLinkError('')
    setLinkInput('')
    onOpenSharedToken(parsed.token)
  }

  const hasAnyShared = sharedInbox.length > 0 || sharedFolders.length > 0 || sharedFiles.length > 0

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-6 sm:px-9 sm:py-9">
      <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
        COLLABORATIVE CLOUD & SHARED LINKS
      </p>
      <h1 className="mt-1 font-serif text-3xl tracking-tight sm:text-[38px]">Shared with you</h1>
      <p className="glass-muted mt-1 text-xs">
        Folders shared via URL links and collaborator folders from your connected Google Drives
        appear directly inside your app.
      </p>

      {/* Paste / Open Shared Folder URL directly inside the App */}
      <form onSubmit={handleOpenLink} className="glass-subpanel mt-5 rounded-[22px] p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="glass-input flex h-10 flex-1 items-center gap-2 rounded-full px-3.5 text-xs">
            <UiIcon name="shared" size={14} className="glass-accent-text shrink-0" />
            <input
              value={linkInput}
              onChange={(e) => {
                setLinkInput(e.target.value)
                if (linkError) setLinkError('')
              }}
              placeholder="Paste a shared folder link (https://.../share/...) to open & save in your app"
              aria-label="Paste shared folder URL"
              className="min-w-0 flex-1 bg-transparent text-xs outline-none"
            />
          </div>
          <button
            type="submit"
            className="glass-btn-primary shrink-0 rounded-full px-5 py-2.5 text-xs font-semibold text-white"
          >
            Open Shared Folder
          </button>
        </div>
        {linkError && <p className="glass-danger-text mt-2 text-xs">{linkError}</p>}
      </form>

      {!hasAnyShared ? (
        <div className="glass-subpanel mt-6 flex flex-col items-center gap-3 rounded-[24px] p-10 text-center">
          <span className="glass-surface-subtle flex h-12 w-12 items-center justify-center rounded-2xl">
            <UiIcon name="shared" size={22} className="glass-accent-text" />
          </span>
          <p className="font-serif text-xl">No shared folders saved yet</p>
          <p className="glass-muted max-w-sm text-xs leading-5">
            Any shared folder link you open or paste above stays pinned here so you can browse its
            photos, videos, and files directly inside your mobile &amp; web app.
          </p>
          <button
            type="button"
            onClick={onReturnLibrary}
            className="glass-btn rounded-full px-4 py-2 text-xs font-semibold"
          >
            Back to Library
          </button>
        </div>
      ) : (
        <>
          {sharedInbox.length > 0 && (
            <section className="mt-6">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl">Shared Folders & Links (Direct in App)</h2>
                <span className="glass-muted text-[11px]">
                  {sharedInbox.length} saved link{sharedInbox.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sharedInbox.map((entry) => (
                  <div
                    key={entry.token}
                    className="glass-card group flex items-center gap-3 rounded-[22px] p-4 transition hover:-translate-y-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSharedToken(entry.token)}
                      className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
                    >
                      {entry.kind === 'folder' ? (
                        <FolderPocketThumb
                          accent="peach"
                          previewTypes={['Photos', 'PDF', 'Notes']}
                          size="md"
                        />
                      ) : (
                        <FilePocketThumb kind="Notes" size="md" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold group-hover:text-[var(--glass-accent-text)]">
                          {entry.name}
                        </p>
                        <p className="glass-muted mt-0.5 truncate text-[11px]">
                          From {entry.ownerLabel} · Open {entry.kind}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveSharedToken(entry.token)}
                      aria-label={`Remove ${entry.name} from saved shared list`}
                      className="glass-btn glass-muted flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:text-current"
                    >
                      <UiIcon name="close" size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {sharedFolders.length > 0 && (
            <>
              <h2 className="mt-7 font-serif text-xl">Shared Google Drive Folders</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {sharedFolders.map((fld) => (
                  <button
                    key={fld.id}
                    type="button"
                    onClick={() => onOpenFolder(fld.id)}
                    className="glass-card group rounded-[22px] p-4 text-left transition hover:-translate-y-0.5"
                  >
                    <FolderPocketThumb
                      accent={fld.accent}
                      previewTypes={fld.previewTypes}
                      size="md"
                    />
                    <p className="mt-4 truncate text-sm font-semibold group-hover:text-[var(--glass-accent-text)]">
                      {fld.name}
                    </p>
                    <p className="glass-muted mt-1 text-[11px]">
                      {fld.sharedBy?.invitedAgo ?? fld.updatedAgo}
                    </p>
                    {fld.sharedBy && (
                      <div className="mt-2 flex items-center gap-1.5 text-[11px]">
                        <span
                          className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[8px] font-bold text-white"
                          style={{ backgroundColor: fld.sharedBy.avatarBg }}
                        >
                          {fld.sharedBy.initials}
                        </span>
                        <span className="truncate font-medium">{fld.sharedBy.name}</span>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </>
          )}

          {sharedFiles.length > 0 && (
            <>
              <h2 className="mt-7 font-serif text-xl">Shared Google Drive Files</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {sharedFiles.map((file) => {
                  const ext = getFileExtension(file.name)
                  return (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => onOpenFile(file.id)}
                      className="glass-card group flex items-center gap-3 rounded-[20px] p-3 text-left transition hover:-translate-y-0.5"
                    >
                      <FilePocketThumb kind={file.kind} size="md" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-xs font-semibold group-hover:text-[var(--glass-accent-text)]">
                            {formatFileTitle(file.name)}
                          </p>
                          {ext && (
                            <span className="glass-surface-subtle glass-muted shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold">
                              {ext}
                            </span>
                          )}
                        </div>
                        <p className="glass-muted mt-0.5 text-[11px]">
                          Shared by {file.owner} · {file.sizeLabel}
                        </p>
                      </div>
                    </button>
                  )
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  )
}

export function StarredView({
  folders,
  files,
  starredFolders,
  starredFiles,
  onOpenFolder,
  onOpenFile,
  onToggleStarFolder,
  onToggleStarFile,
  onExploreFolders,
}: {
  folders: DriveFolder[]
  files: DriveFile[]
  starredFolders: DriveFolder[]
  starredFiles: DriveFile[]
  onOpenFolder: (folderId: string | null) => void
  onOpenFile: (fileId: string) => void
  onToggleStarFolder: (folderId: string) => void
  onToggleStarFile: (fileId: string) => void
  onExploreFolders: () => void
}) {
  const hasAnyStarred = starredFolders.length > 0 || starredFiles.length > 0

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-6 sm:px-9 sm:py-9">
      <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
        PINNED ACROSS DRIVES
      </p>
      <h1 className="mt-1 font-serif text-3xl tracking-tight sm:text-[38px]">Starred Items</h1>
      <p className="glass-muted mt-1 text-xs">
        Quick access to your starred folders, notes, PDFs, videos, and renders.
      </p>

      {!hasAnyStarred ? (
        <div className="glass-subpanel mt-8 flex flex-col items-center gap-3 rounded-[24px] p-10 text-center">
          <span className="glass-surface-subtle flex h-12 w-12 items-center justify-center rounded-2xl">
            <UiIcon name="star" size={22} className="text-amber-500" />
          </span>
          <p className="font-serif text-xl">No starred items yet</p>
          <p className="glass-muted max-w-sm text-xs leading-5">
            Star important folders or files from the explorer or preview modal to pin them here for
            instant access.
          </p>
          <button
            type="button"
            onClick={onExploreFolders}
            className="glass-btn rounded-full px-4 py-2 text-xs font-semibold"
          >
            Browse Folders
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {starredFolders.map((fld) => {
            const count = countFolderItems(fld.id, folders, files)
            return (
              <div
                key={fld.id}
                className="glass-card flex items-center gap-3.5 rounded-[20px] p-3.5 transition hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onOpenFolder(fld.id)}
                  className="group flex min-w-0 flex-1 items-center gap-3.5 text-left"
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
                      Folder · {count} {count === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleStarFolder(fld.id)}
                  aria-label={`Unstar folder ${fld.name}`}
                  className="glass-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-amber-500"
                >
                  <UiIcon name="star" size={14} filled />
                </button>
              </div>
            )
          })}

          {starredFiles.map((file) => {
            const ext = getFileExtension(file.name)
            return (
              <div
                key={file.id}
                className="glass-card flex items-center gap-3 rounded-[20px] p-3 transition hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => onOpenFile(file.id)}
                  className="group flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <FilePocketThumb kind={file.kind} size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-xs font-semibold group-hover:text-[var(--glass-accent-text)]">
                        {formatFileTitle(file.name)}
                      </p>
                      {ext && (
                        <span className="glass-surface-subtle glass-muted shrink-0 rounded px-1.5 py-0.5 text-[9px] font-semibold">
                          {ext}
                        </span>
                      )}
                    </div>
                    <p className="glass-muted mt-0.5 text-[11px]">
                      {file.kind} · {file.sizeLabel}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleStarFile(file.id)}
                  aria-label={`Unstar file ${file.name}`}
                  className="glass-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-amber-500"
                >
                  <UiIcon name="star" size={14} filled />
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
