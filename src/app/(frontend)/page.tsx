'use client'

import React, { useEffect, useRef } from 'react'
import {
  ConnectDriveModal,
  CreateItemModal,
  FilePreviewModal,
  ProfileGlassModal,
  ShareLinkModal,
} from '@/components/drive/drive-modals'
import { FolderExplorer } from '@/components/drive/folder-explorer'
import { LibraryHomeView } from '@/components/drive/library-home-view'
import { SharedView, StarredView } from '@/components/drive/shared-starred-views'
import { StorageAndSettingsView } from '@/components/drive/storage-views'
import { useDriveWorkspace } from '@/components/drive/use-drive-workspace'
import { WorkspaceDock, WorkspaceToast } from '@/components/drive/workspace-dock'
import { WorkspaceHeader } from '@/components/drive/workspace-header'

export default function HomePage() {
  const ws = useDriveWorkspace()
  const headerSearchRef = useRef<HTMLInputElement>(null)
  const sidebarSearchRef = useRef<HTMLInputElement>(null)

  const { activeTab, navigateToTab, handleSearchChange } = ws

  const handleHeaderSearchChange = (value: string) => {
    const switchingFromOtherTab = activeTab !== 'Library' && activeTab !== 'Folders'
    handleSearchChange(value)
    if (switchingFromOtherTab) {
      window.requestAnimationFrame(() => {
        if (
          headerSearchRef.current &&
          headerSearchRef.current.offsetParent === null &&
          sidebarSearchRef.current
        ) {
          sidebarSearchRef.current.focus()
          const len = sidebarSearchRef.current.value.length
          sidebarSearchRef.current.setSelectionRange(len, len)
        }
      })
    }
  }

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return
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

      event.preventDefault()
      if (activeTab !== 'Library' && activeTab !== 'Folders') {
        navigateToTab('Library')
        window.requestAnimationFrame(() => {
          const nextInput =
            sidebarSearchRef.current && sidebarSearchRef.current.offsetParent !== null
              ? sidebarSearchRef.current
              : headerSearchRef.current
          nextInput?.focus()
          nextInput?.select()
        })
        return
      }

      const candidate =
        sidebarSearchRef.current && sidebarSearchRef.current.offsetParent !== null
          ? sidebarSearchRef.current
          : headerSearchRef.current
      if (!candidate) return
      candidate.focus()
      candidate.select()
    }

    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [activeTab, navigateToTab])

  return (
    <main
      className={`glass-stage theme-${ws.effectiveTheme} min-h-screen px-0 pt-0 pb-24 sm:px-4 sm:pt-5 sm:pb-28 lg:px-7 lg:pt-6`}
    >
      <div className="glass-window mx-auto flex min-h-screen max-w-[1560px] flex-col overflow-hidden sm:min-h-[calc(100vh-2.5rem)] sm:rounded-[30px]">
        <WorkspaceHeader
          activeTab={ws.activeTab}
          usedGb={ws.storageTotals.usedGb}
          totalGb={ws.storageTotals.totalGb}
          activeCount={ws.storageTotals.activeCount}
          searchQuery={ws.searchQuery}
          searchInputRef={headerSearchRef}
          firstName={ws.firstName}
          userName={ws.userName}
          avatarGradient={ws.avatarGradient}
          onBrandClick={() => ws.navigateToTab('Library')}
          onOpenStorage={() => ws.navigateToTab('Storage')}
          onSearchChange={handleHeaderSearchChange}
          onClearSearch={() => ws.handleSearchChange('')}
          onOpenConnect={() => ws.setConnectModalOpen(true)}
          onOpenProfile={ws.handleOpenProfileModal}
        />

        <div key={ws.activeTab} className="animate-glass-tab flex-1 pb-24">
          {ws.activeTab === 'Library' && (
            <LibraryHomeView
              firstName={ws.firstName}
              accounts={ws.accounts}
              poolMode={ws.poolMode}
              heroFolders={ws.heroFolders}
              sharedFolders={ws.sharedFolders}
              searchedFolders={ws.searchedFolders}
              filteredHomeFiles={ws.filteredHomeFiles}
              recentlyAddedFiles={ws.recentlyAddedFiles}
              uploads={ws.uploads}
              storageTotalGb={ws.storageTotals.totalGb}
              fileCategory={ws.fileCategory}
              sortBy={ws.sortBy}
              searchQuery={ws.searchQuery}
              showAllHomeFiles={ws.showAllHomeFiles}
              heroMenuOpen={ws.heroMenuOpen}
              notificationsOpen={ws.notificationsOpen}
              hasUnreadNotifications={ws.hasUnreadNotifications}
              sidebarSearchRef={sidebarSearchRef}
              getFolderTotalCount={ws.getFolderTotalCount}
              onToggleHeroMenu={ws.handleToggleHeroMenu}
              onCloseHeroMenu={() => ws.setHeroMenuOpen(false)}
              onToggleNotifications={ws.handleToggleNotifications}
              onCloseNotifications={() => ws.setNotificationsOpen(false)}
              onOpenFolder={ws.openFolderInExplorer}
              onOpenConnect={() => ws.setConnectModalOpen(true)}
              onOpenStorageHub={() => ws.navigateToTab('Storage')}
              onOpenShared={() => ws.navigateToTab('Shared')}
              onOpenCreateModal={(mode) => ws.setCreateModalMode(mode)}
              onOpenFile={(fileId) => ws.setPreviewFileId(fileId)}
              onSearchChange={ws.handleSearchChange}
              onClearFilters={ws.handleClearHomeFilters}
              onSelectCategory={ws.handleSelectCategory}
              onChangeSort={ws.setSortBy}
              onToggleShowAllFiles={() => ws.setShowAllHomeFiles((v) => !v)}
              onToggleUploadPause={ws.handleToggleUploadPause}
              onCancelUpload={ws.handleCancelUpload}
            />
          )}

          {ws.activeTab === 'Folders' && (
            <FolderExplorer
              accounts={ws.accounts}
              poolMode={ws.poolMode}
              folders={ws.folders}
              files={ws.files}
              currentFolderId={ws.currentFolderId}
              accountFilter={ws.accountFilter}
              searchQuery={ws.searchQuery}
              onClearSearch={() => ws.handleSearchChange('')}
              onSelectFolder={ws.setCurrentFolderId}
              onSelectAccountFilter={ws.setAccountFilter}
              onOpenFile={(file) => ws.setPreviewFileId(file.id)}
              onShareFile={ws.handleShareFile}
              onShareFolder={ws.handleShareFolder}
              onToggleStarFile={ws.handleToggleStarFile}
              onDeleteFile={ws.handleDeleteFile}
              onDeleteFolder={ws.handleDeleteFolder}
              onRequestNewFolder={() => ws.setCreateModalMode('folder')}
              onRequestNewFile={() => ws.setCreateModalMode('file')}
            />
          )}

          {(ws.activeTab === 'Storage' || ws.activeTab === 'Settings') && (
            <StorageAndSettingsView
              mode={ws.activeTab}
              accounts={ws.accounts}
              poolMode={ws.poolMode}
              glassTheme={ws.glassTheme}
              onChangePoolMode={ws.handleChangePoolMode}
              onSelectTheme={ws.setGlassTheme}
              onOpenConnect={() => ws.setConnectModalOpen(true)}
              onOpenProfile={ws.handleOpenProfileModal}
              onToggleAccountStatus={ws.handleToggleAccountStatus}
              onSetPrimaryAccount={ws.handleSetPrimaryAccount}
              onRemoveAccount={ws.handleRemoveAccount}
              onOpenFolderByAccount={ws.handleOpenFolderByAccount}
            />
          )}

          {ws.activeTab === 'Shared' && (
            <SharedView
              sharedFolders={ws.sharedFolders}
              sharedFiles={ws.sharedFiles}
              sharedInbox={ws.sharedInbox}
              activeSharedToken={ws.activeSharedToken}
              onOpenSharedToken={ws.handleOpenSharedToken}
              onCloseSharedToken={() => ws.setActiveSharedToken(null)}
              onRemoveSharedToken={ws.handleRemoveSharedToken}
              onSharedInboxRefresh={ws.refreshSharedInbox}
              onOpenFolder={ws.openFolderInExplorer}
              onOpenFile={(fileId) => ws.setPreviewFileId(fileId)}
              onReturnLibrary={() => ws.navigateToTab('Library')}
            />
          )}

          {ws.activeTab === 'Starred' && (
            <StarredView
              folders={ws.folders}
              files={ws.files}
              starredFolders={ws.starredFolders}
              starredFiles={ws.starredFiles}
              onOpenFolder={ws.openFolderInExplorer}
              onOpenFile={(fileId) => ws.setPreviewFileId(fileId)}
              onToggleStarFolder={ws.handleToggleStarFolder}
              onToggleStarFile={ws.handleToggleStarFile}
              onExploreFolders={() => ws.navigateToTab('Folders')}
            />
          )}
        </div>
      </div>

      <WorkspaceDock activeTab={ws.activeTab} onSelectTab={ws.navigateToTab} />

      <WorkspaceToast message={ws.toastMessage} onDismiss={ws.dismissToast} />

      {ws.previewFile && (
        <FilePreviewModal
          file={ws.previewFile}
          accounts={ws.accounts}
          poolMode={ws.poolMode}
          folderPath={ws.previewFolderPath}
          mediaSiblings={ws.previewMediaSiblings}
          directTokens={ws.directTokens}
          onClose={() => ws.setPreviewFileId(null)}
          onSelectFile={(id) => ws.setPreviewFileId(id)}
          onShareFile={ws.handleShareFile}
          onToggleStar={ws.handleToggleStarFile}
          onMoveAccount={ws.handleMoveFileAccount}
          onUpdateNote={ws.handleUpdateNote}
          onDeleteFile={ws.handleDeleteFile}
          onRenameFile={ws.handleRenameFile}
          onOpenFolder={ws.openFolderInExplorer}
        />
      )}

      {ws.shareTarget && (
        <ShareLinkModal target={ws.shareTarget} onClose={() => ws.setShareTarget(null)} />
      )}

      {ws.connectModalOpen && (
        <ConnectDriveModal
          existingEmails={ws.accounts.map((a) => a.email.toLowerCase())}
          googleOAuthConfigured={ws.googleOAuthConfigured}
          onClose={() => ws.setConnectModalOpen(false)}
          onConnectAccount={ws.handleConnectAccount}
        />
      )}

      {ws.profileModalOpen && (
        <ProfileGlassModal
          userName={ws.userName}
          userHandle={ws.userHandle}
          userRole={ws.userRole}
          avatarGradient={ws.avatarGradient}
          glassTheme={ws.glassTheme}
          onUpdateProfile={ws.handleUpdateProfile}
          onPreviewTheme={ws.setPreviewTheme}
          onClose={ws.handleCloseProfileModal}
        />
      )}

      {ws.createModalMode && (
        <CreateItemModal
          mode={ws.createModalMode}
          poolMode={ws.poolMode}
          accounts={ws.accounts}
          folders={ws.folders}
          defaultFolderId={ws.currentFolderId}
          onClose={() => ws.setCreateModalMode(null)}
          onCreateFolder={ws.handleCreateFolder}
          onCreateFile={ws.handleCreateFile}
          onUploadFiles={ws.handleUploadFiles}
        />
      )}
    </main>
  )
}
