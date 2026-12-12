'use client'

import React from 'react'
import { UiIcon, type UiIconName } from './drive-icons'
import type { NavTab } from './use-drive-workspace'

export const DOCK_ITEMS: { id: NavTab; label: string; icon: UiIconName }[] = [
  { id: 'Library', label: 'Library', icon: 'home' },
  { id: 'Folders', label: 'Folders', icon: 'folder' },
  { id: 'Storage', label: 'Storage', icon: 'storage' },
  { id: 'Shared', label: 'Shared', icon: 'shared' },
  { id: 'Starred', label: 'Starred', icon: 'star' },
  { id: 'Settings', label: 'Settings', icon: 'settings' },
]

export function WorkspaceDock({
  activeTab,
  onSelectTab,
}: {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
}) {
  return (
    <nav
      aria-label="Workspace navigation"
      className="glass-dock fixed bottom-3 left-1/2 z-30 flex max-w-[calc(100vw-16px)] -translate-x-1/2 items-center gap-0.5 overflow-x-auto rounded-full p-1.5 sm:bottom-5 sm:gap-1"
    >
      {DOCK_ITEMS.map((item) => {
        const active = activeTab === item.id
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2 text-[11px] font-medium transition sm:px-4 sm:py-2.5 ${
              active
                ? 'bg-gradient-to-b from-[#f59c6c] to-[#e07945] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_4px_12px_rgba(224,121,69,0.45)]'
                : 'text-zinc-300 hover:bg-white/12 hover:text-white'
            }`}
          >
            <UiIcon name={item.icon} size={14} />
            <span className={active ? 'inline' : 'hidden min-[480px]:inline'}>{item.label}</span>
          </button>
        )
      })}
    </nav>
  )
}

export function WorkspaceToast({
  message,
  onDismiss,
}: {
  message: string | null
  onDismiss: () => void
}) {
  if (!message) return null

  return (
    <div
      role="status"
      className="glass-dark-popover animate-glass-toast fixed bottom-24 left-1/2 z-40 flex max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-full px-4 py-2.5 text-xs text-white"
    >
      <span className="truncate">{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="shrink-0 text-white/75 transition hover:text-white"
      >
        <UiIcon name="close" size={13} />
      </button>
    </div>
  )
}
