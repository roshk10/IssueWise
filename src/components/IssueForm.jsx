import { useState } from 'react'
import { ArrowRight, CirclePlay, Link2 } from 'lucide-react'
import { parseIssueUrl } from '../utils/parseIssueUrl'

export default function IssueForm() {
  const [feedback, setFeedback] = useState(null)

  function handleSubmit(event) {
    event.preventDefault()
    const url = event.currentTarget.elements.issueUrl.value.trim()
    if (!url) {
      setFeedback({ error: true, message: 'Paste a GitHub issue URL to continue.' })
    } else if (!parseIssueUrl(url)) {
      setFeedback({ error: true, message: 'Use an HTTPS issue link like https://github.com/owner/repo/issues/123.' })
    } else {
      setFeedback({ message: 'Valid issue URL. Live analysis is not connected yet.' })
    }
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
            aria-invalid={Boolean(feedback?.error)}
            aria-describedby="feedback"
            onChange={() => setFeedback(null)}
            className="h-12 min-w-0 flex-1 text-base placeholder:text-xs placeholder:text-muted focus-visible:outline-none sm:placeholder:text-sm md:placeholder:text-base"
          />
        </label>
        <button className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-6 font-semibold text-page hover:bg-emerald-300">
          Analyze Issue <ArrowRight size={19} aria-hidden="true" />
        </button>
      </div>
      <p id="feedback" role="status" className={`wrap-anywhere text-sm empty:hidden mt-4 ${feedback?.error ? 'text-rose-300' : 'text-accent'}`}>
        {feedback?.message}
      </p>
      <a href="#sample" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink">
        <CirclePlay size={17} aria-hidden="true" /> Try a sample issue
      </a>
    </form>
  )
}
