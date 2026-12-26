import { GitPullRequest, Hand, Hammer, MessageCircleQuestion, Undo2, UserPlus } from 'lucide-react'
import { trackIntents } from '../utils/contributorIntent'

const sampleIntents = {
  requested: { label: 'Requested assignment', icon: UserPlus, color: 'text-amber-300' },
  interested: { label: 'Expressed interest', icon: Hand, color: 'text-accent' },
  withdrawn: { label: 'Withdrew', icon: Undo2, color: 'text-muted' },
  inquiry: { label: 'Asked about availability', icon: MessageCircleQuestion, color: 'text-sky-300' },
}

const intents = {
  ...sampleIntents,
  INTERESTED: { ...sampleIntents.interested, summary: 'Interested' },
  ASSIGNMENT_REQUESTED: { ...sampleIntents.requested, summary: 'Assignment requests' },
  IN_PROGRESS: { label: 'Work in progress', icon: Hammer, color: 'text-accent' },
  PR_SUBMITTED: { label: 'Reported PR submission', summary: 'Reported PRs', icon: GitPullRequest, color: 'text-violet-300' },
  WITHDRAWN: { ...sampleIntents.withdrawn, summary: 'Withdrawn' },
  AVAILABILITY_INQUIRY: { ...sampleIntents.inquiry, summary: 'Availability inquiries' },
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'UTC', timeZoneName: 'short',
})

function ActivityGroup({ count, children }) {
  if (count <= 6) return children
  return (
    <details className="mt-3 text-sm">
      <summary className="cursor-pointer font-medium text-accent">Contributor states and timeline ({count} signals)</summary>
      {children}
    </details>
  )
}

export default function IntentTimeline({ activity, analysis, notice }) {
  const { events, latest, counts } = analysis ?? trackIntents(activity)

  return (
    <section className="border-t border-line py-5">
      <h3 className="text-base font-semibold">Contributor intent timeline</h3>
      {analysis ? (
        <>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            Rule-based estimates from comments. Each contributor counts once, by their latest meaningful state.
            Reported PRs are unverified. Stale activity can still indicate ongoing work.
          </p>
          {notice && <p className="mt-3 text-sm text-amber-300">Comments incomplete. Results cover only the retrieved comments. {notice}</p>}
          <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-line py-3 sm:grid-cols-3 lg:grid-cols-6">
            {Object.entries(counts).map(([intent, count]) => (
              <div key={intent} className="flex flex-col-reverse justify-end gap-1">
                <dt className="text-xs text-muted">{intents[intent].summary ?? intents[intent].label}</dt>
                <dd className="text-lg font-semibold tabular-nums">{count}</dd>
              </div>
            ))}
          </dl>
        </>
      ) : (
        <p className="mt-1 text-sm text-muted">Intent is inferred from comments. Only a maintainer can confirm availability.</p>
      )}
      {events.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No clear contribution intent detected in the retrieved comments. Check the discussion for context.</p>
      ) : (
        <ActivityGroup count={events.length}>
          <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_14rem]">
            <aside className="min-w-0 md:col-start-2 md:row-start-1 md:border-l md:border-line md:pl-6">
              <h4 className="text-sm font-semibold">Latest intent by contributor</h4>
              <dl className="mt-2 grid gap-3 text-sm sm:grid-cols-2 md:grid-cols-1">
                {[...latest.values()].map(({ username, intent, freshness }) => (
                  <div key={username}>
                    <dt className="wrap-anywhere font-mono">@{username}</dt>
                    <dd className={intents[intent].color}>{intents[intent].label}</dd>
                    {freshness && <dd className="mt-1 inline-block rounded-md border border-line px-2 py-0.5 text-xs text-muted">{freshness}</dd>}
                  </div>
                ))}
              </dl>
            </aside>
            <ol aria-label="Comments, oldest first" className="min-w-0 text-sm md:col-start-1 md:row-start-1">
              {events.map(event => {
                const { username, intent, timestamp, excerpt } = event
                const { label, icon: Icon, color } = intents[intent]
                const isLatest = latest.get(username.toLowerCase()) === event

                return (
                  <li key={event.id} className="relative ml-3 border-l border-line pb-5 pl-5 last:border-transparent last:pb-0">
                    <span className={`absolute -left-3 top-0 bg-surface py-0.5 px-1 ${color}`}>
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="wrap-anywhere font-mono font-medium">@{username}</span>
                      <time className="text-xs text-muted" dateTime={timestamp}>{dateFormat.format(new Date(timestamp))}</time>
                    </div>
                    <p className="mt-1">
                      <span className={isLatest ? color : 'text-muted'}>{label}</span>
                      <span className="ml-2 text-xs text-muted">{isLatest ? 'Latest' : intent === 'AVAILABILITY_INQUIRY' ? 'Inquiry only' : 'Earlier'}</span>
                    </p>
                    <blockquote className="mt-1.5 wrap-anywhere leading-relaxed text-muted">“{excerpt}”</blockquote>
                    {event.explanation && <p className="mt-1 text-xs leading-relaxed text-muted">{event.explanation}</p>}
                    {event.url && <a href={event.url} className="mt-1 inline-block text-xs text-accent hover:underline">View GitHub comment</a>}
                  </li>
                )
              })}
            </ol>
          </div>
        </ActivityGroup>
      )}
    </section>
  )
}
