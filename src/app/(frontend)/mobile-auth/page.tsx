'use client'

import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { UiIcon } from '@/components/drive/drive-icons'

export default function MobileAuthHandoffPage() {
  const [deepLink, setDeepLink] = useState('')
  const [email, setEmail] = useState('')

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const handoff = params.get('handoff') || ''
    const mail = params.get('email') || ''
    setEmail(mail)
    if (handoff) {
      const target = `unifieddrive://auth?handoff=${encodeURIComponent(handoff)}`
      setDeepLink(target)
      const timer = window.setTimeout(() => {
        window.location.href = target
      }, 250)
      return () => window.clearTimeout(timer)
    }
  }, [])

  return (
    <main className="glass-stage theme-sunlit-amber flex min-h-screen items-center justify-center px-4 py-10">
      <div className="glass-window w-full max-w-md rounded-[30px] p-7 text-center">
        <span className="glass-btn-primary mx-auto flex h-12 w-12 items-center justify-center rounded-2xl text-white">
          <UiIcon name="check" size={22} />
        </span>
        <p className="glass-accent-text mt-4 text-[10px] font-semibold uppercase tracking-[0.2em]">
          GOOGLE DRIVE CONNECTED
        </p>
        <h1 className="mt-1.5 font-serif text-3xl tracking-tight">Return to Unified Drive</h1>
        <p className="glass-muted mt-2 text-xs leading-5">
          {email
            ? `${email} is authorized and ready to merge into your mobile storage bucket.`
            : 'Your Google Drive account is ready inside the mobile app.'}
        </p>

        {deepLink && (
          <a
            href={deepLink}
            className="glass-btn-primary mt-6 flex w-full items-center justify-center gap-2 rounded-full py-3.5 text-xs font-semibold text-white"
          >
            <UiIcon name="external" size={15} />
            <span>Open Unified Drive App</span>
          </a>
        )}

        <Link
          href="/"
          className="glass-btn mt-3 inline-flex w-full items-center justify-center rounded-full py-3 text-xs font-medium"
        >
          Continue in Web Browser Instead
        </Link>
      </div>
    </main>
  )
}
