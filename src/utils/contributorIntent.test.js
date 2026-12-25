import { expect, it } from 'vitest'
import { analyzeComments, freshness } from './contributorIntent'

const reference = '2026-12-26T12:00:00Z'
function comment(day, body, username = 'Dev') {
  return {
    id: day, username, body, url: 'https://github.com/a/b/issues/1#issuecomment-' + day,
    createdAt: new Date(Date.UTC(2026, 11, day, 12)).toISOString(),
  }
}

it('sorts history, retains evidence and preserves commitment through discussion and inquiries', () => {
  const work = comment(1, 'I am working on this')
  const input = [comment(25, 'Is anyone working on this?', 'DEV'), comment(24, 'Thanks!'), work]
  const { latest, events, counts } = analyzeComments(input, reference)
  expect(events.map(event => event.id)).toEqual([1, 25])
  expect(latest.get('dev')).toMatchObject({
    id: 1, url: work.url, timestamp: work.createdAt, username: 'Dev', excerpt: work.body,
    explanation: expect.any(String), intent: 'IN_PROGRESS', freshness: 'Stale',
  })
  expect(counts).toMatchObject({ IN_PROGRESS: 1, AVAILABILITY_INQUIRY: 0, WITHDRAWN: 0 })
  expect(input[0].id).toBe(25)
})

it('withdrawal clears active work and a later explicit offer reactivates interest', () => {
  const history = [comment(2, 'I am working on this'), comment(3, 'Please unassign me')]
  expect(analyzeComments(history, reference).counts).toMatchObject({ IN_PROGRESS: 0, WITHDRAWN: 1 })
  history.push(comment(4, 'I want to work on this', 'dev'))
  const { counts, events } = analyzeComments(history, reference)
  expect(counts).toMatchObject({ IN_PROGRESS: 0, WITHDRAWN: 0, INTERESTED: 1 })
  expect(events).toHaveLength(3)
})

it('counts each contributor exactly once', () => {
  const { counts } = analyzeComments([
    comment(1, 'Is this issue available?'),
    comment(2, 'Please assign me'),
    comment(3, 'I submitted a PR', 'Ada'),
    comment(4, 'Is anyone working on this?', 'Lin'),
  ], reference)
  expect(counts).toMatchObject({ ASSIGNMENT_REQUESTED: 1, PR_SUBMITTED: 1, AVAILABILITY_INQUIRY: 1 })
  expect(Object.values(counts).reduce((sum, count) => sum + count, 0)).toBe(3)
})

it('excludes bots, unattributable authors and malformed timestamps', () => {
  const work = comment(1, 'Please assign me')
  const comments = [null, {}, { ...work, isBot: true }, { ...work, createdAt: 'invalid' },
    ...['helper[bot]', 'ghost', 'Unknown', 'deleted', '', null, undefined].map(username => ({ ...work, username }))]
  expect(analyzeComments(comments, reference).latest.size).toBe(0)
  expect(analyzeComments([], reference).events).toEqual([])
})

it.each([[0, 'Recent'], [7, 'Recent'], [8, 'Aging'], [21, 'Aging'], [22, 'Stale']])(
  'marks %i days as %s', (days, label) => {
    expect(freshness(comment(26 - days).createdAt, reference)).toBe(label)
  })

it('supports custom cutoffs', () => {
  expect(freshness(comment(23).createdAt, reference, { recent: 1, aging: 4 })).toBe('Aging')
})
