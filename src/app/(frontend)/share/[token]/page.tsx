'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  detectViewerFormat,
  formatFileTitle,
  getFileExtension,
  type DriveFile,
  type DriveFolder,
} from '@/components/drive/drive-data'
import { FilePocketThumb, FolderPocketThumb, UiIcon } from '@/components/drive/drive-icons'
import { FilePreviewModal } from '@/components/drive/drive-modals'

interface SharedResponse {
  kind: 'folder' | 'file'
  rootId?: string
  rootName: string
  currentFolderId?: string
  ownerLabel: string
  folders: DriveFolder[]
  files: DriveFile[]
  error?: string
}

export default function SharedItemPage() {
  const params = useParams<{ token: string }>()
  const token = params?.token ?? ''

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [ownerLabel, setOwnerLabel] = useState('')
  const [rootName, setRootName] = useState('Shared Bucket')
  const [rootId, setRootId] = useState<string | null>(null)
  const [folderStack, setFolderStack] = useState<{ id: string; name: string }[]>([])
  const [folders, setFolders] = useState<DriveFolder[]>([])
  const [files, setFiles] = useState<DriveFile[]>([])
  const [previewFileId, setPreviewFileId] = useState<string | null>(null)

  const loadFolder = useCallback(
    async (folderId?: string) => {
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

        setOwnerLabel(data.ownerLabel)
        setRootName(data.rootName)
        if (data.rootId && !rootId) {
          setRootId(data.rootId)
          setFolderStack([{ id: data.rootId, name: data.rootName }])
        }
        setFolders(data.folders ?? [])
        setFiles(data.files ?? [])
        if (data.kind === 'file' && data.files?.[0]) {
          setPreviewFileId(data.files[0].id)
        }
      } catch {
        setError('Failed to connect to Pails shared cloud.')
      } finally {
        setLoading(false)
      }
    },
    [rootId, token],
  )

  useEffect(() => {
    void loadFolder()
  }, [loadFolder])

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

  const openSubfolder = (fld: DriveFolder) => {
    setFolderStack((prev) => [...prev, { id: fld.id, name: fld.name }])
    void loadFolder(fld.id)
  }

  const jumpToBreadcrumb = (idx: number) => {
    const target = folderStack[idx]
    if (!target) return
    setFolderStack((prev) => prev.slice(0, idx + 1))
    void loadFolder(target.id)
  }

  return (
    <main className="glass-stage theme-sunlit-amber min-h-screen px-3 py-5 sm:px-6 sm:py-8">
      <div className="glass-window mx-auto max-w-5xl rounded-[30px] p-4 sm:p-8">
        <header className="glass-divider flex flex-wrap items-center justify-between gap-3 border-b pb-5">
          <div>
            <div className="flex items-center gap-2">
              <span className="glass-btn-primary flex h-7 w-7 items-center justify-center rounded-xl text-white">
                <UiIcon name="cloud" size={14} />
              </span>
              <span className="text-sm font-bold tracking-tight">
                pails<span className="glass-accent-text">.</span>
              </span>
              <span className="glass-success-badge rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                Shared Cloud Link
              </span>
            </div>
            <h1 className="mt-2 font-serif text-2xl tracking-tight sm:text-3xl">{rootName}</h1>
            <p className="glass-muted mt-0.5 text-xs">
              {ownerLabel
                ? `Shared by ${ownerLabel} · View & open files inside Pails`
                : 'Loading shared cloud folder...'}
            </p>
          </div>
          <Link href="/" className="glass-btn rounded-full px-4 py-2 text-xs font-semibold">
            Open My Pails
          </Link>
        </header>

        {folderStack.length > 1 && (
          <div className="mt-4 flex flex-wrap items-center gap-1.5 text-xs">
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

        <div className="mt-6">
          {loading ? (
            <div className="glass-subpanel rounded-2xl p-10 text-center text-xs glass-muted">
              Loading shared items...
            </div>
          ) : error ? (
            <div className="glass-subpanel rounded-2xl p-8 text-center">
              <p className="text-sm font-semibold glass-danger-text">{error}</p>
              <Link
                href="/"
                className="glass-btn-primary mt-4 inline-block rounded-full px-5 py-2 text-xs font-semibold text-white"
              >
                Go to Pails Home
              </Link>
            </div>
          ) : folders.length === 0 && files.length === 0 ? (
            <div className="glass-subpanel rounded-2xl p-10 text-center text-xs glass-muted">
              This shared folder is empty.
            </div>
          ) : (
            <div className="space-y-6">
              {folders.length > 0 && (
                <section>
                  <h2 className="mb-3 font-serif text-xl">Folders</h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {folders.map((fld) => (
                      <button
                        key={fld.id}
                        type="button"
                        onClick={() => openSubfolder(fld)}
                        className="glass-card group flex items-center gap-3.5 rounded-[20px] p-4 text-left transition hover:-translate-y-0.5"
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
                            Open folder · {fld.updatedAgo}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {files.length > 0 && (
                <section>
                  <h2 className="mb-3 font-serif text-xl">Files</h2>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {files.map((file) => {
                      const ext = getFileExtension(file.name)
                      return (
                        <button
                          key={file.id}
                          type="button"
                          onClick={() => setPreviewFileId(file.id)}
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
                              {file.kind} · {file.sizeLabel}
                            </p>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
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
    </main>
  )
}
