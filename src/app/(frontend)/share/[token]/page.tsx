'use client'

import { useParams, useSearchParams } from 'next/navigation'
import React, { Suspense } from 'react'
import { SharedFolderBrowser } from '@/components/drive/shared-folder-browser'

function SharedRouteInner() {
  const params = useParams<{ token: string }>()
  const searchParams = useSearchParams()
  const token = params?.token ? decodeURIComponent(params.token) : ''
  const initialFolderId = searchParams.get('folder')

  return <SharedFolderBrowser token={token} initialFolderId={initialFolderId} />
}

export default function SharedItemPage() {
  return (
    <Suspense
      fallback={
        <main className="glass-stage theme-sunlit-amber min-h-screen px-4 py-10">
          <div className="glass-window mx-auto max-w-5xl rounded-[30px] p-8 text-center text-xs glass-muted">
            Loading shared folder...
          </div>
        </main>
      }
    >
      <SharedRouteInner />
    </Suspense>
  )
}
