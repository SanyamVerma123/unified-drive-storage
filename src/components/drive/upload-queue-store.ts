import type { FileKind } from './drive-data'

export interface PersistedUploadRecord {
  id: string
  file?: Blob
  name: string
  kind: FileKind
  sizeLabel: string
  sizeMb: number
  sizeBytes: number
  mimeType: string
  accountId: string
  accountEmail: string
  folderId: string
  targetFolderExternalId?: string
  progress: number
  ringColor: 'orange' | 'purple'
  uploadUrl?: string
  createdAt: number
}

const DB_NAME = 'pails_upload_db'
const STORE_NAME = 'pending_uploads'

function openQueueDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null)
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1)
      req.onupgradeneeded = () => {
        const db = req.result
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' })
        }
      }
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

async function putRecord(record: PersistedUploadRecord): Promise<void> {
  const db = await openQueueDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      store.put(record)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function savePendingUpload(record: PersistedUploadRecord): Promise<void> {
  try {
    await putRecord(record)
  } catch {
    // If disk quota prevents storing large Blob bytes, still persist metadata so UI preserves queue item
    const { file: _omit, ...metaOnly } = record
    await putRecord(metaOnly)
  }
}

export async function updatePendingUploadState(
  id: string,
  patch: Partial<Pick<PersistedUploadRecord, 'progress' | 'uploadUrl'>>,
): Promise<void> {
  const db = await openQueueDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      const getReq = store.get(id)
      getReq.onsuccess = () => {
        const current = getReq.result as PersistedUploadRecord | undefined
        if (current) {
          store.put({
            ...current,
            progress: patch.progress ?? current.progress,
            uploadUrl: patch.uploadUrl ?? current.uploadUrl,
          })
        }
      }
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function removePendingUpload(id: string): Promise<void> {
  const db = await openQueueDb()
  if (!db) return
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(id)
      tx.oncomplete = () => {
        db.close()
        resolve()
      }
      tx.onerror = () => {
        db.close()
        resolve()
      }
    } catch {
      db.close()
      resolve()
    }
  })
}

export async function listPendingUploads(): Promise<PersistedUploadRecord[]> {
  const db = await openQueueDb()
  if (!db) return []
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => {
        db.close()
        const rows = (req.result as PersistedUploadRecord[] | undefined) ?? []
        resolve(rows.sort((a, b) => b.createdAt - a.createdAt))
      }
      req.onerror = () => {
        db.close()
        resolve([])
      }
    } catch {
      db.close()
      resolve([])
    }
  })
}
