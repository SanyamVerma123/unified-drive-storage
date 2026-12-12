import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Privacy Policy — Pails Unified Drive Storage',
  description:
    'Privacy Policy and Google API Services User Data disclosure for Pails Unified Google Drive Storage.',
}

export default function PrivacyPolicyPage() {
  return (
    <main className="glass-stage theme-sunlit-amber min-h-screen px-3 py-6 sm:px-6 sm:py-10">
      <div className="glass-window mx-auto max-w-4xl rounded-[30px] p-4 sm:p-8">
        <header className="glass-divider flex flex-wrap items-center justify-between gap-3 border-b pb-5">
          <div>
            <p className="glass-accent-text text-[10px] font-semibold uppercase tracking-[0.2em]">
              PAILS UNIFIED GOOGLE DRIVE STORAGE
            </p>
            <h1 className="mt-1 font-serif text-3xl tracking-tight sm:text-4xl">Privacy Policy</h1>
            <p className="glass-muted mt-1 text-xs">Effective Date: December 12, 2026</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/terms-of-service"
              className="glass-btn rounded-full px-4 py-2 text-xs font-medium"
            >
              Terms of Service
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
            <h2 className="font-serif text-xl">1. Information We Access</h2>
            <p className="glass-muted mt-2 text-xs leading-6 sm:text-sm">
              When you choose to connect one or more Google accounts to Pails
              (unified-drive-storage.vercel.app), we use Google OAuth 2.0 to request your basic
              profile information (name and email address) and Google Drive file permissions (
              <code>https://www.googleapis.com/auth/drive.file</code>) solely to display your
              combined storage pool, list folders and files created or opened with Pails, stream
              previews, upload new files, and manage items you explicitly create, rename, move, or
              delete.
            </p>
          </section>

          <section className="glass-card rounded-[22px] p-5 sm:p-6">
            <h2 className="font-serif text-xl">2. How Credentials &amp; Files Are Handled</h2>
            <ul className="glass-muted mt-2 list-disc space-y-2 pl-5 text-xs leading-6 sm:text-sm">
              <li>
                <strong>Encrypted Session Cookies:</strong> Your Google OAuth access and refresh
                tokens are encrypted using AES-256-GCM and stored strictly in HTTP-only, secure
                session cookies in your own browser. Tokens are never exposed to client-side
                JavaScript or sold to third parties.
              </li>
              <li>
                <strong>Direct-to-Google Transfers:</strong> Files you upload are streamed directly
                to your connected Google Drive account via Google Drive Resumable Upload sessions.
                Files remain stored in your own Google Drive accounts—Pails does not permanently
                retain copies of your Drive files on external servers.
              </li>
              <li>
                <strong>Zero Third-Party Sharing or Ads:</strong> We do not sell, rent, or transfer
                your Google user data to advertisers, data brokers, or unrelated third parties, nor
                do we use Google Drive content to train AI models.
              </li>
            </ul>
          </section>

          <section className="glass-card rounded-[22px] p-5 sm:p-6">
            <h2 className="font-serif text-xl">
              3. Google API Services User Data Policy (Limited Use)
            </h2>
            <p className="glass-muted mt-2 text-xs leading-6 sm:text-sm">
              Pails&apos; use and transfer of information received from Google APIs strictly adheres
              to the{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noreferrer"
                className="glass-accent-text font-medium underline underline-offset-2"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </p>
          </section>

          <section className="glass-card rounded-[22px] p-5 sm:p-6">
            <h2 className="font-serif text-xl">4. Revoking Access &amp; Data Deletion</h2>
            <p className="glass-muted mt-2 text-xs leading-6 sm:text-sm">
              You can pause or disconnect any connected Google Drive account at any time inside{' '}
              <strong>Workspace Settings</strong>, which immediately revokes the OAuth token and
              clears the encrypted session cookie. You can also revoke access directly from your{' '}
              <a
                href="https://myaccount.google.com/permissions"
                target="_blank"
                rel="noreferrer"
                className="glass-accent-text font-medium underline underline-offset-2"
              >
                Google Account Security Permissions
              </a>
              .
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
