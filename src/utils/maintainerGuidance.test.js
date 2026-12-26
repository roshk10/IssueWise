import { expect, it } from 'vitest'
import { assessConflictRisk } from './assessConflictRisk'
import { detectMaintainerGuidance } from './detectMaintainerGuidance'
import { resolveMaintainerGuidance } from './resolveMaintainerGuidance'

const reference = '2026-12-26T12:00:00Z'
const assignment = 'Please wait until you are assigned.'
const waiver = 'You do not need to wait for assignment.'
const paused = 'We are not accepting PRs for this currently.'
const welcome = 'Contributions are welcome.'
const discuss = 'Please discuss your approach first.'

it('does not treat a conditional withdrawal as a cancellation of work', () => {
  const result = assess([comment('I am working on this.'), comment('Please unassign me if needed.', 24)])
  expect(result.risk).toBe('HIGH')
})

it('retires a team member’s self-report on withdrawal but keeps independent work reports', () => {
  const result = assess([comment('I am working on this.'), comment('Please unassign me.', 24)])
  expect(result.teamGuidance.history[0].status).toBe('SUPERSEDED')
  expect(result.recommendationCode).toBe('NO_COMPETITION')
  const other = assess([comment('Someone is already working on this.'), comment('Please unassign me.', 24)])
  expect(other.recommendationCode).toBe('EXISTING_WORK')
})

it('does not draft around a historical pause when there is fresh interest', () => {
  const result = assess([comment(paused, 1), comment('I will work on this.', 24, 'sam')])
  expect(result.risk).toBe('MEDIUM')
  expect(result.suggestedComment).toBeNull()
  expect(result.preparation.join(' ')).toContain('Verify')
})

it('does not turn the second half of a negated request into a requirement', () => {
  expect(detectMaintainerGuidance(comment('Please do not add tests and update the docs.'))).toEqual([])
})

function comment(body, day = 22, username = 'alex') {
  return {
    body, username, id: day, authorAssociation: 'MEMBER', createdAt: new Date(Date.UTC(2026, 11, day, 12)).toISOString(),
    url: 'https://github.com/org/repo/issues/1#issuecomment-' + day,
  }
}

function assess(comments, fields = {}) {
  return assessConflictRisk({
    status: 'Open', assignees: [], pullRequests: [], retrievedAt: reference, comments, ...fields,
  })
}

it.each([
  [assignment, 'ASSIGNMENT_REQUIRED'],
  ["Please wait until you're assigned.", 'ASSIGNMENT_REQUIRED'],
  ['Do not submit a PR without assignment.', 'ASSIGNMENT_REQUIRED'],
  [welcome, 'CONTRIBUTIONS_WELCOME'],
  ['Feel free to open a pull request.', 'CONTRIBUTIONS_WELCOME'],
  [paused, 'CONTRIBUTIONS_PAUSED'],
  ['Please hold off on working on this issue.', 'CONTRIBUTIONS_PAUSED'],
  ['Please do not submit a PR yet.', 'CONTRIBUTIONS_PAUSED'],
  [discuss, 'DISCUSSION_REQUIRED'],
  ['Get approval before implementing this.', 'DISCUSSION_REQUIRED'],
  ['Please include unit tests.', 'TESTS_REQUIRED'],
  ['Add a regression test.', 'TESTS_REQUIRED'],
  ['Please update the documentation.', 'DOCUMENTATION_REQUIRED'],
  ['Someone is already working on this.', 'EXISTING_WORK'],
  ['Help would be appreciated.', 'HELP_WANTED'],
])('detects %s', (text, category) => {
  const result = detectMaintainerGuidance(comment(text))
  expect(result).toMatchObject([{ category, removed: false, excerpt: text, explanation: expect.any(String) }])
})

it.each(['MEMBER', 'OWNER', 'COLLABORATOR'])('preserves the evidence for %s', authorAssociation => {
  const original = { ...comment(assignment), authorAssociation }
  const result = resolveMaintainerGuidance([original], reference)
  expect(result.history[0]).toMatchObject({
    username: 'alex', authorAssociation, commentId: original.id, timestamp: original.createdAt,
    url: original.url, status: 'ACTIVE', ageDays: 4, action: expect.any(String),
  })
  expect(JSON.parse(JSON.stringify(result))).toEqual(result)
})

it.each(['CONTRIBUTOR', 'FIRST_TIMER', 'NONE', 'FIRST_TIME_CONTRIBUTOR', undefined])('excludes %s', authorAssociation => {
  expect(detectMaintainerGuidance({ ...comment(assignment), authorAssociation })).toEqual([])
})

it('ignores bots, invalid authors, malformed comments and missing lists', () => {
  expect(resolveMaintainerGuidance([
    null, {}, comment(null), comment(assignment, 22, 'Unknown'), comment(assignment, 22, 'helper[bot]'),
    { ...comment(assignment), isBot: true }, { ...comment(assignment), createdAt: 'invalid' },
  ], reference).history).toEqual([])
  expect(resolveMaintainerGuidance(null, reference).history).toEqual([])
})

it.each([
  'Are contributions welcome?', 'I added tests.', 'Do not include tests.',
  'I am working on this project for school.',
  'I am working on this computer.',
  'Please do not discuss your approach first.', 'Someone said contributions are welcome.',
  'Discussion: tests, docs, approval', 'Please do not wait for assignment.',
  'For example, please include unit tests.', 'If contributions are welcome, please let me know.',
  '> Please wait for assignment.\nThanks!', '~~~\nPlease add tests.\n~~~',
  '```text\nHelp would be appreciated.\n```', 'Use `Please add tests` in your example.',
])('avoids false positives in %s', body => {
  expect(detectMaintainerGuidance(comment(body))).toEqual([])
})

it('keeps independent requirements together through unrelated comments', () => {
  const result = assess([
    comment('Please wait for assignment before submitting a PR, and include a regression test for mobile.'),
    comment('Please update the documentation.', 23), comment('Thanks!', 24),
  ])
  expect(result.teamGuidance.history.map(item => item.category)).toEqual([
    'ASSIGNMENT_REQUIRED', 'TESTS_REQUIRED', 'DOCUMENTATION_REQUIRED',
  ])
  expect(result.preparation).toHaveLength(2)
  expect(result.risk).toBe('LOW')
  expect(result.suggestedComment).toContain('assign it to me')
  expect(result.suggestedComment).toContain('tests to cover')
})

it('orders events and applies an explicit removal only to its own requirement', () => {
  const result = assess([comment(waiver, 25, 'Alex'), comment(assignment), comment('Please include tests.', 23)])
  const { history } = result.teamGuidance
  expect(history.map(item => item.status)).toEqual(['SUPERSEDED', 'ACTIVE', 'ACTIVE'])
  expect(history[2].removed).toBe(true)
  expect(result.suggestedComment).not.toContain('assign it to me')
  expect(result.preparation).toHaveLength(1)
})

it('does not require tests after a waiver', () => {
  const result = assess([comment('Please add tests.'), comment('Tests are not required.', 23)])
  expect(result.preparation).toEqual([])
  expect(result.suggestedComment).not.toContain('tests')
})

it('distinguishes contradictory authors from clear reopening', () => {
  const comments = [comment(paused), comment(welcome, 23, 'Bob')]
  const conflict = assess(comments)
  expect(conflict.teamGuidance.history.map(item => item.status)).toEqual(['CONFLICTING', 'CONFLICTING'])
  expect(conflict.suggestedComment).toContain('clarify')
  const reopened = assess([...comments, comment('We are now accepting contributions again.', 24, 'Chris')])
  expect(reopened.teamGuidance.history.map(item => item.status)).toEqual(['SUPERSEDED', 'SUPERSEDED', 'ACTIVE'])
  expect(reopened.recommendation).toContain('requesting assignment')
})

it('keeps disagreement about documentation visible even when the directive says update', () => {
  const result = assess([comment('Documentation is not required.'), comment('Please update the docs.', 23, 'Bob')])
  expect(result.teamGuidance.history.map(item => item.status)).toEqual(['CONFLICTING', 'CONFLICTING'])
})

it('does not treat a conditional label mention as a request for help', () => {
  const result = assess([comment('We do not (prospectively) assign issues. If ready, it will be marked Help Wanted.')])
  expect(result.teamGuidance.history).toMatchObject([{ removed: true, category: 'ASSIGNMENT_REQUIRED' }])
  expect(result.suggestedComment).not.toContain('assign it to me')
})

it('supports a same-author reopening without discarding independent requirements', () => {
  const result = assess([comment(paused), comment(discuss, 23), comment(welcome, 24)])
  expect(result.teamGuidance.history[0].status).toBe('SUPERSEDED')
  expect(result.suggestedComment).toContain('proposed approach')
})

it('treats stale instructions as historical and prompts verification', () => {
  const result = assess([comment(paused, 1)])
  expect(result.teamGuidance.history[0].status).toBe('HISTORICAL')
  expect(result.preparation.join(' ')).toContain('Verify')
  expect(result.suggestedComment).toBeNull()
})

it('preserves risk and competing evidence during a pause', () => {
  const result = assess([comment(paused)], { assignees: ['dev'] })
  expect(result.risk).toBe('HIGH')
  expect(result.reasonCode).toBe('ASSIGNED')
  expect(result.recommendation).toContain('Hold off')
  expect(result.suggestedComment).toBeNull()
})

it('respects closure, assignments and recent work even when invited', () => {
  const closed = assess([comment(welcome), comment(assignment)], { status: 'Closed' })
  expect(closed.suggestedComment).toBeNull()
  expect(closed.recommendation).toContain('resolution')
  expect(assess([comment(welcome)], { assignees: ['dev'] }).recommendation).toContain('Coordinate')
  expect(assess([comment(welcome), comment('I am working on this.', 24, 'dev')]).recommendation).toContain('collaboration')
})

it('checks existing work without inventing a risk signal', () => {
  const result = assess([comment('Someone is already working on this.')])
  expect(result.risk).toBe('LOW')
  expect(result.suggestedComment).toContain('ongoing')
})

it('withholds drafts when comments are incomplete', () => {
  const result = assess([comment(discuss)], { commentNotice: 'Truncated' })
  expect(result.teamGuidance.incomplete).toBe(true)
  expect(result.suggestedComment).toBeNull()
})
