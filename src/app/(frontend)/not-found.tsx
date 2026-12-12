import Link from 'next/link'

/**
 * Custom not-found page for the frontend.
 * Renders when `notFound()` is called from any route in the (frontend) route group.
 */
export default function NotFound() {
  return (
    <main className="glass-stage theme-sunlit-amber flex min-h-screen items-center justify-center p-4 sm:p-8">
      <div className="glass-window w-full max-w-lg rounded-[30px] p-3 sm:p-4">
        <section className="glass-card rounded-[24px] px-6 py-10 text-center sm:px-10 sm:py-12">
          <span className="glass-surface-subtle inline-flex items-center gap-2 rounded-full px-3.5 py-1 text-[11px] font-semibold tracking-wide uppercase glass-accent-text">
            404 · Route Not Found
          </span>
          <h1 className="mt-4 font-serif text-3xl tracking-tight sm:text-4xl">
            This drive path isn&apos;t here
          </h1>
          <p className="mt-3 text-sm leading-relaxed glass-muted">
            The workspace page or folder link you requested doesn&apos;t exist or may have been
            moved to another drive.
          </p>
          <div className="mt-7 flex justify-center">
            <Link
              href="/"
              className="glass-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-semibold text-white"
            >
              <span aria-hidden="true">&larr;</span>
              <span>Return to Pails Workspace</span>
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
