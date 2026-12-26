import { memo } from 'react'

// A deliberately small Markdown subset. All issue content stays in React text nodes.
function inline(text) {
  return text.split(/(`[^`\n]+`|\*\*[^*\n]+\*\*|_No response_)/gi).map((part, i) => {
    if (i % 2 === 0) return part
    if (part.startsWith('`')) return <code key={i} className="rounded bg-page px-1 py-0.5 text-[0.92em] text-emerald-200">{part.slice(1, -1)}</code>
    if (part.startsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>
    return <em key={i} className="text-muted">{part.slice(1, -1)}</em>
  })
}

function blocks(description) {
  const result = []
  let fence
  for (const line of description.split(/\r\n?|\n/)) {
    const trimmed = line.trim()
    const marker = trimmed.match(/^(`{3,}|~{3,})/)?.[0]
    if (fence) {
      if (marker?.startsWith(fence) && trimmed === marker) fence = null
      else result.at(-1).lines.push(line)
      continue
    }
    if (marker) {
      fence = marker
      result.push({ type: 'code', lines: [] })
      continue
    }
    if (!trimmed) {
      if (result.at(-1)?.type !== 'break') result.push({ type: 'break' })
      continue
    }
    const heading = trimmed.match(/^#{1,6}\s+(.+)/)
    const item = trimmed.match(/^([-*+]|\d+[.)])\s+(.+)/)
    const type = heading ? 'heading' : item ? (/^\d/.test(item[1]) ? 'ol' : 'ul') : 'p'
    if (type === 'heading' || result.at(-1)?.type !== type) result.push({ type, lines: [] })
    result.at(-1).lines.push(heading?.[1] ?? item?.[2] ?? trimmed)
  }
  return result
}

export default memo(function IssueDescription({ description }) {
  return (
    <details id="issue-description" className="scroll-mt-5 border-t border-line py-3 text-sm">
      <summary className="cursor-pointer font-medium text-accent">Issue description</summary>
      <div className="mt-3 min-w-0 space-y-3 wrap-anywhere leading-relaxed">
        {blocks(description || 'No description provided.').map(({ type, lines }, i) => {
          if (type === 'break') return null
          if (type === 'heading') return <h4 key={i} className="pt-1 text-base font-semibold">{inline(lines[0])}</h4>
          if (type === 'code') return (
            <pre key={i} className="max-w-full rounded-lg bg-page p-3 font-mono text-xs whitespace-pre-wrap wrap-anywhere"><code>{lines.join('\n')}</code></pre>
          )
          if (type === 'p') return <p key={i} className="whitespace-pre-line">{inline(lines.join('\n'))}</p>
          const List = type
          return (
            <List key={i} className={'space-y-1 pl-5 ' + (type === 'ol' ? 'list-decimal' : 'list-disc')}>
              {lines.map((line, index) => <li key={index}>{inline(line)}</li>)}
            </List>
          )
        })}
      </div>
    </details>
  )
})
