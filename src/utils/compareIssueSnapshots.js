import { referenceKey } from './createIssueSnapshot.js'

const intents = {
  INTERESTED: 'Interested',
  ASSIGNMENT_REQUESTED: 'Requested assignment',
  IN_PROGRESS: 'Reported work in progress',
  PR_SUBMITTED: 'Reported PR submission (unverified)',
  WITHDRAWN: 'Withdrew',
  AVAILABILITY_INQUIRY: 'Asked about availability',
}

function guidanceKey(item) {
  return item.commentId + ':' + item.category + ':' + item.removed
}

function byKey(items, key) {
  return new Map(items.map(item => [key(item), item]))
}

function handles(names) {
  return [...new Set(names)].sort().map(name => '@' + name).join(', ') || 'Unassigned'
}

function recommendationReason(current, assessment) {
  if (current.reasonCode === 'CONFLICTING_GUIDANCE') return 'Team instructions conflict.'
  if (current.reasonCode === 'HISTORICAL_GUIDANCE') return 'Previous team guidance needs verification.'
  if (current.reasonCode === 'ASSIGNMENT_WAIVED') return 'Team guidance indicates assignment is no longer required.'
  const directive = current.guidance.find(item => item.status === 'ACTIVE' && item.category === current.reasonCode)
  return directive ? 'Team guidance · ' + directive.title : assessment?.primaryReason
}

export function compareIssueSnapshots(previous, current, issue = {}, assessment) {
  if (!previous || previous.key !== current.key || previous.version !== current.version
    || previous.isSample !== current.isSample || !previous.complete || !current.complete) return []

  const changes = []
  function add(code, title, before, after, url, priority = 2, reason) {
    if (before !== after) changes.push({ code, title, before, after, url, priority, reason })
  }

  add('STATUS', current.status === 'Closed' ? 'Issue closed' : 'Issue reopened',
    previous.status, current.status, issue.url, 0)
  const assigned = handles(current.assignees)
  add('ASSIGNMENT', 'Official assignment changed', handles(previous.assignees), assigned, issue.url, 0)
  add('AVAILABILITY', 'Availability changed', previous.availability, current.availability, issue.url)

  const comments = byKey(issue.comments ?? [], comment => comment.id)
  const priorUsers = byKey(previous.contributors, event => event.username)
  const users = byKey(current.contributors, event => event.username)
  let aged = false
  let sourcesChanged = users.size !== priorUsers.size
  for (const [name, event] of users) {
    const old = priorUsers.get(name)
    if (old?.commentId !== event.commentId) sourcesChanged = true
    else if (old.freshness !== event.freshness) aged = true
    // A deleted last comment can expose an older state. It isn't a new event.
    if (old && (Date.parse(event.timestamp) < Date.parse(old.timestamp)
      || (event.timestamp === old.timestamp && event.commentId < old.commentId))) continue
    const renewed = old?.intent === 'WITHDRAWN' && event.intent === 'INTERESTED'
    const active = ['IN_PROGRESS', 'PR_SUBMITTED'].includes(event.intent)
    add('INTENT', '@' + name + (renewed ? ' renewed interest' : ' · contribution signal'),
      intents[old?.intent] ?? 'No previous signal', intents[event.intent], comments.get(event.commentId)?.url, active ? 0 : 2)
  }

  const priorPRs = byKey(previous.pullRequests, pr => pr.id)
  const refs = byKey(current.pullRequests, pr => pr.id)
  const links = byKey(issue.pullRequests ?? [], referenceKey)
  if (priorPRs.size !== refs.size) sourcesChanged = true
  for (const [id, pr] of refs) {
    const old = priorPRs.get(id)
    if (old?.status === pr.status) continue
    const title = !old ? 'New PR reference' : pr.status === 'Open' ? 'PR reopened' : 'PR status changed'
    add('PR', title + ' · ' + id, old?.status ?? 'Not previously referenced', pr.status, links.get(id)?.url)
  }

  const priorGuidance = byKey(previous.guidance, guidanceKey)
  const guidance = byKey(current.guidance, guidanceKey)
  if (priorGuidance.size !== guidance.size) sourcesChanged = true
  for (const [key, item] of guidance) {
    const old = priorGuidance.get(key)
    if (old?.status === item.status) continue
    if (old && item.status === 'HISTORICAL' && old.status === 'ACTIVE') {
      aged = true
      continue
    }
    const urgent = item.category === 'CONTRIBUTIONS_PAUSED' || item.status === 'CONFLICTING'
    const title = item.removed ? 'Requirement waived' : 'Team guidance'
    add('GUIDANCE', title + ' · ' + item.title, old?.status ?? 'Not previously detected',
      item.status, comments.get(item.commentId)?.url, urgent ? 0 : 2)
  }

  const timeBased = aged && !sourcesChanged && changes.length === 0
  const prefix = timeBased ? 'Time-based reassessment · ' : ''
  const levels = ['LOW', 'MEDIUM', 'HIGH']
  const increased = levels.indexOf(current.risk) > levels.indexOf(previous.risk)
  add('RISK', prefix + 'Conflict risk changed', previous.risk, current.risk, issue.url, increased ? 0 : 1)
  const reason = timeBased ? 'Earlier evidence aged since your last analysis.' : recommendationReason(current, assessment)
  add('RECOMMENDATION', prefix + 'Recommended action changed', previous.recommendation, current.recommendation, issue.url, 1, reason)

  if (Number.isInteger(previous.commentCount) && Number.isInteger(current.commentCount)) {
    const delta = current.commentCount - previous.commentCount
    add('COMMENTS', 'Net comment count change (' + (delta > 0 ? '+' : '') + delta + ')',
      previous.commentCount, current.commentCount, issue.url, 3)
  }
  return changes.sort((a, b) => a.priority - b.priority)
}
