'use client'

import React from 'react'
import {
  countFolderItems,
  formatFileTitle,
  getFileExtension,
  type DriveFile,
  type DriveFolder,
} from './drive-data'
import { FilePocketThumb, FolderPocketThumb, UiIcon } from './drive-icons'

export function SharedView({
  sharedFolders,
  sharedFiles,
  onOpenFolder,
  onOpenFile,
  onReturnLibrary,
}: {
  sharedFolders: DriveFolder[]
  sharedFiles: DriveFile[]
  onOpenFolder: (folderId: string | null) => void
  onOpenFile: (fileId: string) => void
  onReturnLibrary: () => void
}) {
  const hasAnyShared = sharedFolders.length > 0 || sharedFiles.length > 0

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-6 sm:px-9 sm:py-9">
      <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
        COLLABORATIVE WORKSPACE
      </p>
      <h1 className="mt-1 font-serif text-3xl tracking-tight sm:text-[38px]">Shared with you</h1>
      <p className="glass-muted mt-1 text-xs">
        Shared folders and files across all connected Google Drive accounts.
      </p>

      {!hasAnyShared ? (
        <div className="glass-subpanel mt-8 flex flex-col items-center gap-3 rounded-[24px] p-10 text-center">
          <span className="glass-surface-subtle flex h-12 w-12 items-center justify-center rounded-2xl">
            <UiIcon name="shared" size={22} className="glass-accent-text" />
          </span>
          <p className="font-serif text-xl">No shared items yet</p>
          <p className="glass-muted max-w-sm text-xs leading-5">
            Folders and files shared by collaborators across your connected Google Drives will
            appear here.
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
          <h2 className="mt-6 font-serif text-xl">Shared Folders</h2>
          {sharedFolders.length === 0 ? (
            <div className="glass-subpanel glass-muted mt-3 rounded-2xl p-6 text-center text-xs">
              No shared folders right now.
            </div>
          ) : (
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
          )}

          <h2 className="mt-7 font-serif text-xl">Shared Files</h2>
          {sharedFiles.length === 0 ? (
            <div className="glass-subpanel glass-muted mt-3 rounded-2xl p-6 text-center text-xs">
              No individually shared files right now.
            </div>
          ) : (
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
