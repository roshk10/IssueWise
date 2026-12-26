export default function TaskEvidence({ difficulty, technologies }) {
  return (
    <section className="border-t border-line text-sm leading-relaxed">
      <details className="border-b border-line py-3">
        <summary className="cursor-pointer font-medium text-accent">Why this difficulty?</summary>
        <p className="mt-2">{difficulty.primaryReason}</p>
        <ul className="space-y-2 text-muted">
          {difficulty.evidence.map(({ code, reason, source, excerpt }) => (
            <li key={code} className="mt-2">
              {reason !== difficulty.primaryReason && <p>{reason}</p>}
              <span className="capitalize">{source}</span> · “{excerpt}”
            </li>
          ))}
        </ul>
      </details>
      <details className="pt-3">
        <summary className="cursor-pointer font-medium text-accent">How were these technologies detected?</summary>
        {technologies.length === 0 && (
          <p className="mt-2 text-muted">The title, labels and description gave no reliable clues for the selectable technologies.</p>
        )}
        <ul className="mt-2 space-y-3">
          {technologies.map(({ id, name, type, source, explanation, excerpt }) => (
            <li key={id}>
              <p className="font-semibold">{name} <span className="ml-1 font-normal text-muted">· {type} · {source}</span></p>
              <p>{explanation}</p>
              <blockquote className="text-muted">“{excerpt}”</blockquote>
            </li>
          ))}
        </ul>
      </details>
    </section>
  )
}
