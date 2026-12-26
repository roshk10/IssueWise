import { useState } from 'react'
import { ArrowRight, History, RotateCcw } from 'lucide-react'
import { simulateUpdate } from '../data/sampleVisits'

function Change({ change }) {
  return (
    <li className="space-y-1 border-l-2 border-line pl-3">
      {change.url ? (
        <a href={change.url} className="text-accent hover:underline">{change.title}</a>
      ) : <p className="font-medium">{change.title}</p>}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="text-muted"><span className="sr-only">Previous </span>{change.before}</span>
        <ArrowRight aria-hidden="true" size={15} className="text-muted" />
        <span><span className="sr-only">Current </span>{change.after}</span>
      </div>
      {change.reason && <p className="text-muted">{change.reason}</p>}
    </li>
  )
}

function Visit({ visit }) {
  const { previousAt, changes, limited, saved, unavailable } = visit
  const important = changes.filter(change => change.priority <= 1)
  const visible = changes.slice(0, Math.max(3, important.length))
  const more = changes.slice(visible.length)
  return (
    <div className="mt-2 space-y-2 text-sm leading-relaxed">
      {previousAt && (
        <p className="text-xs text-muted">
          Previous complete analysis · <time dateTime={previousAt}>{new Date(previousAt).toLocaleString()}</time>
        </p>
      )}
      {limited ? (
        <p className="text-amber-300">Incomplete data. Comparison skipped and history left unchanged.</p>
      ) : !previousAt && saved ? (
        <p className="text-muted">First analysis saved. Check again later to see what changes.</p>
      ) : previousAt && changes.length === 0 && !unavailable ? (
        <p className="text-muted">No significant changes since your last analysis.</p>
      ) : null}
      {unavailable && <p className="text-muted">Couldn’t save this analysis in this browser.</p>}
      {changes.length > 0 && (
        <>
          <p className="font-medium">{changes.length} meaningful {changes.length === 1 ? 'change' : 'changes'}</p>
          <ul className="space-y-3">{visible.map((change, index) => <Change key={index} change={change} />)}</ul>
          {more.length > 0 && (
            <details>
              <summary className="cursor-pointer text-accent">More changes ({more.length})</summary>
              <ul className="mt-3 space-y-3">{more.map((change, index) => <Change key={index} change={change} />)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  )
}

export default function IssueChanges({ sample, visit }) {
  const [simulation, setSimulation] = useState(null)
  const result = sample ? simulation : visit
  if (!sample && !visit) return null
  return (
    <section className="mb-6 border-t border-line pt-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-semibold">
          <History size={17} aria-hidden="true" className="text-muted" /> Since your last visit
        </h3>
        {sample && (
          <button type="button" aria-expanded={Boolean(simulation)}
            onClick={() => setSimulation(simulation ? null : simulateUpdate())}
            className="flex cursor-pointer items-center gap-2 rounded-lg border border-line px-3 py-2 text-accent hover:border-accent">
            {simulation && <RotateCcw size={14} aria-hidden="true" />}
            {simulation ? 'Reset simulation' : 'Show what changed'}
          </button>
        )}
      </div>
      {sample && <p className="mt-1 text-xs text-muted">Fictional simulation · Saved analysis history is unaffected</p>}
      {result && <Visit visit={result} />}
    </section>
  )
}
