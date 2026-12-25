import { Hand, MessageCircleQuestion, Undo2, UserPlus } from 'lucide-react'

const intents = {
  requested: { label: 'Requested assignment', icon: UserPlus, color: 'text-amber-300' },
  interested: { label: 'Expressed interest', icon: Hand, color: 'text-accent' },
  withdrawn: { label: 'Withdrew', icon: Undo2, color: 'text-muted' },
  inquiry: { label: 'Asked about availability', icon: MessageCircleQuestion, color: 'text-sky-300' },
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  timeZone: 'UTC', timeZoneName: 'short',
})

export default function IntentTimeline({ activity }) {
  const events = [...activity].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp))
  const latest = new Map(events.map(event => [event.username.toLowerCase(), event]))

  return (
    <section className="border-t border-line py-7">
      <h3 className="text-lg font-semibold">Contributor intent timeline</h3>
      <p className="mt-1 text-sm text-muted">Intent is inferred from comments. Only a maintainer can confirm availability.</p>
      {events.length === 0 ? (
        <p className="mt-4 text-sm text-muted">No contributor activity to show.</p>
      ) : (
        <div className="mt-6 grid gap-7 md:grid-cols-[minmax(0,1fr)_14rem]">
          <aside className="md:col-start-2 md:row-start-1 md:border-l md:border-line md:pl-6">
            <h4 className="text-sm font-semibold">Latest intent by contributor</h4>
            <dl className="mt-3 space-y-4 text-sm">
              {[...latest.values()].map(({ username, intent }) => (
                <div key={username}>
                  <dt className="wrap-anywhere font-mono">@{username}</dt>
                  <dd className={intents[intent].color}>{intents[intent].label}</dd>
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
                <li key={event.id} className="relative ml-3 border-l border-line pb-6 pl-6 last:border-transparent last:pb-0">
                  <span className={`absolute -left-3 top-0 bg-surface py-0.5 px-1 ${color}`}>
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="wrap-anywhere font-mono font-medium">@{username}</span>
                    <time className="text-xs text-muted" dateTime={timestamp}>{dateFormat.format(new Date(timestamp))}</time>
                  </div>
                  <p className="mt-1">
                    <span className={isLatest ? color : 'text-muted'}>{label}</span>
                    <span className="ml-2 text-xs text-muted">{isLatest ? 'Latest' : 'Earlier'}</span>
                  </p>
                  <blockquote className="mt-1.5 wrap-anywhere leading-relaxed text-muted">“{excerpt}”</blockquote>
                </li>
              )
            })}
          </ol>
        </div>
      )}
    </section>
  )
}
