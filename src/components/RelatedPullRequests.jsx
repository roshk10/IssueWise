import { GitPullRequest } from 'lucide-react'

export default function RelatedPullRequests({ pullRequests }) {
  return (
    <section className="border-t border-line py-6">
      <h3 className="flex items-center gap-2 text-lg font-semibold">
        <GitPullRequest size={18} aria-hidden="true" className="text-muted" />
        Related pull requests
      </h3>
      {pullRequests.length === 0 ? (
        <p className="mt-2 text-sm text-muted">No pull requests linked to this issue.</p>
      ) : (
        <ul className="divide-y divide-line text-sm">
          {pullRequests.map(({ number, title, status, evidence }) => (
            <li key={number} className="mt-3 wrap-anywhere pb-3 last:pb-0">
              <p className="font-medium">#{number} {title} <span className="ml-2 text-muted">{status}</span></p>
              <p className="mt-1 text-muted">{evidence}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
