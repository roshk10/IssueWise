import { analyzeIssue, createIssueSnapshot, snapshotVersion } from './createIssueSnapshot.js'
import { compareIssueSnapshots } from './compareIssueSnapshots.js'

const storageKey = 'issuewise.history.v' + snapshotVersion
const limit = 20
const text = value => typeof value === 'string' && value.length > 0
const date = value => text(value) && Number.isFinite(Date.parse(value))
const id = value => Number.isSafeInteger(value) || text(value)
const list = (items, valid) => Array.isArray(items) && items.every(item => item && valid(item))

function validSnapshot(item) {
  return item?.version === snapshotVersion && item.isSample === false && item.complete === true
    && text(item.repository) && Number.isSafeInteger(item.number) && item.number > 0
    && item.key === item.repository + '#' + item.number && date(item.retrievedAt)
    && ['Open', 'Closed'].includes(item.status)
    && ['CLOSED', 'ASSIGNED', 'UNASSIGNED'].includes(item.availability)
    && ['LOW', 'MEDIUM', 'HIGH', 'UNAVAILABLE'].includes(item.risk)
    && text(item.reasonCode) && text(item.recommendation)
    && (item.commentCount === null || Number.isSafeInteger(item.commentCount) && item.commentCount >= 0)
    && list(item.assignees, text)
    && list(item.contributors, event => text(event.username)
      && ['INTERESTED', 'ASSIGNMENT_REQUESTED', 'IN_PROGRESS', 'PR_SUBMITTED', 'WITHDRAWN', 'AVAILABILITY_INQUIRY'].includes(event.intent)
      && id(event.commentId) && date(event.timestamp) && ['Recent', 'Aging', 'Stale', 'Unknown'].includes(event.freshness))
    && list(item.pullRequests, pr => text(pr.id) && ['Open', 'Closed', 'Merged'].includes(pr.status))
    && list(item.guidance, rule => text(rule.category) && text(rule.title) && id(rule.commentId)
      && typeof rule.removed === 'boolean' && ['ACTIVE', 'HISTORICAL', 'CONFLICTING', 'SUPERSEDED'].includes(rule.status))
}

function readHistory() {
  const value = localStorage.getItem(storageKey)
  if (!value) return []
  try {
    const history = JSON.parse(value)
    return Array.isArray(history) ? history.filter(validSnapshot) : []
  } catch {
    return []
  }
}

export function clearAnalysisHistory() {
  try {
    localStorage.removeItem(storageKey)
    return true
  } catch {
    return false
  }
}

// Called only from the request completion handler, never during React rendering.
export function finishAnalysis(issue, signal) {
  if (signal?.aborted || issue.isSample) return null
  const result = analyzeIssue(issue)
  const visit = { saved: false, changes: [], limited: !result.assessment.completeness.complete || Boolean(issue.partial) }
  if (visit.limited) return { ...result, visit }
  const snapshot = createIssueSnapshot(issue, result)
  if (!validSnapshot(snapshot)) return { ...result, visit: { ...visit, limited: true } }
  try {
    const history = readHistory()
    const previous = history.find(item => item.key === snapshot.key)
    visit.previousAt = previous?.retrievedAt
    visit.changes = compareIssueSnapshots(previous, snapshot, issue, result.assessment)
    const remaining = history.filter(item => item.key !== snapshot.key)
    localStorage.setItem(storageKey, JSON.stringify([snapshot, ...remaining].slice(0, limit)))
    visit.saved = true
  } catch {
    // Keep the live result and any computed differences even if the write failed.
    visit.unavailable = true
  }
  return { ...result, visit }
}
