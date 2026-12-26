import { analyzeComments } from './contributorIntent.js'
import { assessConflictRisk } from './assessConflictRisk.js'

export const snapshotVersion = 1

export function analyzeIssue(issue) {
  const analysis = analyzeComments(issue.comments, issue.retrievedAt)
  return { analysis, assessment: assessConflictRisk(issue, analysis) }
}

export function referenceKey(pr) {
  return pr.repository && pr.number ? pr.repository.toLowerCase() + '#' + pr.number : String(pr.id)
}

export function createIssueSnapshot(issue, { analysis, assessment } = analyzeIssue(issue)) {
  // The service resolves repository_url after redirects. Never key on the pasted URL.
  const repository = issue.repository.toLowerCase()
  const number = Number(issue.number)
  return {
    version: snapshotVersion,
    key: repository + '#' + number,
    repository,
    number,
    status: issue.status,
    retrievedAt: issue.retrievedAt,
    complete: assessment.completeness.complete && !issue.partial,
    isSample: Boolean(issue.isSample),
    assignees: [...new Set(issue.assignees?.map(name => name.toLowerCase()))].sort(),
    commentCount: issue.commentCount ?? null,
    contributors: [...analysis.latest].map(([username, event]) => ({
      username, intent: event.intent, commentId: event.id, timestamp: event.timestamp, freshness: event.freshness,
    })),
    pullRequests: issue.pullRequests.map(pr => ({ id: referenceKey(pr), status: pr.status })),
    guidance: assessment.teamGuidance.history.map(({ category, commentId, removed, status, title }) => ({
      category, commentId, removed, status, title,
    })),
    risk: assessment.risk,
    availability: assessment.availability,
    reasonCode: assessment.recommendationCode,
    recommendation: assessment.recommendation,
  }
}
