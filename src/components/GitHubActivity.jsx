function date(timestamp) {
  return timestamp ? new Date(timestamp).toLocaleString() : 'Unknown date'
}

export default function GitHubActivity({ issue }) {
  return (
    <section className="border-t border-line py-6">
      <h3 className="text-lg font-semibold">Contributor activity</h3>
      <p className="mt-1 text-sm text-muted">Unclassified comments · Contributor intent analysis pending</p>
      {issue.commentNotice && <p className="mt-3 text-sm text-amber-300">Comments incomplete. {issue.commentNotice}</p>}
      {issue.comments.length === 0 && !issue.commentNotice && <p className="mt-3 text-sm">No comments on this issue.</p>}
      {issue.comments.length > 0 && (
        <details className="mt-4" open={issue.comments.length <= 5}>
          <summary className="cursor-pointer text-sm font-medium text-accent">
            {issue.comments.length} comments retrieved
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
    </section>
  )
}
