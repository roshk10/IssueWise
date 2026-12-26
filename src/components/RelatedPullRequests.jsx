import { GitPullRequest } from 'lucide-react'

export default function RelatedPullRequests({ pullRequests, notice }) {
  return (
    <section className="border-t border-line py-5">
      <h3 className="flex items-center gap-2 text-base font-semibold">
        <GitPullRequest size={18} aria-hidden="true" className="text-muted" />
        Related pull requests
      </h3>
      {notice && <p className="mt-2 text-sm text-amber-300">Timeline incomplete. {notice}</p>}
      {!notice && pullRequests.length === 0 && (
        <p className="mt-2 text-sm text-muted">No pull request references found in the timeline. Work may still be underway without a linked PR.</p>
      )}
      {pullRequests.length > 0 && (
        <ul className="divide-y divide-line text-sm">
          {pullRequests.map(({ id, repository, number, title, status, evidence, url }) => (
            <li key={id ?? number} className="mt-3 wrap-anywhere pb-3 last:pb-0">
              <p className="font-medium">{repository}{number && '#' + number} {title} <span className="ml-2 inline-block rounded border border-line px-1.5 py-0.5 text-xs text-muted">{status}</span></p>
              {url && <a aria-label={'View pull request ' + repository + '#' + number} href={url} className="text-accent hover:underline">View pull request</a>}
              <p className="mt-1 text-muted">{evidence}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
