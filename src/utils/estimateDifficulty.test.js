import { expect, it } from 'vitest'
import { estimateDifficulty } from './estimateDifficulty'
import { detectTechnologies } from './detectTechnologies'

it('uses the open-agent #191 labels without guessing a frontend stack', () => {
  const issue = { labels: ['level: medium', 'area: frontend', 'type: feature'] }
  expect(estimateDifficulty(issue)).toMatchObject({
    level: 'MEDIUM', reasonCode: 'DIFFICULTY_LABEL', primaryReason: expect.stringMatching(/repository label/i),
    evidence: [{ source: 'label', excerpt: 'level: medium' }],
  })
  expect(detectTechnologies(issue)).toEqual([])
})

it.each([
  ['level: easy', 'EASY'], ['LEVEL-Hard', 'HARD'], ['Difficulty : BEGINNER', 'EASY'],
  ['difficulty/intermediate', 'MEDIUM'], ['Difficulty Advanced', 'HARD'],
  ['difficulty_easy', 'EASY'], ['Difficulty = medium', 'MEDIUM'], ['difficulty: hard', 'HARD'],
])('recognizes an explicit %s label', (name, level) => {
  expect(estimateDifficulty({ labels: [{ name }] }).level).toBe(level)
})

it('does not infer difficulty from generic labels or quoted label text', () => {
  expect(estimateDifficulty({
    description: 'difficulty: easy', labels: ['priority: hard', 'severity: medium', 'type: feature', 'skill level: advanced'],
  }).level).toBe('UNKNOWN')
})

it('resolves equivalent labels and explains disagreement independently of order', () => {
  const labels = ['level: medium', 'difficulty: intermediate']
  expect(estimateDifficulty({ labels }).level).toBe('MEDIUM')
  for (const order of [['level: hard', ...labels], [...labels, 'level: hard']]) {
    expect(estimateDifficulty({ labels: order })).toMatchObject({ level: 'UNKNOWN', reasonCode: 'CONFLICTING_DIFFICULTY_LABELS' })
  }
})

it('keeps technical rules ahead of explicit ratings', () => {
  const result = estimateDifficulty({ title: 'Fix a deadlock', labels: ['level: easy', 'good first issue'] })
  expect(result).toMatchObject({ level: 'HARD', reasonCode: 'CONCURRENCY' })
  expect(result.evidence[1].reason).toContain('take precedence')
})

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
