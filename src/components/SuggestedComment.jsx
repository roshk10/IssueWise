import { useState } from 'react'
import { Check, Copy } from 'lucide-react'

export default function SuggestedComment({ initialText }) {
  const [text, setText] = useState(initialText)
  const [status, setStatus] = useState('idle')

  async function copyComment() {
    setStatus('copying')
    try {
      await navigator.clipboard.writeText(text)
      setStatus('copied')
    } catch {
      setStatus('failed')
    }
  }

  const Icon = status === 'copied' ? Check : Copy
  return (
    <section className="border-t border-line py-5">
      <h3 className="text-base font-semibold">
        <label htmlFor="comment">Suggested contributor comment</label>
      </h3>
      <textarea
        id="comment"
        rows={4}
        value={text}
        readOnly={status === 'copying'}
        onChange={event => {
          setText(event.target.value)
          setStatus('idle')
        }}
        className="mt-3 block min-h-28 w-full min-w-0 max-w-full wrap-anywhere resize-y rounded-lg border border-line bg-page p-3 leading-relaxed sm:text-sm"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted">
          {status === 'copied' && 'Comment copied to clipboard.'}
          {status === 'failed' && 'Couldn’t copy. Select the text and copy it manually.'}
          {status === 'copying' && 'Copying…'}
          {status === 'idle' && 'Edit before copying. You decide when to post on GitHub.'}
        </p>
        <button type="button" onClick={copyComment} disabled={!text.trim() || status === 'copying'}
          className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 sm:w-auto rounded-lg bg-accent px-4 py-2.5 text-sm font-semibold text-page hover:bg-emerald-300 disabled:cursor-default disabled:opacity-60">
          <Icon size={16} aria-hidden="true" /> Copy comment
        </button>
      </div>
    </section>
  )
}
