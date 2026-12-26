import { analyzeComments, isBotUsername } from './contributorIntent.js'
import { generateRecommendation } from './generateRecommendation.js'
import { resolveMaintainerGuidance } from './resolveMaintainerGuidance.js'

const incompleteReasons = [
  'UNKNOWN_STATUS', 'UNKNOWN_ASSIGNMENT', 'COMMENTS_INCOMPLETE', 'TIMELINE_INCOMPLETE',
  'PARTIAL_DATA', 'UNKNOWN_PR_STATUS', 'UNKNOWN_FRESHNESS',
]

// The order also breaks ties between signals at the same risk level.
const precedence = [
  ['UNAVAILABLE', ['CLOSED']],
  ['HIGH', ['ASSIGNED', 'RECENT_PR_SUBMITTED', 'RECENT_IN_PROGRESS']],
  ['MEDIUM', ['OPEN_PR', 'RECENT_ASSIGNMENT_REQUESTED', 'RECENT_INTERESTED', 'AGING_COMMITMENT']],
  ['UNCERTAIN', incompleteReasons],
]

const descriptions = {
  INTERESTED: 'expressed interest',
  ASSIGNMENT_REQUESTED: 'requested assignment',
  IN_PROGRESS: 'reported work in progress',
  PR_SUBMITTED: 'reported a PR submission (unverified)',
  WITHDRAWN: 'withdrew',
}

function contributionEvidence(event) {
  const { username, intent, freshness, timestamp, url } = event
  const description = descriptions[intent]
  if (!description) return null
  let code = 'WITHDRAWN'
  if (intent !== 'WITHDRAWN') {
    const codes = {
      Recent: 'RECENT_' + intent,
      Aging: 'AGING_COMMITMENT',
      Stale: 'STALE_COMMITMENT',
    }
    code = codes[freshness] ?? 'UNKNOWN_FRESHNESS'
  }
  return {
    code, source: 'comment', username, intent, timestamp, freshness, url: url ?? null,
    text: '@' + username + ' ' + description + ' · ' + freshness + ' signal.',
  }
}

function dataGaps(issue, comments) {
  const gaps = []
  if (!['Open', 'Closed'].includes(issue.status)) gaps.push(['UNKNOWN_STATUS', 'Issue status is unknown.'])
  if (!Array.isArray(issue.assignees) || issue.assignment === 'Unknown'
    || issue.assignees.some(name => typeof name !== 'string' || !name.trim())) {
    gaps.push(['UNKNOWN_ASSIGNMENT', 'Assignment details are incomplete.'])
  }
  if (issue.commentNotice || !Array.isArray(issue.comments) || comments.length < issue.commentCount
    || comments.some(comment => typeof comment?.body !== 'string' || !comment.body.trim() || typeof comment.createdAt !== 'string'
      || !Number.isFinite(Date.parse(comment.createdAt)))) {
    gaps.push(['COMMENTS_INCOMPLETE', 'Some comments were missing or could not be assessed.'])
  }
  if (issue.timelineNotice || !Array.isArray(issue.pullRequests)
    || issue.pullRequests.some(pr => !pr || typeof pr !== 'object')) {
    gaps.push(['TIMELINE_INCOMPLETE', 'Timeline retrieval was incomplete.'])
  }
  if (issue.partial && !issue.commentNotice && !issue.timelineNotice) {
    gaps.push(['PARTIAL_DATA', 'GitHub returned partial data.'])
  }
  return gaps.map(([code, text]) => ({ code, text, source: 'data' }))
}

export function assessConflictRisk(input, analysis) {
  const issue = input ?? {}
  const comments = Array.isArray(issue.comments) ? issue.comments : []
  const { latest, events } = analysis ?? analyzeComments(comments, issue.retrievedAt)
  const evidence = dataGaps(issue, comments)
  const contributors = new Map()
  const issueLink = issue.url ?? null
  if (issue.status === 'Closed') {
    evidence.push({ code: 'CLOSED', source: 'issue', text: 'GitHub marks this issue as closed.', url: issueLink })
  }

  const assignees = Array.isArray(issue.assignees) ? issue.assignees : []
  for (const name of assignees) {
    if (typeof name === 'string' && name.trim()) contributors.set(name.trim().toLowerCase(), name.trim())
  }
  const assigned = contributors.size > 0
  if (assigned) {
    const handles = [...contributors.values()].map(name => '@' + name).join(', ')
    evidence.push({ code: 'ASSIGNED', source: 'issue', text: 'This issue is assigned to ' + handles + '.', url: issueLink })
  }

  for (const [key, event] of latest) {
    // An official assignment already accounts for this contributor.
    if (contributors.has(key)) continue
    const signal = contributionEvidence(event)
    if (signal) {
      contributors.set(key, event.username)
      evidence.push(signal)
    }
  }

  for (const pr of Array.isArray(issue.pullRequests) ? issue.pullRequests : []) {
    if (!pr || typeof pr !== 'object' || ['Closed', 'Merged'].includes(pr.status)) continue
    const open = pr.status === 'Open'
    const label = pr.number ? (pr.repository ?? '') + '#' + pr.number : 'A pull request'
    evidence.push({
      code: open ? 'OPEN_PR' : 'UNKNOWN_PR_STATUS', source: 'pullRequest', url: pr.url ?? null,
      text: open ? label + ' is open and references this issue. Its scope needs review.'
        : label + ' references the issue, but its status is unknown.',
    })
  }

  const codes = new Set(evidence.map(item => item.code))
  const gaps = incompleteReasons.filter(code => codes.has(code))
  const complete = gaps.length === 0
  const decision = precedence.find(([, reasons]) => reasons.some(code => codes.has(code)))
  const risk = decision?.[0] ?? 'LOW'
  let reasonCode = decision?.[1].find(code => codes.has(code))
  if (risk === 'LOW') {
    reasonCode = codes.has('STALE_COMMITMENT') ? 'STALE_COMMITMENT' : 'NO_COMPETITION'
    evidence.push({ code: 'NO_COMPETITION', source: 'assessment', url: issueLink,
      text: 'The issue is open and unassigned. No recent or aging commitments or open PR references were detected.' })
  }
  const primary = evidence.find(item => item.code === reasonCode)
  let availability = 'UNKNOWN'
  if (issue.status === 'Closed') availability = 'CLOSED'
  if (issue.status === 'Open' && !codes.has('UNKNOWN_ASSIGNMENT')) availability = assigned ? 'ASSIGNED' : 'UNASSIGNED'

  const teamGuidance = resolveMaintainerGuidance(comments, issue.retrievedAt, codes.has('COMMENTS_INCOMPLETE'), events)
  return {
    availability, risk, reasonCode, primaryReason: primary.text, teamGuidance,
    evidence: [primary, ...evidence.filter(item => item !== primary)],
    contributors: [...contributors.values()].filter(name => !isBotUsername(name)),
    completeness: { complete, gaps },
    ...generateRecommendation(reasonCode, complete, teamGuidance),
  }
}
