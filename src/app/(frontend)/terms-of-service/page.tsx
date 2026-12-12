import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Terms of Service — Pails Unified Drive Storage',
  description: 'Terms of Service for Pails Unified Google Drive Storage.',
}

export default function TermsOfServicePage() {
  return (
    <main className="glass-stage theme-sunlit-amber min-h-screen px-3 py-6 sm:px-6 sm:py-10">
      <div className="glass-window mx-auto max-w-4xl rounded-[30px] p-4 sm:p-8">
        <header className="glass-divider flex flex-wrap items-center justify-between gap-3 border-b pb-5">
          <div>
            <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
              PAILS UNIFIED GOOGLE DRIVE STORAGE
            </p>
            <h1 className="mt-1 font-serif text-3xl tracking-tight sm:text-4xl">
              Terms of Service
            </h1>
            <p className="glass-muted mt-1 text-xs">Effective Date: December 12, 2026</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/privacy-policy"
              className="glass-btn rounded-full px-4 py-2 text-xs font-medium"
            >
              Privacy Policy
            </Link>
            <Link
              href="/"
              className="glass-btn-primary rounded-full px-4 py-2 text-xs font-semibold text-white"
            >
              Back to App
            </Link>
          </div>
        </header>

        <div className="mt-6 space-y-5 text-sm leading-relaxed">
          <section className="glass-card rounded-[22px] p-5 sm:p-6">
            <h2 className="font-serif text-xl">1. Acceptance of Terms</h2>
            <p className="glass-muted mt-2 text-xs leading-6 sm:text-sm">
              By accessing or using Pails Unified Google Drive Storage (
              <code>https://unified-drive-storage.vercel.app</code>), you agree to these Terms of
              Service and our{' '}
              <Link
                href="/privacy-policy"
                className="glass-accent-text font-medium underline underline-offset-2"
              >
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section className="glass-card rounded-[22px] p-5 sm:p-6">
            <h2 className="font-serif text-xl">2. Service Description</h2>
            <p className="glass-muted mt-2 text-xs leading-6 sm:text-sm">
              Pails allows you to link multiple Google Drive accounts into one unified storage
              bucket so you can browse, search, upload, preview, open externally, organize, and
              manage files across your connected Drives from a single interface.
            </p>
          </section>

          <section className="glass-card rounded-[22px] p-5 sm:p-6">
            <h2 className="font-serif text-xl">3. Your Accounts &amp; Content</h2>
            <ul className="glass-muted mt-2 list-disc space-y-2 pl-5 text-xs leading-6 sm:text-sm">
              <li>
                You retain 100% ownership and responsibility for all files, folders, and metadata
                stored inside your linked Google Drive accounts.
              </li>
              <li>
                Deleting or modifying a file or folder inside Pails while connected to a live Google
                Drive account performs that action on the corresponding Google Drive item.
              </li>
              <li>
                You agree not to use Pails to store, distribute, or share unlawful content or
                violate Google&apos;s Terms of Service.
              </li>
            </ul>
          </section>

          <section className="glass-card rounded-[22px] p-5 sm:p-6">
            <h2 className="font-serif text-xl">4. Availability &amp; Liability</h2>
            <p className="glass-muted mt-2 text-xs leading-6 sm:text-sm">
              Pails is provided &ldquo;as is&rdquo; without warranties of uninterrupted
              availability, since storage, quotas, and API availability depend on Google Drive
              services. Always maintain independent backups of critical files.
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
