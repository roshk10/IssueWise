import { excerpt, issueText } from './issueText.js'

// Strong technical signals take precedence over smaller edits and label hints.
const rules = [
  {
    level: 'HARD', code: 'CONCURRENCY',
    pattern: /\b(?:race[- ]conditions?|data races?|deadlocks?|livelocks?|thread safety|concurrency (?:bugs?|issues?|problems?)|concurrent (?:writes|updates|access))\b/i,
    reason: 'Coordinating concurrent operations requires checking timing and shared state.',
  },
  {
    level: 'HARD', code: 'ARCHITECTURE',
    pattern: /\b(?:re-?architect|(?:major|large[- ]scale|system[- ]wide) (?:architectur(?:e|al) (?:changes?|rewrite|refactor)|refactor|redesign)|(?:redesign|overhaul|rewrite) (?:the )?(?:core|architecture)|distributed (?:systems? )?(?:coordination|consensus|locking|transactions?))\b/i,
    reason: 'The change involves system architecture or coordination across services.',
  },
  {
    level: 'HARD', code: 'DATA_MIGRATION',
    pattern: /\b(?:complex|large[- ]scale|zero[- ]downtime|multi[- ]tenant|online) (?:database |schema |data )?migrations?\b|\bmigrate\b.{0,55}\b(?:millions of|without downtime)\b/i,
    reason: 'Migrating data at scale or under operational constraints needs careful consistency checks.',
  },
  {
    level: 'HARD', code: 'PERFORMANCE',
    pattern: /\b(?:complex performance optimi[sz]ation|(?:optimi[sz]e|reduce|improve)\b.{0,60}\b(?:high[- ]throughput|at scale|under (?:heavy|high) load|algorithmic complexity|quadratic|distributed queries))\b/i,
    reason: 'The task calls for performance work under significant load or algorithmic constraints.',
  },
  {
    level: 'MEDIUM', code: 'VALIDATION',
    pattern: /\b(?:(?:form|field|input|email|password) validation|validat(?:e|ing) (?:the )?(?:form|input|email|password|fields?))\b/i,
    reason: 'Validation changes require checking valid, invalid and boundary inputs.',
  },
  {
    level: 'MEDIUM', code: 'BEHAVIOR',
    pattern: /\b(?:component (?:behaviou?r|lifecycle|mount|rendering)|state management|(?:update|fix|adjust|change|manage|sync) (?:the )?(?:\w+ ){0,2}state|(?:middleware|routing) (?:behaviou?r|is ignored)|(?:button|modal|dropdown|component) (?:fails|does not|doesn’t|won't|should))\b/i,
    reason: 'The task involves application behavior or state transitions that need regression checks.',
  },
  {
    level: 'MEDIUM', code: 'INTEGRATION',
    pattern: /\b(?:api integration|integrat(?:e|ing)\b.{0,45}\bapi|(?:add|implement|create) (?:a |an |the )?(?:new )?(?:api endpoint|feature|authentication|pagination|filtering|search|file upload|dark mode))\b/i,
    reason: 'Implementing a feature or connecting an API requires checking how parts of the application interact.',
  },
  {
    level: 'EASY', code: 'COPY_EDIT',
    pattern: /\b(?:typos?|misspell(?:ing|ed)s?|spelling (?:errors?|mistakes?)|grammar (?:errors?|mistakes?)|(?:correct|fix|edit|update|improve|clarify|change) (?:the )?(?:\w+ ){0,2}(?:wording|readme|documentation|docs|button text|text label)|replace (?:the )?(?:text|string|word|label)\b.{0,60}\bwith)\b/i,
    reason: 'The requested correction appears limited to text or documentation.',
  },
  {
    level: 'EASY', code: 'LOCAL_STYLE',
    pattern: /\b(?:small|minor|adjust|fix|update|change|reduce|increase) (?:the )?(?:\w+ ){0,3}(?:padding|spacing|margin|font size|text colou?r|button colou?r|styling|css tweak)\b/i,
    reason: 'The issue describes a localized styling adjustment.',
  },
]

const labelLevels = {
  easy: 'EASY', beginner: 'EASY', medium: 'MEDIUM', intermediate: 'MEDIUM',
  hard: 'HARD', advanced: 'HARD',
}

function difficultyLabels(entries) {
  const labels = new Map()
  for (const { source, text } of entries) {
    if (source !== 'label') continue
    const match = /^(?:difficulty|level)(?:\s*[:/_=–—-]\s*|\s+)(easy|beginner|medium|intermediate|hard|advanced)$/i.exec(text)
    if (match) labels.set(labelLevels[match[1].toLowerCase()], text)
  }
  return labels
}

export function estimateDifficulty(issue) {
  const entries = issueText(issue)
  const evidence = []
  let level = 'UNKNOWN'
  for (const rule of rules) {
    for (const { source, text } of entries) {
      const match = rule.pattern.exec(text)
      if (!match) continue
      if (/\b(?:no|not(?: an?)?) $/i.test(text.slice(0, match.index))) continue
      // An edit to documentation about a complex topic is still an editorial task.
      if (rule.level !== 'EASY' && /\b(?:typos?|wording|spelling|grammar)\b/i.test(text)
        && !/\b(?:and|also) (?:fix|resolve|implement|add)\b/i.test(text)) continue
      if (!evidence.length) level = rule.level
      evidence.push({ code: rule.code, reason: rule.reason, source, excerpt: excerpt(text, match.index) })
      break
    }
  }

  // Explicit repository labels fill gaps. A task-specific rule always wins.
  const labels = difficultyLabels(entries)
  if (labels.size) {
    const conflict = labels.size > 1
    const [labelLevel] = labels.keys()
    const technical = evidence.length > 0
    if (!technical && !conflict) level = labelLevel
    const reason = conflict
      ? 'The repository difficulty labels disagree.'
      : 'The repository label indicates ' + labelLevel.toLowerCase() + ' difficulty.'
    evidence.push({
      code: conflict ? 'CONFLICTING_DIFFICULTY_LABELS' : 'DIFFICULTY_LABEL',
      source: 'label', excerpt: [...labels.values()].join(' · '),
      reason: technical && (conflict || labelLevel !== level) ? reason + ' The task details take precedence.' : reason,
    })
  }
  const primaryReason = evidence[0]?.reason ?? 'The issue does not describe a clear enough task to estimate its difficulty.'
  const reasonCode = evidence[0]?.code ?? 'INSUFFICIENT_EVIDENCE'
  const hint = entries.find(entry => entry.source === 'label' && /^(?:good[ -]first[ -]issue|beginner|easy)$/i.test(entry.text))
  if (hint) {
    evidence.push({
      code: 'BEGINNER_LABEL', source: hint.source, excerpt: hint.text,
      reason: 'A beginner label suggests an entry point. The task details determine the estimate.',
    })
  }
  return { level, reasonCode, primaryReason, evidence }
}
