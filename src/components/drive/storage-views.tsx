'use client'

import Link from 'next/link'
import React, { useState } from 'react'
import { GLASS_THEMES, type DriveAccount, type GlassThemeId } from './drive-data'
import { GoogleDriveMark, UiIcon } from './drive-icons'
import {
  ANDROID_APK_DOWNLOAD_URL,
  ANDROID_APK_RELEASE_URL,
  isNativeAndroidApp,
} from './mobile-bridge'
import type { PoolMode } from './use-drive-workspace'

export interface UnifiedStorageStripProps {
  accounts: DriveAccount[]
  poolMode: PoolMode
  onOpenConnect: () => void
  onOpenStorageHub: () => void
}

export interface StorageAndSettingsViewProps {
  mode: 'Storage' | 'Settings'
  accounts: DriveAccount[]
  poolMode: PoolMode
  glassTheme: GlassThemeId
  onChangePoolMode: (mode: PoolMode) => void
  onSelectTheme: (theme: GlassThemeId) => void
  onOpenConnect: () => void
  onOpenProfile: () => void
  onToggleAccountStatus: (accountId: string) => void
  onSetPrimaryAccount: (accountId: string) => void
  onRemoveAccount: (accountId: string) => void
  onOpenFolderByAccount: (accountId: string) => void
}

export function computeStorageTotals(accounts: DriveAccount[]) {
  const active = accounts.filter((a) => a.status === 'connected')
  const usedGb = active.reduce((sum, a) => sum + a.usedGb, 0)
  const totalGb = active.reduce((sum, a) => sum + a.totalGb, 0)
  const docsGb = active.reduce((sum, a) => sum + a.breakdown.docsGb, 0)
  const photosGb = active.reduce((sum, a) => sum + a.breakdown.photosGb, 0)
  const videosGb = active.reduce((sum, a) => sum + a.breakdown.videosGb, 0)
  const vectorsGb = active.reduce((sum, a) => sum + a.breakdown.vectorsGb, 0)
  const freeGb = Math.max(0, totalGb - usedGb)
  const usedPct = totalGb > 0 ? Math.min(100, Math.round((usedGb / totalGb) * 100)) : 0

  return {
    activeCount: active.length,
    usedGb: Number(usedGb.toFixed(1)),
    totalGb: Number(totalGb.toFixed(1)),
    freeGb: Number(freeGb.toFixed(1)),
    usedPct,
    docsPct: totalGb > 0 ? (docsGb / totalGb) * 100 : 0,
    photosPct: totalGb > 0 ? (photosGb / totalGb) * 100 : 0,
    videosPct: totalGb > 0 ? (videosGb / totalGb) * 100 : 0,
    vectorsPct: totalGb > 0 ? (vectorsGb / totalGb) * 100 : 0,
    docsGb: Number(docsGb.toFixed(1)),
    photosGb: Number(photosGb.toFixed(1)),
    videosGb: Number(videosGb.toFixed(1)),
    vectorsGb: Number(vectorsGb.toFixed(1)),
  }
}

/**
 * Compact Combined Storage Collection Strip for Home screen
 */
export function UnifiedStorageStrip({
  accounts,
  poolMode,
  onOpenConnect,
  onOpenStorageHub,
}: UnifiedStorageStripProps) {
  const stats = computeStorageTotals(accounts)

  return (
    <section className="glass-card rounded-[22px] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="font-serif text-lg sm:text-xl">
            {poolMode === 'unified' ? 'Unified Storage Bucket' : 'Combined Storage Collection'}
          </h2>
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold">
            <span
              className={`h-2 w-2 rounded-full ${
                stats.activeCount > 0 ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            {stats.usedGb} GB of {stats.totalGb} GB ({stats.usedPct}% Used)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenStorageHub}
            className="glass-btn rounded-full px-3 py-1.5 text-[11px] font-medium"
          >
            Pool Details
          </button>
          <button
            type="button"
            onClick={onOpenConnect}
            className="glass-btn-primary inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold text-white"
          >
            <UiIcon name="plus" size={13} />
            Add Drive
          </button>
        </div>
      </div>

      {/* Multi-segment bar (outer glass-track handles overflow-hidden & rounded-full) */}
      <div className="glass-track mt-3.5 flex h-3 w-full rounded-full p-0.5">
        <div
          className="h-full bg-[#f08c5b] transition-all"
          style={{ width: `${stats.docsPct}%` }}
        />
        <div
          className="h-full bg-[#5f8ef7] transition-all"
          style={{ width: `${stats.photosPct}%` }}
        />
        <div
          className="h-full bg-[#9b6bf2] transition-all"
          style={{ width: `${stats.videosPct}%` }}
        />
        <div
          className="h-full bg-[#2dd4bf] transition-all"
          style={{ width: `${stats.vectorsPct}%` }}
        />
      </div>

      {/* Category Legend + Connected Gmail Chips */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 glass-muted">
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-[#f08c5b]" />
            PDF & Docs · {stats.docsGb} GB
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-[#5f8ef7]" />
            Photos · {stats.photosGb} GB
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-[#9b6bf2]" />
            Videos · {stats.videosGb} GB
          </span>
          <span className="inline-flex items-center gap-1.5">
            <i className="h-2 w-2 rounded-full bg-[#2dd4bf]" />
            Vectors · {stats.vectorsGb} GB
          </span>
          <span className="font-medium">{stats.freeGb} GB Free</span>
        </div>

        {poolMode === 'unified' ? (
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium">
            <GoogleDriveMark size={11} />
            <span>
              {stats.activeCount} {stats.activeCount === 1 ? 'Drive' : 'Drives'} Combined in 1
              Bucket
            </span>
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5">
            {accounts.map((acc) => {
              const isPaused = acc.status === 'paused'
              return (
                <button
                  key={acc.id}
                  type="button"
                  onClick={onOpenStorageHub}
                  title={isPaused ? `${acc.email} (Paused)` : acc.email}
                  className={`glass-btn inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium ${
                    isPaused ? 'opacity-65' : ''
                  }`}
                >
                  <GoogleDriveMark size={11} />
                  <span>{acc.email.split('@')[0]}</span>
                  {isPaused ? (
                    <span className="glass-warning-badge rounded-full px-1.5 py-0.5 text-[9px] font-semibold">
                      Paused
                    </span>
                  ) : (
                    <span className="glass-muted">
                      {acc.usedGb}/{acc.totalGb}G
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        )}
      </div>
    </section>
  )
}

/**
 * Dedicated Storage Collection & Workspace Settings View
 */
export function StorageAndSettingsView({
  mode,
  accounts,
  poolMode,
  glassTheme,
  onChangePoolMode,
  onSelectTheme,
  onOpenConnect,
  onOpenProfile,
  onToggleAccountStatus,
  onSetPrimaryAccount,
  onRemoveAccount,
  onOpenFolderByAccount,
}: StorageAndSettingsViewProps) {
  const stats = computeStorageTotals(accounts)
  const [confirmRemoveId, setConfirmRemoveId] = useState<string | null>(null)
  const bestRoutingDrive = [...accounts]
    .filter((a) => a.status === 'connected')
    .sort((a, b) => b.totalGb - b.usedGb - (a.totalGb - a.usedGb))[0]

  return (
    <div className="mx-auto max-w-[1120px] px-4 py-6 sm:px-9 sm:py-9">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
            {mode === 'Storage' ? 'UNIFIED GOOGLE DRIVE POOL' : 'WORKSPACE PREFERENCES & ACCOUNTS'}
          </p>
          <h1 className="mt-1 font-serif text-3xl tracking-tight sm:text-[38px]">
            {mode === 'Storage' ? 'Storage Collection' : 'Workspace Settings'}
          </h1>
          <p className="mt-1 text-xs sm:text-sm glass-muted">
            {mode === 'Storage'
              ? 'Every connected Google account combines into one unified capacity pool with smart free-space routing.'
              : 'Manage connected Google Drive accounts, permissions, and your glassmorphism workspace appearance.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'Settings' && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="glass-btn inline-flex items-center gap-2 rounded-full px-4 py-3 text-xs font-semibold"
            >
              <UiIcon name="user" size={15} />
              <span>Edit Profile</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenConnect}
            className="glass-btn-primary inline-flex items-center gap-2 rounded-full px-5 py-3 text-xs font-semibold text-white"
          >
            <GoogleDriveMark size={16} />
            <span>Connect Google Drive</span>
          </button>
        </div>
      </div>

      {/* Mode-Specific Top Panel */}
      {mode === 'Storage' ? (
        <div className="glass-card mt-6 rounded-[26px] p-5 sm:p-7">
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <span className="glass-pill inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold">
                <UiIcon name="storage" size={13} />
                {stats.activeCount} Active Google Drive{stats.activeCount === 1 ? '' : 's'} Pooled
              </span>
              <div className="mt-4 flex items-baseline gap-2.5">
                <span className="font-serif text-4xl sm:text-5xl">{stats.usedGb} GB</span>
                <span className="text-sm glass-muted">
                  used out of <strong className="font-semibold">{stats.totalGb} GB</strong> combined
                  ({stats.freeGb} GB available)
                </span>
              </div>

              <div className="glass-track mt-5 flex h-4 w-full rounded-full p-0.5">
                <div
                  className="h-full bg-[#f08c5b] transition-all"
                  style={{ width: `${stats.docsPct}%` }}
                />
                <div
                  className="h-full bg-[#5f8ef7] transition-all"
                  style={{ width: `${stats.photosPct}%` }}
                />
                <div
                  className="h-full bg-[#9b6bf2] transition-all"
                  style={{ width: `${stats.videosPct}%` }}
                />
                <div
                  className="h-full bg-[#2dd4bf] transition-all"
                  style={{ width: `${stats.vectorsPct}%` }}
                />
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                {[
                  { label: 'PDF & Docs', val: `${stats.docsGb} GB`, dot: 'bg-[#f08c5b]' },
                  { label: 'Photos', val: `${stats.photosGb} GB`, dot: 'bg-[#5f8ef7]' },
                  { label: 'Videos', val: `${stats.videosGb} GB`, dot: 'bg-[#9b6bf2]' },
                  { label: 'Vectors', val: `${stats.vectorsGb} GB`, dot: 'bg-[#2dd4bf]' },
                ].map((cat) => (
                  <div key={cat.label} className="glass-subpanel rounded-2xl p-3">
                    <div className="flex items-center gap-1.5 text-[11px] glass-muted">
                      <span className={`h-2 w-2 rounded-full ${cat.dot}`} />
                      <span>{cat.label}</span>
                    </div>
                    <p className="mt-1 text-sm font-bold">{cat.val}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="glass-subpanel flex flex-col justify-between rounded-[22px] p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-serif text-xl">Unified Bucket Engine</h2>
                  <span className="glass-success-badge rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                    {accounts.length === 0
                      ? 'Ready to Connect'
                      : stats.activeCount > 0
                        ? 'Auto-Routing Active'
                        : 'All Drives Paused'}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-5 glass-muted">
                  All connected Google Drives combine into a single unified bucket. Every upload is
                  automatically placed where capacity is available without asking you to pick a
                  drive. You can view per-drive classification or split into separate buckets
                  anytime in Workspace Settings.
                </p>
              </div>
              <div className="glass-surface-subtle mt-4 flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-xs">
                <span className="font-medium">Bucket Mode</span>
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <GoogleDriveMark size={13} />
                  <span>
                    {poolMode === 'unified'
                      ? 'One Unified Bucket'
                      : `Split (${stats.activeCount} Drives)`}
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-[1.25fr_1fr]">
          {/* Workspace Appearance & Glass Theme Picker */}
          <div className="glass-card rounded-[26px] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-serif text-xl">Workspace Appearance</h2>
                <p className="mt-0.5 text-xs glass-muted">
                  Switch your frosted glass atmosphere across every panel, modal, and toolbar.
                </p>
              </div>
              <span className="glass-pill rounded-full px-2.5 py-1 text-[10px] font-semibold">
                {GLASS_THEMES.find((t) => t.id === glassTheme)?.name ?? 'Theme'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {GLASS_THEMES.map((theme) => {
                const active = glassTheme === theme.id
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSelectTheme(theme.id)}
                    aria-pressed={active}
                    className={`rounded-2xl p-1.5 text-left transition ${
                      active
                        ? 'glass-control-active ring-2 ring-[var(--glass-accent)]'
                        : 'glass-btn'
                    }`}
                  >
                    <span
                      className={`${theme.previewClass} relative block h-12 w-full overflow-hidden rounded-xl border glass-divider`}
                    >
                      <span className="absolute inset-1.5 rounded-lg border border-white/55 bg-white/25 backdrop-blur-xs" />
                      {active && (
                        <span className="absolute right-1.5 top-1.5 flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[var(--glass-accent)] text-white shadow-xs">
                          <UiIcon name="check" size={11} />
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 block truncate px-0.5 text-[11px] font-semibold">
                      {theme.name}
                    </span>
                    <span className="block truncate px-0.5 text-[9px] glass-muted">
                      {theme.subtitle}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Bucket Mode & Upload Routing Preferences */}
          <div className="glass-card flex flex-col justify-between rounded-[26px] p-5 sm:p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-serif text-xl">Bucket Organization</h2>
                <span className="glass-success-badge rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                  {stats.activeCount} / {accounts.length} Active
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-5 glass-muted">
                Choose whether connected Google Drives act as one combined bucket everywhere or
                appear divided as individual Drive buckets.
              </p>

              <div className="glass-surface-subtle mt-4 grid grid-cols-2 gap-1.5 rounded-2xl p-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => onChangePoolMode('unified')}
                  aria-pressed={poolMode === 'unified'}
                  className={`rounded-xl px-3 py-2 text-left transition ${
                    poolMode === 'unified' ? 'glass-control-active font-semibold' : 'glass-muted'
                  }`}
                >
                  <span className="block text-[11px]">One Big Bucket</span>
                  <span className="block text-[10px] opacity-75">Auto-combine all Drives</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangePoolMode('split')}
                  aria-pressed={poolMode === 'split'}
                  className={`rounded-xl px-3 py-2 text-left transition ${
                    poolMode === 'split' ? 'glass-control-active font-semibold' : 'glass-muted'
                  }`}
                >
                  <span className="block text-[11px]">Split Small Buckets</span>
                  <span className="block text-[10px] opacity-75">Manage per Google Drive</span>
                </button>
              </div>

              <div className="glass-surface-subtle mt-3 space-y-1.5 rounded-2xl p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="glass-muted">Total pooled headroom</span>
                  <span className="font-semibold">{stats.freeGb} GB available</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="glass-muted">Auto-routing target</span>
                  <span className="truncate font-semibold">
                    {bestRoutingDrive ? bestRoutingDrive.email : 'No active Drive'}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
                >
                  <UiIcon name="user" size={14} />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenConnect}
                  className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold"
                >
                  <UiIcon name="plus" size={14} />
                  <span>Link Account</span>
                </button>
              </div>
              <div className="flex items-center gap-3 text-[11px] glass-muted">
                <Link href="/privacy-policy" className="hover:underline">
                  Privacy
                </Link>
                <Link href="/terms-of-service" className="hover:underline">
                  Terms
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Per-Drive Classification (Shown in Settings, or in Storage only when Split mode is enabled) */}
      {(mode === 'Settings' || poolMode === 'split') && (
        <div className="mt-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-serif text-xl">
              {mode === 'Settings'
                ? 'Per-Drive Classification & Accounts'
                : 'Per-Drive Health & Usage'}
            </h2>
            <span className="text-xs glass-muted">
              {accounts.length} linked account{accounts.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {accounts.map((acc) => {
              const pct = Math.min(100, Math.round((acc.usedGb / acc.totalGb) * 100))
              const free = Math.max(0, acc.totalGb - acc.usedGb).toFixed(1)
              const isPaused = acc.status === 'paused'
              const isConfirmingRemove = confirmRemoveId === acc.id

              return (
                <div
                  key={acc.id}
                  className={`glass-card flex flex-col justify-between rounded-[24px] p-5 transition ${
                    isPaused ? 'opacity-75' : ''
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="glass-icon-tile flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl">
                          <GoogleDriveMark size={22} />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold">{acc.label}</h3>
                          <p className="truncate text-xs glass-muted">{acc.email}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {acc.isLiveOAuth && (
                          <span className="glass-success-badge rounded-full px-2 py-0.5 text-[10px] font-semibold">
                            Live
                          </span>
                        )}
                        {isPaused && (
                          <span className="glass-warning-badge rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                            Paused
                          </span>
                        )}
                        {acc.isPrimary && (
                          <span className="glass-pill glass-accent-text rounded-full px-2.5 py-0.5 text-[10px] font-semibold">
                            Primary
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-4 flex items-baseline justify-between text-xs">
                      <span className="font-semibold">
                        {acc.usedGb} GB / {acc.totalGb} GB
                      </span>
                      <span className="glass-muted">
                        {free} GB free · {acc.lastSynced}
                      </span>
                    </div>
                    <div className="glass-track mt-2 h-2.5 w-full rounded-full">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#ea580c] to-[#f59e0b] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {acc.scopes.map((sc) => (
                        <span
                          key={sc}
                          className="glass-surface-subtle rounded-full px-2.5 py-0.5 text-[10px] glass-muted"
                        >
                          {sc}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="mt-5 border-t glass-divider pt-3.5 text-xs">
                    {isConfirmingRemove ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] font-medium glass-danger-text">
                          Disconnect this Drive?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmRemoveId(null)}
                            className="glass-btn rounded-full px-3 py-1.5 text-[11px] font-medium"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setConfirmRemoveId(null)
                              onRemoveAccount(acc.id)
                            }}
                            className="rounded-full bg-rose-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-rose-700"
                          >
                            Confirm remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenFolderByAccount(acc.id)}
                          className="glass-btn rounded-full px-3 py-1.5 text-[11px] font-medium"
                        >
                          Browse Files
                        </button>
                        <div className="flex items-center gap-1.5">
                          {!acc.isPrimary && acc.status === 'connected' && (
                            <button
                              type="button"
                              onClick={() => onSetPrimaryAccount(acc.id)}
                              className="glass-btn rounded-full px-2.5 py-1.5 text-[11px]"
                            >
                              Set Primary
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onToggleAccountStatus(acc.id)}
                            className="glass-btn rounded-full px-2.5 py-1.5 text-[11px]"
                          >
                            {acc.status === 'connected' ? 'Pause' : 'Resume'}
                          </button>
                          {accounts.length > 1 && (
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveId(acc.id)}
                              aria-label={`Remove ${acc.email}`}
                              className="glass-btn glass-danger-text flex h-7 w-7 items-center justify-center rounded-full"
                            >
                              <UiIcon name="trash" size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )
            })}

            {/* Add New Google Drive Card */}
            <button
              type="button"
              onClick={onOpenConnect}
              className="glass-subpanel flex min-h-[210px] flex-col items-center justify-center rounded-[24px] border-2 border-dashed glass-divider p-6 text-center transition hover:scale-[1.01]"
            >
              <span className="glass-btn flex h-12 w-12 items-center justify-center rounded-2xl">
                <UiIcon name="plus" size={22} />
              </span>
              <p className="mt-3 font-serif text-xl">Add another Google Drive</p>
              <p className="mt-1 max-w-[230px] text-xs glass-muted">
                Sign in with another Gmail ID to expand your combined storage pool.
              </p>
            </button>
          </div>
        </div>
      )}

      {/* Mobile Android APK Storage Device Card */}
      <div className="glass-card mt-6 flex flex-wrap items-center justify-between gap-4 rounded-[24px] p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="glass-success-badge rounded-full px-3 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em]">
              {isNativeAndroidApp() ? 'Connected via Android APK' : 'Android Mobile Storage App'}
            </span>
          </div>
          <h2 className="mt-2 font-serif text-xl">Use Mobile Phone as Connected Cloud Storage</h2>
          <p className="glass-muted mt-1 max-w-2xl text-xs leading-5">
            Install the GitHub-built Android APK to share photos, videos, and files directly from
            Android Gallery or WhatsApp into your Unified Bucket, open shared folder URLs right in
            the app, and launch external Android Gallery / VLC / PDF viewers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={ANDROID_APK_RELEASE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn inline-flex items-center gap-1.5 rounded-full px-3.5 py-2.5 text-xs font-medium"
          >
            <UiIcon name="external" size={13} />
            <span>GitHub Release</span>
          </a>
          <a
            href={ANDROID_APK_DOWNLOAD_URL}
            download="UnifiedDrive-mobile.apk"
            target="_blank"
            rel="noopener noreferrer"
            className="glass-btn-primary inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-xs font-semibold text-white"
          >
            <UiIcon name="download" size={14} />
            <span>Download Android APK</span>
          </a>
        </div>
      </div>
    </div>
  )
}
