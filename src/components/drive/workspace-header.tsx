'use client'

import React from 'react'
import { GoogleDriveMark, UiIcon } from './drive-icons'
import type { NavTab } from './use-drive-workspace'

interface WorkspaceHeaderProps {
  activeTab: NavTab
  usedGb: number
  totalGb: number
  activeCount: number
  searchQuery: string
  searchInputRef: React.RefObject<HTMLInputElement | null>
  firstName: string
  userName: string
  avatarGradient: string
  onBrandClick: () => void
  onOpenStorage: () => void
  onSearchChange: (value: string) => void
  onClearSearch: () => void
  onOpenConnect: () => void
  onOpenProfile: () => void
}

export function WorkspaceHeader({
  activeTab,
  usedGb,
  totalGb,
  activeCount,
  searchQuery,
  searchInputRef,
  firstName,
  userName,
  avatarGradient,
  onBrandClick,
  onOpenStorage,
  onSearchChange,
  onClearSearch,
  onOpenConnect,
  onOpenProfile,
}: WorkspaceHeaderProps) {
  return (
    <header className="glass-divider flex flex-wrap items-center justify-between gap-2.5 border-b px-3.5 py-2.5 sm:px-6 sm:py-3">
      {/* Left: Window Dots + Brand + Pool Pill */}
      <div className="flex items-center gap-3">
        <div className="hidden items-center gap-1.5 md:flex" aria-hidden="true">
          <span className="h-2.5 w-2.5 rounded-full bg-[#f87171]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#34d399]" />
        </div>

        <button
          type="button"
          onClick={onBrandClick}
          className="flex items-center gap-2 rounded-full pr-2 text-left transition hover:opacity-90"
        >
          <span className="glass-btn-primary flex h-8 w-8 items-center justify-center rounded-xl text-white">
            <UiIcon name="cloud" size={17} />
          </span>
          <span className="text-lg font-bold tracking-tight">
            pails<span className="glass-accent-text">.</span>
          </span>
        </button>

        <button
          type="button"
          onClick={onOpenStorage}
          className="glass-btn hidden items-center gap-2 rounded-full px-3 py-1 text-[11px] font-medium sm:inline-flex"
        >
          <GoogleDriveMark size={13} />
          <span>
            {usedGb} / {totalGb} GB Pool
          </span>
          <span className="glass-success-badge rounded-full px-1.5 py-0.5 text-[10px] font-semibold">
            {activeCount} {activeCount === 1 ? 'Drive' : 'Drives'}
          </span>
        </button>
      </div>

      {/* Center: Quick Search Capsule */}
      <div
        className={`order-3 w-full sm:order-none sm:w-auto sm:flex-1 sm:max-w-[420px] ${
          activeTab === 'Library' ? 'xl:hidden' : ''
        }`}
      >
        <label className="flex h-10 items-center gap-2.5 rounded-full bg-gradient-to-r from-[#b95817] via-[#cc6b24] to-[#b45318] p-1 shadow-sm">
          <span className="glass-input flex h-full flex-1 items-center gap-2 rounded-full border-0 px-3.5 shadow-none">
            <input
              ref={searchInputRef}
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Quick search files & folders..."
              aria-label="Quick search files and folders"
              className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[var(--glass-muted-color)]"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={onClearSearch}
                aria-label="Clear search"
                className="glass-muted transition hover:text-[var(--glass-text)]"
              >
                <UiIcon name="close" size={13} />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="glass-surface-subtle glass-muted hidden rounded-md px-1.5 py-0.5 font-sans text-[10px] font-medium sm:inline-block"
              >
                /
              </kbd>
            )}
            <UiIcon name="search" size={15} className="glass-accent-text shrink-0" />
          </span>
        </label>
      </div>

      {/* Right: Connect Drive CTA (accessible on all viewports) + Profile Studio Button */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenConnect}
          aria-label="Connect Google Drive"
          className="glass-btn inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold sm:px-3"
        >
          <UiIcon name="plus" size={13} />
          <span className="hidden min-[380px]:inline md:hidden">Connect</span>
          <span className="hidden md:inline">Connect Drive</span>
        </button>

        <button
          type="button"
          onClick={onOpenProfile}
          aria-label="Open profile and glassmorphism background picker"
          className="glass-btn flex items-center gap-2 rounded-full p-1 pr-2.5"
        >
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br ${avatarGradient} text-xs font-bold text-white shadow-xs`}
          >
            {(userName.trim()[0] ?? 'E').toUpperCase()}
          </span>
          <span className="max-w-[96px] truncate text-xs font-semibold">{firstName}</span>
          <UiIcon name="sparkle" size={13} className="glass-accent-text" />
        </button>
      </div>
    </header>
  )
}
