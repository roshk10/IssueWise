const sources = {
  issue: 'GitHub issue',
  pullRequest: 'PR reference',
  comment: 'Inferred from comment',
  data: 'Data gap',
  assessment: 'Assessment',
}

function EvidenceList({ items }) {
  return (
    <ul className="mt-2 space-y-2">
      {items.map(({ code, source, text, url }, index) => (
        <li key={code + index} className="text-muted">
          <span className="mr-2 text-xs font-semibold text-ink">{sources[source]}</span>
          {url ? <a href={url} className="underline decoration-muted/50 underline-offset-4 hover:text-accent">{text}</a> : text}
        </li>
      ))}
    </ul>
  )
}

export default function RiskEvidence({ assessment }) {
  const { evidence } = assessment
  return (
    <section className="mt-3 text-sm leading-relaxed">
      <h4 className="font-medium">Why this assessment?</h4>
      <EvidenceList items={evidence.slice(0, 3)} />
      {evidence.length > 3 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-accent">More evidence ({evidence.length - 3})</summary>
          <EvidenceList items={evidence.slice(3)} />
        </details>
      )}
    </section>
  )
}
