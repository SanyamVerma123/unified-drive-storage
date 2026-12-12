import React from 'react'
import type { FileKind } from './drive-data'

export type UiIconName =
  | 'home'
  | 'folder'
  | 'folder-open'
  | 'shared'
  | 'star'
  | 'settings'
  | 'storage'
  | 'search'
  | 'plus'
  | 'bell'
  | 'chevron-down'
  | 'chevron-right'
  | 'arrow-left'
  | 'arrow-right'
  | 'more'
  | 'cloud'
  | 'lock'
  | 'close'
  | 'grid'
  | 'list'
  | 'check'
  | 'upload'
  | 'sparkle'
  | 'user'
  | 'external'
  | 'trash'
  | 'download'
  | 'return-key'
  | 'play'
  | 'pause'

export function UiIcon({
  name,
  size = 18,
  className = '',
  filled = false,
}: {
  name: UiIconName
  size?: number
  className?: string
  filled?: boolean
}) {
  const paths: Record<UiIconName, React.ReactNode> = {
    home: (
      <>
        <path d="m3.5 10.2 8.5-6.7 8.5 6.7v8.8a1.8 1.8 0 0 1-1.8 1.8H5.3a1.8 1.8 0 0 1-1.8-1.8z" />
        <path d="M9.2 20.8v-6.3h5.6v6.3" />
      </>
    ),
    folder: (
      <path d="M3 6.5A2.2 2.2 0 0 1 5.2 4.3h3.9l2.1 2.2h7.6A2.2 2.2 0 0 1 21 8.7v9.6a2.2 2.2 0 0 1-2.2 2.2H5.2A2.2 2.2 0 0 1 3 18.3z" />
    ),
    'folder-open': (
      <>
        <path d="M3 6.5A2.2 2.2 0 0 1 5.2 4.3h3.7l2 2.2h6.9A2 2 0 0 1 19.8 8.5v1.3" />
        <path d="M3 18.4V10h16.6a1.8 1.8 0 0 1 1.7 2.3l-1.9 6.2a1.8 1.8 0 0 1-1.7 1.3H4.6A1.6 1.6 0 0 1 3 18.4Z" />
      </>
    ),
    shared: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19.5v-1.4a5.5 5.5 0 0 1 11 0v1.4" />
        <path d="M16 5.2a2.8 2.8 0 0 1 0 5.6" />
        <path d="M17.2 14.2a4.6 4.6 0 0 1 3.5 4.5v.8" />
      </>
    ),
    star: (
      <path
        fill={filled ? 'currentColor' : 'none'}
        d="m12 3.3 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6-4.4-4.3 6.1-.9z"
      />
    ),
    storage: (
      <>
        <ellipse cx="12" cy="6" rx="8" ry="3" />
        <path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6" />
        <path d="M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" />
      </>
    ),
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 2.9-.2-.1a1.7 1.7 0 0 0-2 .7l-.1.2h-3.4l-.1-.2a1.7 1.7 0 0 0-2-.7l-.2.1-1.7-2.9.1-.1a1.7 1.7 0 0 0 .3-1.9l-.1-.2-2.8-.5v-3.4l.2-.1a1.7 1.7 0 0 0 .7-2l-.1-.2 1.7-2.9.2.1a1.7 1.7 0 0 0 2-.7l.1-.2h3.4l.1.2a1.7 1.7 0 0 0 2 .7l.2-.1 1.7 2.9-.1.2a1.7 1.7 0 0 0 .7 2l.2.1v3.4z" />
      </>
    ),
    search: (
      <>
        <circle cx="10.8" cy="10.8" r="6.3" />
        <path d="m15.6 15.6 4.4 4.4" />
      </>
    ),
    plus: <path d="M12 5v14M5 12h14" />,
    bell: (
      <>
        <path d="M18 8.4a6 6 0 0 0-12 0c0 6.4-2.7 6.8-2.7 8.6h17.4c0-1.8-2.7-2.2-2.7-8.6" />
        <path d="M10.2 20.5h3.6" />
      </>
    ),
    'chevron-down': <path d="m6.8 9.5 5.2 5.2 5.2-5.2" />,
    'chevron-right': <path d="m9.5 6.8 5.2 5.2-5.2 5.2" />,
    'arrow-left': <path d="M19 12H5m6-6-6 6 6 6" />,
    'arrow-right': <path d="M5 12h14m-5-5 5 5-5 5" />,
    more: (
      <>
        <circle cx="5.5" cy="12" r="1.2" fill="currentColor" />
        <circle cx="12" cy="12" r="1.2" fill="currentColor" />
        <circle cx="18.5" cy="12" r="1.2" fill="currentColor" />
      </>
    ),
    cloud: <path d="M6.4 18.5a4.4 4.4 0 0 1-.8-8.7A6.8 6.8 0 0 1 18.8 10a4.2 4.2 0 0 1-.8 8.5z" />,
    lock: (
      <>
        <rect x="5" y="10.5" width="14" height="10" rx="2.2" />
        <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      </>
    ),
    close: <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />,
    grid: (
      <>
        <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
        <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
        <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
        <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
      </>
    ),
    list: <path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" />,
    check: <path d="m4.8 12.3 4.4 4.4L19.2 6.8" />,
    upload: (
      <>
        <path d="M12 15V4m0 0-4.2 4.2M12 4l4.2 4.2" />
        <path d="M4 15.5v2.3A2.2 2.2 0 0 0 6.2 20h11.6a2.2 2.2 0 0 0 2.2-2.2v-2.3" />
      </>
    ),
    sparkle: (
      <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9zM18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z" />
    ),
    user: (
      <>
        <circle cx="12" cy="8" r="3.6" />
        <path d="M4.8 19.8a7.2 7.2 0 0 1 14.4 0" />
      </>
    ),
    external: <path d="M7 17 17 7m0 0H9m8 0v8" />,
    trash: (
      <path d="M4.5 7h15M9.5 7V4.8c0-.5.4-.8.8-.8h3.4c.5 0 .8.3.8.8V7m-8 0 .8 11.8c.1.9.8 1.7 1.7 1.7h6c.9 0 1.6-.8 1.7-1.7L17.5 7" />
    ),
    download: (
      <>
        <path d="M12 4v11m0 0-4.2-4.2M12 15l4.2-4.2" />
        <path d="M4 16.5v1.8A1.7 1.7 0 0 0 5.7 20h12.6a1.7 1.7 0 0 0 1.7-1.7v-1.8" />
      </>
    ),
    'return-key': <path d="M18 6v5a3 3 0 0 1-3 3H6m3.5-3.5L6 14l3.5 3.5" />,
    play: <path fill={filled ? 'currentColor' : 'none'} d="M7.5 5.5 18.5 12l-11 6.5z" />,
    pause: (
      <>
        <rect
          x="6.5"
          y="5.5"
          width="3.8"
          height="13"
          rx="1"
          fill={filled ? 'currentColor' : 'none'}
        />
        <rect
          x="13.7"
          y="5.5"
          width="3.8"
          height="13"
          rx="1"
          fill={filled ? 'currentColor' : 'none'}
        />
      </>
    ),
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

export function GoogleDriveMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 44" aria-hidden="true" className="shrink-0">
      <path fill="#00875a" d="M16 2h10L10 30H0z" />
      <path fill="#2684fc" d="M10 30h32l-5 9H5z" />
      <path fill="#ffba00" d="m26 2 16 28H32L16 2z" />
      <path fill="#0066da" d="m5 39 5-9H0z" />
      <path fill="#00ac47" d="M16 2h10l5 9H11z" />
      <path fill="#ea4335" d="m37 39 5-9-5-9-5 9z" />
    </svg>
  )
}

/**
 * 3D Frosted Glass Pocket Icon:
 * Shows miniature content (photo landscape, PDF lines, vector nodes, note lines, or cinema video frame)
 * peeking inside a glossy colored glass folder pocket.
 */
export function FilePocketThumb({
  kind,
  size = 'md',
  uploadingGrey = false,
}: {
  kind: FileKind
  size?: 'sm' | 'md' | 'lg'
  uploadingGrey?: boolean
}) {
  const boxSize =
    size === 'sm'
      ? 'h-11 w-11 rounded-[14px]'
      : size === 'lg'
        ? 'h-16 w-16 rounded-[20px]'
        : 'h-[54px] w-[54px] rounded-[16px]'
  const pocketScale = size === 'sm' ? 'scale-[0.82]' : size === 'lg' ? 'scale-[1.15]' : 'scale-100'

  const palette = uploadingGrey
    ? {
        back: 'from-[#a6aab2] to-[#7f848d]',
        front: 'from-white/70 via-[#d5d8de]/75 to-[#aeb3bc]/85 border-white/80',
        glow: 'shadow-[0_4px_10px_rgba(90,95,105,0.2)]',
      }
    : kind === 'Photos'
      ? {
          back: 'from-[#7fa4ff] to-[#4f74e3]',
          front: 'from-[#b9d0ff]/80 via-[#88abff]/75 to-[#6288f0]/90 border-white/80',
          glow: 'shadow-[0_5px_12px_rgba(79,116,227,0.28)]',
        }
      : kind === 'Vectors'
        ? {
            back: 'from-[#d78cff] to-[#9b4de0]',
            front: 'from-[#ecc4ff]/80 via-[#cf8bf8]/75 to-[#aa5beb]/90 border-white/80',
            glow: 'shadow-[0_5px_12px_rgba(155,77,224,0.28)]',
          }
        : kind === 'Notes'
          ? {
              back: 'from-[#5fd3b3] to-[#1ca382]',
              front: 'from-[#b4f2df]/80 via-[#6ed8bb]/75 to-[#2db392]/90 border-white/80',
              glow: 'shadow-[0_5px_12px_rgba(28,163,130,0.26)]',
            }
          : kind === 'Video'
            ? {
                back: 'from-[#8b7cff] to-[#5b47e6]',
                front: 'from-[#cbc4ff]/85 via-[#9b8eff]/75 to-[#6b59ee]/90 border-white/80',
                glow: 'shadow-[0_5px_12px_rgba(91,71,230,0.3)]',
              }
            : {
                back: 'from-[#f6a57f] to-[#d97752]',
                front: 'from-[#ffd2bc]/85 via-[#f4ab88]/75 to-[#e2855f]/90 border-white/80',
                glow: 'shadow-[0_5px_12px_rgba(217,119,82,0.28)]',
              }

  return (
    <div
      className={`glass-icon-tile ${boxSize} flex shrink-0 items-center justify-center`}
      aria-hidden="true"
    >
      <div className={`relative h-9 w-10 ${pocketScale}`}>
        {/* Back folder tab */}
        <div
          className={`absolute inset-x-0.5 bottom-0.5 top-1 rounded-[8px] bg-gradient-to-b ${palette.back} ${palette.glow}`}
        >
          <span
            className={`absolute -top-1 left-1.5 h-2 w-4 rounded-t-[4px] bg-gradient-to-b ${palette.back}`}
          />
        </div>

        {/* Miniature inner content card peeking out */}
        <div className="absolute inset-x-1.5 bottom-1.5 top-1.5 overflow-hidden rounded-[5px] border border-white bg-white shadow-sm">
          {kind === 'Photos' ? (
            <div className="relative h-full w-full bg-gradient-to-b from-[#dbeafe] via-[#eff6ff] to-[#fde68a]">
              <span className="absolute right-1.5 top-1 h-1.5 w-1.5 rounded-full bg-[#f59e0b]" />
              <span className="absolute -bottom-1 -left-0.5 h-4 w-5 rotate-45 rounded-[2px] bg-[#60a5fa]" />
              <span className="absolute -bottom-1.5 right-0 h-4 w-5 rotate-45 rounded-[2px] bg-[#3b82f6]" />
            </div>
          ) : kind === 'Vectors' ? (
            <div className="relative h-full w-full bg-[#faf5ff] p-1">
              <svg viewBox="0 0 28 18" className="h-full w-full">
                <path d="M3 14 C 9 3, 19 3, 25 13" stroke="#9333ea" strokeWidth="1.6" fill="none" />
                <rect x="2" y="12" width="3" height="3" fill="#7e22ce" />
                <rect x="23" y="11" width="3" height="3" fill="#7e22ce" />
                <circle cx="14" cy="5.5" r="2" fill="#ec4899" />
              </svg>
            </div>
          ) : kind === 'Notes' ? (
            <div className="h-full w-full bg-[#fffdf7] px-1.5 pt-1">
              <div className="h-1 w-3.5 rounded-full bg-[#10b981]/70" />
              <div className="mt-1 h-[1.5px] w-full rounded-full bg-zinc-300" />
              <div className="mt-1 h-[1.5px] w-4/5 rounded-full bg-zinc-300" />
              <div className="mt-1 h-[1.5px] w-3/5 rounded-full bg-amber-300" />
            </div>
          ) : kind === 'Video' ? (
            <div className="relative flex h-full w-full items-center justify-center bg-gradient-to-br from-[#1e1b4b] via-[#312e81] to-[#6d28d9]">
              <div className="absolute inset-x-0.5 top-0.5 flex justify-between px-0.5">
                <span className="h-0.5 w-1 rounded-full bg-white/55" />
                <span className="h-0.5 w-1 rounded-full bg-white/55" />
                <span className="h-0.5 w-1 rounded-full bg-white/55" />
                <span className="h-0.5 w-1 rounded-full bg-white/55" />
              </div>
              <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 text-white drop-shadow-xs">
                <path fill="currentColor" d="M3 2.2 10 6 3 9.8z" />
              </svg>
            </div>
          ) : (
            <div className="h-full w-full bg-white px-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="h-1 w-3 rounded-full bg-[#ea580c]/75" />
                <span className="h-1 w-1.5 rounded-full bg-zinc-200" />
              </div>
              <div className="mt-1 h-[1.5px] w-full rounded-full bg-zinc-300" />
              <div className="mt-1 h-[1.5px] w-5/6 rounded-full bg-zinc-200" />
              <div className="mt-1 h-[1.5px] w-2/3 rounded-full bg-zinc-200" />
            </div>
          )}
        </div>

        {/* Frosted translucent front glass pocket */}
        <div
          className={`absolute inset-x-0.5 bottom-0.5 h-[19px] rounded-[7px] border bg-gradient-to-b ${palette.front} backdrop-blur-[2px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.9)]`}
        />
      </div>
    </div>
  )
}

/**
 * Folder Pocket Icon that visually previews the files/images inside the folder.
 */
export function FolderPocketThumb({
  accent = 'pink',
  previewTypes = ['PDF', 'Photos'],
  size = 'md',
}: {
  accent?: 'pink' | 'purple' | 'blue' | 'peach' | 'emerald'
  previewTypes?: FileKind[]
  size?: 'sm' | 'md' | 'lg'
}) {
  const tones = {
    pink: {
      back: 'from-[#f472b6] to-[#db2777]',
      front: 'from-[#fbcfe8]/85 via-[#f472b6]/80 to-[#db2777]/90',
      shadow: 'shadow-[0_6px_14px_rgba(219,39,119,0.26)]',
    },
    purple: {
      back: 'from-[#c084fc] to-[#7e22ce]',
      front: 'from-[#e9d5ff]/85 via-[#c084fc]/80 to-[#9333ea]/90',
      shadow: 'shadow-[0_6px_14px_rgba(147,51,234,0.26)]',
    },
    blue: {
      back: 'from-[#60a5fa] to-[#2563eb]',
      front: 'from-[#dbeafe]/85 via-[#60a5fa]/80 to-[#3b82f6]/90',
      shadow: 'shadow-[0_6px_14px_rgba(37,99,235,0.25)]',
    },
    peach: {
      back: 'from-[#fb923c] to-[#ea580c]',
      front: 'from-[#ffedd5]/85 via-[#fb923c]/80 to-[#ea580c]/90',
      shadow: 'shadow-[0_6px_14px_rgba(234,88,12,0.25)]',
    },
    emerald: {
      back: 'from-[#34d399] to-[#059669]',
      front: 'from-[#d1fae5]/85 via-[#34d399]/80 to-[#10b981]/90',
      shadow: 'shadow-[0_6px_14px_rgba(16,185,129,0.24)]',
    },
  }[accent]

  const outer =
    size === 'sm'
      ? 'h-9 w-10'
      : size === 'lg'
        ? 'h-16 w-16 rounded-[20px] glass-icon-tile flex items-center justify-center'
        : 'h-[52px] w-[52px] rounded-[16px] glass-icon-tile flex items-center justify-center'

  const hasPhoto = previewTypes.includes('Photos')
  const hasVector = previewTypes.includes('Vectors')
  const hasVideo = previewTypes.includes('Video')

  return (
    <div className={`${outer} shrink-0`} aria-hidden="true">
      <div className={`relative ${size === 'lg' ? 'h-11 w-12' : 'h-8 w-9'}`}>
        {/* Folder back plate + top tab */}
        <div
          className={`absolute inset-x-0 bottom-0 top-1 rounded-[7px] bg-gradient-to-b ${tones.back} ${tones.shadow}`}
        >
          <span
            className={`absolute -top-1 left-1 h-2 w-3.5 rounded-t-[4px] bg-gradient-to-b ${tones.back}`}
          />
        </div>

        {/* Fanned miniature content cards peeking out of the folder */}
        <div className="absolute left-1 top-1 h-5 w-4 -rotate-6 rounded-[3px] border border-white/90 bg-white p-0.5 shadow-xs">
          <div className="h-1 w-2 rounded-full bg-orange-300" />
          <div className="mt-0.5 h-[1px] w-full bg-zinc-200" />
          <div className="mt-0.5 h-[1px] w-3/4 bg-zinc-200" />
        </div>
        <div className="absolute right-1 top-0.5 h-5 w-5 rotate-6 overflow-hidden rounded-[3px] border border-white bg-gradient-to-br from-sky-100 to-amber-100 shadow-xs">
          {hasPhoto ? (
            <>
              <span className="absolute right-1 top-0.5 h-1 w-1 rounded-full bg-amber-400" />
              <span className="absolute -bottom-1 left-0.5 h-2.5 w-3.5 rotate-45 bg-blue-400" />
            </>
          ) : hasVideo ? (
            <div className="flex h-full w-full items-center justify-center bg-indigo-900 text-white">
              <span className="h-0 w-0 border-y-[3px] border-l-[5px] border-y-transparent border-l-white" />
            </div>
          ) : hasVector ? (
            <span className="absolute inset-1 rounded-full border border-purple-400" />
          ) : (
            <div className="p-0.5">
              <div className="h-1 w-2.5 rounded-full bg-emerald-400" />
              <div className="mt-0.5 h-[1px] w-full bg-zinc-300" />
            </div>
          )}
        </div>

        {/* Glossy translucent glass front flap */}
        <div
          className={`absolute inset-x-0 bottom-0 h-[17px] rounded-[6px] border border-white/75 bg-gradient-to-b ${tones.front} backdrop-blur-[2px] shadow-[inset_0_1px_1.5px_rgba(255,255,255,0.9)]`}
        />
      </div>
    </div>
  )
}
