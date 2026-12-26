import { sampleIssue } from './sampleIssue.js'
import { freshness, trackIntents } from '../utils/contributorIntent.js'
import { assessConflictRisk } from '../utils/assessConflictRisk.js'
import { createIssueSnapshot } from '../utils/createIssueSnapshot.js'
import { compareIssueSnapshots } from '../utils/compareIssueSnapshots.js'

const intents = {
  interested: 'INTERESTED', withdrawn: 'WITHDRAWN',
  inquiry: 'AVAILABILITY_INQUIRY', requested: 'ASSIGNMENT_REQUESTED',
}

function sampleVisit(retrievedAt) {
  const events = sampleIssue.activity.filter(event => event.timestamp <= retrievedAt)
  const analysis = trackIntents(events.map(event => ({
    ...event, intent: intents[event.intent], freshness: freshness(event.timestamp, retrievedAt),
  })))
  const comments = sampleIssue.comments.filter(comment => comment.createdAt <= retrievedAt)
  const issue = {
    ...sampleIssue, retrievedAt, assignees: [], comments,
    commentCount: events.length + comments.length,
  }
  // The fictional contributor events are supplied separately from the team comments.
  const assessment = assessConflictRisk({ ...issue, commentCount: comments.length }, analysis)
  return { snapshot: createIssueSnapshot(issue, { analysis, assessment }), assessment }
}

export function simulateUpdate() {
  const earlier = sampleVisit('2026-12-24T10:00:00Z')
  const current = sampleVisit(sampleIssue.retrievedAt)
  return {
    previousAt: earlier.snapshot.retrievedAt,
    changes: compareIssueSnapshots(earlier.snapshot, current.snapshot, sampleIssue, current.assessment),
  }
}
