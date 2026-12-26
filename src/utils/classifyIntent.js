// Rules are ordered by specificity. A withdrawal takes precedence within a comment.
const rules = [
  {
    intent: 'WITHDRAWN',
    explanation: 'The author asked to be unassigned or said they stopped working.',
    patterns: [
      /\b(?:unassign me|remove me (?:as|from) (?:the )?assignees?)\b/,
      /\bi (?:can no longer|cannot|can not|will not be able to|am unable to) (?:continue(?: working on this| with this|$)|finish this|work on this|take this on)\b/,
      /\bi (?:am )?(?:no longer|not) working on (?:this|it)\b/,
      /\bi (?:have )?(?:stopped working on this|withdraw from this|am stepping back from this|am no longer interested in (?:this|working on this))\b/,
    ],
  },
  {
    intent: 'ASSIGNMENT_REQUESTED',
    explanation: 'The author asked for the issue to be assigned to them.',
    patterns: [
      /^(?:please )?(?:(?:can|could|would|will) you )?(?:please |kindly )?assign (?:me|(?:this(?: issue)?|it|the issue) to me)\b/,
      /^(?:can|could|may) i be assigned\b/,
    ],
  },
  {
    intent: 'PR_SUBMITTED',
    explanation: 'The author reports opening a pull request. This claim is unverified.',
    patterns: [/\bi (?:have )?(?:just |already )?(?:opened|created|submitted|raised|sent|filed) (?:a |the |my )?(?:pr|pull request)\b/],
  },
  {
    intent: 'IN_PROGRESS',
    explanation: 'The author describes work already underway.',
    patterns: [
      /\bi am (?:currently |already |still )?(?:working on|implementing|fixing) (?:this|it|the (?:issue|fix))\b/,
      /\bi (?:(?:have )?(?:started|began) (?:working on|implementing|fixing)|have been working on) (?:this|it|the (?:issue|fix))\b/,
    ],
  },
  {
    intent: 'INTERESTED',
    explanation: 'The author volunteered or expressed interest in contributing.',
    patterns: [
      /\bi will (?:submit|open|create|raise|send|do) (?:a|the|my) (?:pr|pull request)\b/,
      /\bi will take care of (?:this|it|the issue)\b/,
      // Allow an omitted subject after an acknowledgment, even mid-sentence.
      /\b(?:thanks|thank you) will (?:do|submit|open) (?:a|the) (?:pr|pull request)\b/,
      /\bi (?:would (?:like|love) to|want to|will|can|am happy to) (?:work on|contribute to|take on|fix|implement|tackle) (?:this|it|the issue)\b/,
      /\bi am interested in (?:working on |contributing to )?(?:this|it|the issue)\b/,
      /^(?:can|could|may) i (?:work on|take|contribute to) this\b/,
    ],
  },
  {
    intent: 'AVAILABILITY_INQUIRY',
    explanation: 'The author asked about availability or existing work.',
    patterns: [
      /\bis (?:this(?: issue)?|it|the issue) (?:still |already )?(?:available|open|taken|assigned|being worked on)(?:$| for (?:me|contribution|work)| to (?:work|take|contribute))/,
      /\bis (?:anyone|someone|anybody) (?:already |still )?working on (?:this|it)\b/,
      /\bhas (?:anyone|someone) (?:started|taken) this\b/,
    ],
  },
]

export function prose(body) {
  const lines = []
  let fence
  for (const line of body.split(/\r\n?|\n/)) {
    const trimmed = line.trimStart()
    if (trimmed.startsWith('>')) continue
    const marker = trimmed.match(/^(`{3,}|~{3,})/)?.[0]
    if (fence) {
      if (marker?.startsWith(fence) && trimmed.trimEnd() === marker) fence = null
    } else if (marker) {
      fence = marker
    } else {
      lines.push(line)
    }
  }
  return lines.join('\n')
    .replace(/<!--[\s\S]*?(?:-->|$)/g, ' ')
    .replace(/`[^`\n]*`|"[^"\n]*"|“[^”\n]*”/g, ' ')
}

export function normalize(text) {
  return text.toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\bi'm\b/g, 'i am')
    .replace(/\bi've\b/g, 'i have')
    .replace(/\bi'd\b/g, 'i would')
    .replace(/\bi'll\b/g, 'i will')
    .replace(/\bcan't\b/g, 'cannot')
    .replace(/\bwon't\b/g, 'will not')
    .replace(/n't\b/g, ' not')
    .replace(/[^a-z0-9']+/g, ' ')
    .trim()
}

export function classifyIntent(body) {
  const text = typeof body === 'string' ? prose(body).trim() : ''
  if (!text) return { intent: 'UNKNOWN', explanation: 'No usable comment text.', excerpt: '' }

  let best
  for (const sentence of text.split(/(?<=[.!?;])|\n\s*\n/)) {
    const excerpt = sentence.trim()
    const phrase = normalize(excerpt.replace(/^(?:(?:hi|hello|hey)\b[, ]*)?(?:@[\w-]+[, ]*)?/i, ''))
    if (!phrase || /\b(?:unrelated|(?:another|different|other|my own) (?:project|repo|repository|issue)|if i|suppose i|example|this (?:project|computer|machine|library|topic))\b/.test(phrase)) continue
    for (const rule of rules) {
      if (rule === best?.rule) break
      const match = rule.patterns.map(pattern => pattern.exec(phrase)).find(Boolean)
      if (!match) continue
      if (/(?:pr|pull request)$/.test(match[0]) && phrase.startsWith(' review', match.index + match[0].length)) continue
      if (rule.intent === 'INTERESTED' && /\bwill\b/.test(match[0])) {
        if (excerpt.endsWith('?') || /\b(?:if|unless|maybe|perhaps|might|would|whether)\b/.test(phrase)) continue
      }
      if (rule.intent === 'WITHDRAWN') {
        if (/\b(?:if|unless|whether)\b/.test(phrase)) continue
        if (excerpt.endsWith('?') && !/^(?:can|could|would|will) you (?:please )?(?:unassign|remove) me\b/.test(phrase)) continue
        if (/\b(?:not|never) (?:please )?(?:unassign|remove) me/.test(phrase)) continue
      } else if (/\b(?:not|never|cannot|no longer|instead|elsewhere|someone else)\b/.test(phrase)) {
        continue
      }
      if (excerpt.endsWith('?') && ['IN_PROGRESS', 'PR_SUBMITTED'].includes(rule.intent)) continue
      // Positions in the normalized text can shift after whitespace and contractions.
      const start = Math.max(0, match.index - 50)
      const original = excerpt.slice(start, start + 220)
      best = { rule, excerpt: normalize(original).includes(match[0]) ? original : phrase.slice(start, start + 220) }
      break
    }
  }
  if (!best) return { intent: 'GENERAL_DISCUSSION', explanation: 'No explicit contribution signal.', excerpt: text.slice(0, 220) }
  return { intent: best.rule.intent, explanation: best.rule.explanation, excerpt: best.excerpt }
}
