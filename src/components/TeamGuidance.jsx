import { ChevronDown, MessagesSquare } from 'lucide-react'

const colors = {
  CONTRIBUTIONS_PAUSED: 'text-rose-300',
  CONTRIBUTIONS_WELCOME: 'text-accent',
  HELP_WANTED: 'text-accent',
  TESTS_REQUIRED: 'text-sky-300',
  DOCUMENTATION_REQUIRED: 'text-sky-300',
}

function nextStep(item) {
  if (item.withdrawn) return 'The author withdrew. See the contributor timeline.'
  switch (item.status) {
    case 'SUPERSEDED': return 'See the newer guidance below.'
    case 'CONFLICTING': return 'Ask the team which instruction applies.'
    case 'HISTORICAL': return 'Verify whether this earlier guidance still applies.'
    default: return item.action
  }
}

export default function TeamGuidance({ guidance, sample }) {
  const { history, incomplete } = guidance
  if (!history.length) {
    return (
      <section className="border-t border-line py-4 text-sm">
        <h3 className="text-base font-semibold">Repository Team Guidance</h3>
        <p className="mt-1 text-muted">{incomplete
          ? 'Comments incomplete. Check the original discussion for additional team instructions.'
          : 'No explicit repository team guidance detected in the retrieved comments. Check the repository’s contributing guide for general instructions.'}</p>
      </section>
    )
  }

  return (
    <details className="group border-t border-line py-3 text-sm">
      <summary className="flex cursor-pointer list-none items-center gap-2 py-1 text-base font-semibold">
        <MessagesSquare size={17} aria-hidden="true" className="text-muted" />
        Repository Team Guidance
        <ChevronDown size={16} aria-hidden="true" className="ml-auto group-open:rotate-180" />
      </summary>
      <p className="mt-2 text-muted">
        {sample && 'Fictional sample. '}These estimates use GitHub associations and comment text.
        Association alone doesn’t establish maintainer authority or current policy.
      </p>
      {incomplete && <p className="mt-2 text-amber-300">Only retrieved comments were analyzed. Later instructions may be missing.</p>}
      <ol className="divide-y divide-line">
        {history.map((item, index) => {
          const color = item.status === 'ACTIVE' && !item.removed
            ? colors[item.category] ?? 'text-amber-300' : 'text-muted'
          return (
            <li key={index} className="space-y-1.5 py-3 leading-relaxed">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h4 className={`font-semibold ${color}`}>{item.title}</h4>
                <span className="text-xs">{item.status[0] + item.status.slice(1).toLowerCase()}</span>
              </div>
              <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                <span>@{item.username} · {item.authorAssociation}</span>
                <time dateTime={item.timestamp}>{new Date(item.timestamp).toLocaleString()}</time>
                {item.ageDays !== null && <span>{item.ageDays} {item.ageDays === 1 ? 'day' : 'days'} old at retrieval</span>}
                {item.url && <a className="text-accent hover:underline" href={item.url}>View GitHub comment</a>}
              </div>
              <blockquote className="border-l-2 border-line pl-3 text-muted">“{item.excerpt}”</blockquote>
              <p>{nextStep(item)}</p>
            </li>
          )
        })}
      </ol>
    </details>
  )
}
