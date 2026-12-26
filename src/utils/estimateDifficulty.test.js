import { expect, it } from 'vitest'
import { estimateDifficulty } from './estimateDifficulty'

it.each([
  ['Correct a typo in API documentation', 'EASY'],
  ['Update the README wording', 'EASY'],
  ['Fix button padding', 'EASY'],
  ['Replace the text Save with Submit', 'EASY'],
  ['Fix form validation', 'MEDIUM'],
  ['Change component behavior', 'MEDIUM'],
  ['Integrate the payments API', 'MEDIUM'],
  ['Update state management', 'MEDIUM'],
  ['Implement pagination', 'MEDIUM'],
  ['Resolve a race condition', 'HARD'],
  ['Fix a deadlock', 'HARD'],
  ['This is not a race condition', 'UNKNOWN'],
  ['No deadlock occurs', 'UNKNOWN'],
  ['Major architectural changes', 'HARD'],
  ['Correct the wording and fix a race condition', 'HARD'],
  ['Complex database migration', 'HARD'],
  ['Distributed system coordination', 'HARD'],
  ['Optimize performance under heavy load', 'HARD'],
  ['API database performance', 'UNKNOWN'],
  ['Improve this', 'UNKNOWN'],
])('estimates %s as %s', (title, level) => {
  const result = estimateDifficulty({ title })
  expect(result.level).toBe(level)
  expect(result.primaryReason).toBeTruthy()
  expect(result.reasonCode).toBeTruthy()
  if (level !== 'UNKNOWN') expect(result.evidence[0]).toMatchObject({ source: 'title', excerpt: title })
})

it('prioritizes technical evidence over easy edits and a beginner label', () => {
  const issue = { title: 'Fix wording', labels: ['good first issue'], description: 'Resolve a deadlock between workers.' }
  const result = estimateDifficulty(issue)
  expect(result).toMatchObject({ level: 'HARD', reasonCode: 'CONCURRENCY' })
  expect(result.evidence.map(item => item.code)).toEqual(['CONCURRENCY', 'COPY_EDIT', 'BEGINNER_LABEL'])
  expect(JSON.parse(JSON.stringify(result))).toEqual(result)
})

it('treats an editorial correction about concurrency as a wording task', () => {
  expect(estimateDifficulty({ title: 'Fix typo in deadlock documentation' }).level).toBe('EASY')
})

it('uses specific labels but avoids guessing from generic labels, metadata, and logs', () => {
  expect(estimateDifficulty({ labels: ['form validation'] }).level).toBe('MEDIUM')
  expect(estimateDifficulty({
    labels: ['good first issue', 'performance'], commentCount: 400,
    description: 'Background '.repeat(1000) + '\n## Logs\nDeadlock detected',
  }).level).toBe('UNKNOWN')
})

it('returns unknown for missing or malformed input', () => {
  for (const issue of [null, {}, { labels: 1, description: {}, title: false }]) {
    expect(estimateDifficulty(issue).level).toBe('UNKNOWN')
  }
})
