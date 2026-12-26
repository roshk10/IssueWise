import { useState } from 'react'
import { ArrowRight, CirclePlay, Link2 } from 'lucide-react'

export default function IssueForm({ analysis, onSubmit, onEdit, onDemo }) {
  const [url, setUrl] = useState('')
  const { status, message, issue } = analysis
  const loading = status === 'loading'
  const retry = ['network', 'server', 'invalidResponse', 'error'].includes(status)
    || issue?.retryable

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit(url.trim())
  }

  return (
    <form onSubmit={handleSubmit} className="mx-auto mt-9 max-w-3xl">
      <div className="flex flex-col gap-2 rounded-2xl border border-slate-600 bg-surface p-2 shadow-xl shadow-black/20 focus-within:border-accent sm:flex-row">
        <label className="flex min-w-0 flex-1 items-center gap-3 px-3">
          <Link2 aria-hidden="true" className="size-5 shrink-0 text-muted" />
          <span className="sr-only">GitHub issue URL</span>
          <input
            name="issueUrl"
            inputMode="url"
            spellCheck={false}
            autoCapitalize="none"
            placeholder="https://github.com/owner/repository/issues/123"
            aria-invalid={status === 'invalid'}
            aria-describedby="feedback"
            value={url}
            onChange={event => {
              setUrl(event.target.value)
              onEdit()
            }}
            className="h-12 w-full min-w-0 flex-1 text-base placeholder:text-xs placeholder:text-muted sm:placeholder:text-sm md:placeholder:text-base"
          />
        </label>
        <button aria-busy={loading} disabled={loading} className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-6 font-semibold text-page hover:bg-emerald-300 disabled:cursor-wait disabled:opacity-70">
          {loading ? 'Loading…' : retry ? 'Retry' : 'Analyze Issue'} <ArrowRight size={19} aria-hidden="true" />
        </button>
      </div>
      <p id="feedback" role="status" className="mt-4 wrap-anywhere text-sm empty:hidden">
        {message && <span className="text-rose-300">{message}</span>}
        {loading && 'Retrieving issue details, comments and timeline from GitHub…'}
        {(status === 'success' || status === 'partial') && (
          <a href="#analysis" className="text-accent underline underline-offset-4">
            {issue.partial ? 'Some data is incomplete. View available results' : 'View live GitHub data'}
          </a>
        )}
      </p>
      <a href="#sample" onClick={onDemo} className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink">
        <CirclePlay size={17} aria-hidden="true" /> Try a sample issue
      </a>
    </form>
  )
}
