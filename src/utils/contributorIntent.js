import { classifyIntent } from './classifyIntent.js'

const defaultThresholds = { recent: 7, aging: 21 }

export function isBotUsername(username) {
  return /^(dependabot|renovate-bot|github-actions)$|\[bot\]$/i.test(username)
}

export function freshness(timestamp, referenceDate, thresholds = defaultThresholds) {
  const age = new Date(referenceDate).getTime() - Date.parse(timestamp)
  if (!Number.isFinite(age) || age < 0) return 'Unknown'
  const days = Math.floor(age / 86400000)
  if (days <= thresholds.recent) return 'Recent'
  if (days <= thresholds.aging) return 'Aging'
  return 'Stale'
}

export function trackIntents(activity) {
  // GitHub timestamps can tie within one second. Use the comment ID as a stable tie-breaker.
  const events = [...activity].sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) || a.id - b.id)
  const latest = new Map()
  for (const event of events) {
    const key = event.username.toLowerCase()
    const previous = latest.get(key)
    if (event.intent === 'AVAILABILITY_INQUIRY' && previous && previous.intent !== 'AVAILABILITY_INQUIRY') continue
    latest.set(key, event)
  }
  return { events, latest }
}

export function analyzeComments(comments, referenceDate, thresholds) {
  const counts = {
    INTERESTED: 0, ASSIGNMENT_REQUESTED: 0, IN_PROGRESS: 0,
    PR_SUBMITTED: 0, WITHDRAWN: 0, AVAILABILITY_INQUIRY: 0,
  }
  const activity = []
  for (const comment of Array.isArray(comments) ? comments : []) {
    const username = typeof comment?.username === 'string' ? comment.username.trim() : ''
    if (!username || /^(unknown|deleted|ghost|deleted user)$/i.test(username) || isBotUsername(username)) continue
    if (comment.isBot || typeof comment.createdAt !== 'string' || !Number.isFinite(Date.parse(comment.createdAt))) continue

    const result = classifyIntent(comment.body)
    if (!Object.hasOwn(counts, result.intent)) continue
    activity.push({
      ...result,
      username,
      id: comment.id,
      url: comment.url,
      timestamp: comment.createdAt,
      freshness: freshness(comment.createdAt, referenceDate, thresholds),
    })
  }

  const { events, latest } = trackIntents(activity)
  for (const event of latest.values()) counts[event.intent]++
  return { events, latest, counts }
}
