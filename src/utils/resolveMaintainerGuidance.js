import { detectMaintainerGuidance } from './detectMaintainerGuidance.js'
import { freshness } from './contributorIntent.js'

function topicOf(item) {
  if (['CONTRIBUTIONS_WELCOME', 'CONTRIBUTIONS_PAUSED'].includes(item.category)) return 'contributions'
  return item.category
}

export function resolveMaintainerGuidance(comments, referenceDate, incomplete = false, activity = []) {
  const history = (Array.isArray(comments) ? comments : [])
    .flatMap(detectMaintainerGuidance)
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) || a.commentId - b.commentId)
  const topics = new Map()

  for (const item of history) {
    item.ageDays = Math.floor((new Date(referenceDate).getTime() - Date.parse(item.timestamp)) / 86400000)
    if (!Number.isFinite(item.ageDays) || item.ageDays < 0) item.ageDays = null
    item.freshness = freshness(item.timestamp, referenceDate)
    item.status = 'SUPERSEDED'
    const topic = topicOf(item)
    if (!topics.has(topic)) topics.set(topic, new Map())
    const authors = topics.get(topic)
    // A clear change of policy resets this topic only. Otherwise retain each author's position.
    if (item.explicitChange) authors.clear()
    authors.set(item.username.toLowerCase(), item)
  }

  // A personal withdrawal does not cancel a report about somebody else's work.
  const work = topics.get('EXISTING_WORK')
  if (work) {
    for (const event of activity) {
      if (event.intent !== 'WITHDRAWN') continue
      const key = event.username.toLowerCase()
      const report = work.get(key)
      if (!report?.selfReport) continue
      const elapsed = Date.parse(event.timestamp) - Date.parse(report.timestamp)
      if (elapsed > 0 || (elapsed === 0 && event.id >= report.commentId)) {
        report.withdrawn = true
        work.delete(key)
      }
    }
  }

  for (const authors of topics.values()) {
    const current = [...authors.values()]
    const positions = new Set(current.map(item => item.removed ? 'REMOVED' : item.category))
    for (const item of current) {
      if (positions.size > 1) item.status = 'CONFLICTING'
      else if (['Stale', 'Unknown'].includes(item.freshness)) item.status = 'HISTORICAL'
      else item.status = 'ACTIVE'
    }
  }
  return { history, incomplete: Boolean(incomplete) }
}
