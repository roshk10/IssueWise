import { useMemo } from 'react'
import { analyzeComments } from '../utils/contributorIntent'
import IntentTimeline from './IntentTimeline'

function date(timestamp) {
  return timestamp ? new Date(timestamp).toLocaleString() : 'Unknown date'
}

export default function GitHubActivity({ issue }) {
  const analysis = useMemo(
    () => analyzeComments(issue.comments, issue.retrievedAt),
    [issue.comments, issue.retrievedAt],
  )

  return (
    <div className="pb-6">
      <IntentTimeline analysis={analysis} notice={issue.commentNotice} />
      {issue.comments.length > 0 && (
        <details>
          <summary className="cursor-pointer text-sm font-medium text-accent">
            Original GitHub comments ({issue.comments.length})
          </summary>
          <ol className="divide-y divide-line">
            {issue.comments.map(comment => (
              <li key={comment.id} className="py-4 text-sm">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="font-mono text-sm text-ink">@{comment.username}</span>
                  {comment.authorAssociation && comment.authorAssociation !== 'NONE' && comment.authorAssociation}
                  <time dateTime={comment.createdAt}>{date(comment.createdAt)}</time>
                  {comment.url && <a className="text-accent hover:underline" href={comment.url}>View comment</a>}
                </div>
                <p className="mt-2 whitespace-pre-wrap leading-relaxed">{comment.body || 'Comment text unavailable'}</p>
              </li>
            ))}
          </ol>
        </details>
      )}
    </div>
  )
}
