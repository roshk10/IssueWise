import { normalize, prose } from './classifyIntent.js'
import { isBotUsername } from './contributorIntent.js'

const associations = new Set(['OWNER', 'MEMBER', 'COLLABORATOR'])

// An exception only changes its own topic. Never interpret a negated request as an invitation.
const rules = [
  {
    category: 'ASSIGNMENT_REQUIRED',
    title: 'Wait for assignment',
    action: 'Wait for assignment before starting work.',
    explanation: 'The author asks contributors to wait for assignment or get assigned before submitting.',
    pattern: /\b(?:wait (?:for (?:an )?assignment|until (?:you are|you get) assigned)|do not (?:submit|open|send) (?:a |the )?(?:pr|pull request) without (?:an )?assignment|assignment is required|you must be assigned)\b/,
    removal: /\b(?:you do not (?:need|have) to wait for (?:an )?assignment|no need to wait for assignment|assignment is (?:not|no longer) required|we do not (?:prospectively )?assign issues)\b/,
    removalTitle: 'Assignment requirement waived',
    removalAction: 'Check the contribution process before requesting assignment.',
  },
  {
    category: 'CONTRIBUTIONS_PAUSED',
    title: 'Contributions paused',
    action: 'Hold off until the team reopens contributions.',
    explanation: 'The author asks contributors to wait or says submissions are paused.',
    pattern: /\b(?:we are (?:currently )?(?:not|no longer) accepting (?:prs|pull requests|contributions)|(?:please )?hold off on (?:working|submitting|opening|implementing)|do not (?:submit|open|send) (?:a |the )?(?:pr|pull request) (?:just )?yet|contributions are (?:currently )?(?:paused|closed|not welcome))\b/,
  },
  {
    category: 'CONTRIBUTIONS_WELCOME',
    title: 'Contributions welcome',
    action: 'Check availability and any prerequisites before contributing.',
    explanation: 'The author explicitly invites contributions or pull requests.',
    pattern: /\b(?:(?:contributions|prs|pull requests) are (?:now |always )?welcome|feel free to (?:open|submit|send) (?:a )?(?:pr|pull request)|we are (?:now )?accepting (?:contributions|prs|pull requests))\b/,
  },
  {
    category: 'DISCUSSION_REQUIRED',
    title: 'Discuss the approach first',
    action: 'Share your proposed approach and wait for feedback before implementing.',
    explanation: 'The author requests prior discussion or approval.',
    pattern: /\b(?:discuss (?:your |the )?(?:approach|proposal|plan|solution|changes?) (?:first|before)|get approval before (?:implementing|starting|working|coding)|approval is required before)\b/,
    removal: /\b(?:approval|discussion) is (?:not|no longer) required\b/,
    removalTitle: 'Prior discussion waived',
    removalAction: 'Verify any remaining prerequisites.',
  },
  {
    category: 'TESTS_REQUIRED',
    title: 'Tests requested',
    action: 'Include the requested tests with your changes.',
    explanation: 'The author explicitly requests test coverage.',
    pattern: /^(?:please |kindly |you (?:must|should) )?(?:add|include|write|provide) (?:a |some |the )?(?:(?:unit|integration|regression|automated|end to end) )?tests?\b|^(?:unit |regression )?tests are required\b/,
    removal: /^(?:(?:unit |regression )?tests are (?:not|no longer) required|(?:you do not need to|no need to) (?:add|include) tests)\b/,
    removalTitle: 'Test requirement waived',
    removalAction: 'Verify whether other checks still apply.',
  },
  {
    category: 'DOCUMENTATION_REQUIRED',
    title: 'Documentation requested',
    action: 'Update the relevant documentation with your changes.',
    explanation: 'The author asks for documentation changes.',
    pattern: /^(?:please |kindly |you (?:must|should) )?(?:add|update|include|revise) (?:the )?(?:documentation|docs|readme)\b/,
    removal: /^(?:documentation is|docs are) (?:not|no longer) required\b/,
    removalTitle: 'Documentation requirement waived',
    removalAction: 'Check whether other preparation is requested.',
  },
  {
    category: 'EXISTING_WORK',
    title: 'Existing work reported',
    action: 'Check the status of the reported work before starting.',
    explanation: 'The author reports that work is underway.',
    pattern: /^(?:(?:someone|somebody|another contributor) is (?:already )?working on (?:this|it)|(?:i am|we are) (?:already )?working on this|work is already (?:underway|in progress))\b/,
  },
  {
    category: 'HELP_WANTED',
    title: 'Help requested',
    action: 'Ask what help would be useful.',
    explanation: 'The author asks for help with the task.',
    pattern: /^(?:(?:any |your )?help (?:would be|is) (?:greatly )?appreciated|we (?:need|could use) help with this|help wanted$)\b/,
  },
]

function detectClause(text) {
  if (/\b(?:do not|never) (?:discuss|get approval|wait|hold off|feel free)|\b(?:said|say|saying|quoted|wondering whether)\b/.test(text)) return
  for (const rule of rules) {
    const removed = rule.removal?.test(text)
    if (!removed && !rule.pattern.test(text)) continue
    if (rule.category === 'EXISTING_WORK' && /\bthis (?:project|computer|machine|library|topic)\b/.test(text)) continue
    if (!removed && /\b(?:no need|do not need|do not have to|not required|not necessary)\b/.test(text)) continue
    const noAssignments = removed && /do not (?:prospectively )?assign issues/.test(text)
    const title = removed ? rule.removalTitle : rule.title
    return {
      category: rule.category,
      title: noAssignments ? 'Team does not assign issues in advance' : title,
      action: removed ? rule.removalAction : rule.action,
      explanation: removed ? 'The author explicitly removes or rules out this prerequisite.' : rule.explanation,
      removed: Boolean(removed),
      explicitChange: /\b(?:no longer|now accepting|welcome again|now welcome|accepting (?:contributions|prs|pull requests) again)\b/.test(text),
    }
  }
}

export function detectMaintainerGuidance(comment) {
  const username = typeof comment?.username === 'string' ? comment.username.trim() : ''
  if (!username || /^(unknown|ghost|deleted|deleted user)$/i.test(username) || comment.isBot || isBotUsername(username)
    || !associations.has(comment.authorAssociation) || typeof comment.body !== 'string'
    || typeof comment.createdAt !== 'string' || !Number.isFinite(Date.parse(comment.createdAt))) return []

  const instructions = []
  const body = prose(comment.body)
  for (const sentence of body.split(/(?<=[.!?;])\s+|\n+/)) {
    if (sentence.includes('?') || /\b(?:example|suppose|hypothetically|if|unless)\b|\be\.g\./i.test(sentence)) continue
    if (/\b(?:do not|don't|don’t|never) (?:add|include|update|write)\b/i.test(sentence)) continue
    const clauses = sentence.split(/,?\s+and\s+|[,;]\s*/i)
    for (const clause of clauses) {
      const text = normalize(clause.replace(/^\s*@[\w-]+\s*/, ''))
        .replace(/\bwe're\b/g, 'we are')
        .replace(/\byou're\b/g, 'you are')
      const instruction = detectClause(text)
      if (!instruction) continue
      instructions.push({
        selfReport: instruction.category === 'EXISTING_WORK' && text.startsWith('i am '),
        ...instruction, username, authorAssociation: comment.authorAssociation,
        commentId: comment.id ?? null, url: comment.url ?? null,
        timestamp: comment.createdAt, excerpt: clause.trim().slice(0, 300),
      })
    }
  }
  return instructions
}
