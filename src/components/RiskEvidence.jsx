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
    <details id="risk-evidence" className="scroll-mt-5 border-t border-line py-3 leading-relaxed">
      <summary className="cursor-pointer font-medium text-accent">Why this assessment?</summary>
      <EvidenceList items={evidence} />
    </details>
  )
}
