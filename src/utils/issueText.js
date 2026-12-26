// Keep the same task text for both engines, without repository or comment metadata.
const noiseHeading = /^(?:your |system |development )?(?:environment|versions?|dependencies|stack trace|stacktrace|traceback|error logs?|console output|logs?|system info(?:rmation)?|debug output|browser|os)\b/i
const traceLine = /^(?:at\s+.+:\d+|file ".+", line \d+|traceback|\[?(?:error|warn|debug|info)\b|\d{4}-\d\d-\d\d[T ])/i
const versionLine = /^(?:[-*]\s*)?[\w.+-]+(?: version)?\s*[:=]?\s*v?\d+(?:\.[\w-]+)*(?:$|,|\s+\()/i

export function issueText(issue, { includeImports = false } = {}) {
  const entries = []
  function add(source, value) {
    if (typeof value !== 'string') return
    const text = value.replace(/(?:https?:\/\/|www\.)\S+/gi, ' ').replace(/\s+/g, ' ').trim()
    if (text) entries.push({ source, text })
  }

  add('title', issue?.title)
  if (Array.isArray(issue?.labels)) {
    for (const label of issue.labels) add('label', typeof label === 'string' ? label : label?.name)
  }
  if (typeof issue?.description !== 'string') return entries

  let fence
  let skipping = false
  let inspectCode = false
  let example = false
  for (const raw of issue.description.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/)) {
    const line = raw.trim()
    const marker = line.match(/^(`{3,}|~{3,})/)?.[0]
    if (fence) {
      if (marker?.startsWith(fence) && line === marker) fence = null
      else if (inspectCode && /^(?:import|from|const|let|var) /.test(line)) {
        entries.push({ source: 'description', text: line, code: true })
      }
      continue
    }
    if (marker) {
      fence = marker
      const language = line.slice(marker.length).trim()
      inspectCode = includeImports && !skipping && !example && /^(?:[jt]sx?|javascript|typescript|py|python)?$/i.test(language)
      continue
    }
    if (!line || line.startsWith('>') || /^(?:hello|hi|hey) .{1,35} team\b/i.test(line)) continue
    const heading = line.replace(/^[#*\s]+/, '')
    example = /\b(?:examples?|sample dependencies|unrelated|logs?|stack trace|traceback|environment|dependencies)\b/i.test(heading)
    if (/^(?:#{1,6} |\*\*|[\w ]{1,32}:$)/.test(line) || /^(?:environment|stack trace|logs?|traceback)$/i.test(line)) {
      skipping = noiseHeading.test(heading) || /^(?:unrelated |sample |example )?dependencies\b/i.test(heading)
    }
    if (noiseHeading.test(heading) || traceLine.test(line) || versionLine.test(heading)) continue
    if (/^(?:tested (?:on|with)|running on|my setup|installed versions|system details)\b/i.test(heading)) continue
    if (!skipping) add('description', line)
  }
  return entries
}

export function excerpt(text, index) {
  const start = Math.max(0, index - 55)
  const end = Math.min(text.length, index + 105)
  return (start ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '')
}
