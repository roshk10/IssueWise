import { expect, it } from 'vitest'
import { createIssueSnapshot } from './createIssueSnapshot'
import { compareIssueSnapshots } from './compareIssueSnapshots'

const retrievedAt = '2026-12-26T00:00:00Z'
const issue = {
  repository: 'Team/Project', number: 17, status: 'Open', retrievedAt,
  assignees: [], comments: [], pullRequests: [], commentCount: 0,
}

function comment(body, id = 1, username = 'Sam') {
  return {
    id, username, body, createdAt: '2026-12-2' + id + 'T00:00:00Z',
    url: 'https://github.com/team/project/issues/17#issuecomment-' + id,
    authorAssociation: 'MEMBER',
  }
}

const offer = comment('I want to work on this')
const withdrawal = comment('Please unassign me', 2)
const renewed = comment('I will submit a PR', 3)
const pr = { repository: 'team/other', number: 9, status: 'Open', url: 'https://github.com/team/other/pull/9' }

function changes(before, after) {
  const current = { ...issue, ...after }
  return compareIssueSnapshots(createIssueSnapshot({ ...issue, ...before }), createIssueSnapshot(current), current)
}

it('keeps only lightweight serializable comparison data', () => {
  const snapshot = createIssueSnapshot({ ...issue, comments: [offer], description: 'private detail', token: 'secret' })
  expect(snapshot.key).toBe('team/project#17')
  expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot)
  expect(JSON.stringify(snapshot)).not.toMatch(/private detail|secret|I want to work|https:/)
})

it.each([
  ['Open', 'Closed', 'Issue closed'], ['Closed', 'Open', 'Issue reopened'],
])('prioritizes status from %s to %s', (before, after, title) => {
  expect(changes({ status: before }, { status: after })[0]).toMatchObject({ title, before, after })
})

it.each([
  [[], ['Ada'], 'Unassigned', '@ada'],
  [['Ada'], [], '@ada', 'Unassigned'],
  [['Ada'], ['Bob'], '@ada', '@bob'],
])('detects assignment transitions %j → %j', (oldNames, names, before, after) => {
  const diff = changes({ assignees: oldNames }, { assignees: names })
  expect(diff[0]).toMatchObject({ code: 'ASSIGNMENT', before, after })
  if (!oldNames.length || !names.length) expect(diff.map(item => item.code)).toContain('AVAILABILITY')
})

it.each([
  [[], [offer], 'Interested'],
  [[offer], [offer, withdrawal], 'Withdrew'],
  [[withdrawal], [withdrawal, renewed], 'Interested'],
  [[offer], [offer, comment('I am working on this', 2)], 'Reported work in progress'],
  [[], [comment('I submitted a PR')], 'Reported PR submission (unverified)'],
  [[], [comment('Please assign me')], 'Requested assignment'],
])('compares the latest contributor state %#', (before, after, expected) => {
  const diff = changes({ comments: before }, { comments: after })
  expect(diff.find(item => item.code === 'INTENT')).toMatchObject({ after: expected, url: after.at(-1).url })
})

it('reports no standalone withdrawal when comments disappear or an older statement resurfaces', () => {
  for (const comments of [[], [withdrawal]]) {
    const diff = changes({ comments: [withdrawal, renewed] }, { comments })
    expect(diff.some(item => item.code === 'INTENT')).toBe(false)
  }
})

it('deduplicates states across repeated statements and normalized names', () => {
  expect(changes({ comments: [offer] }, { comments: [offer, comment(offer.body, 2, 'SAM')] })).toEqual([])
})

it.each([['Open', 'Closed'], ['Open', 'Merged'], ['Closed', 'Open']])('reports verified PR transitions %s to %s', (before, after) => {
  const diff = changes({ pullRequests: [{ ...pr, status: before }] }, { pullRequests: [{ ...pr, status: after }] })
  expect(diff.find(item => item.code === 'PR')).toMatchObject({ before, after, url: pr.url })
})

it('distinguishes same-number PRs across repositories and ignores missing references', () => {
  const diff = changes({ pullRequests: [pr] }, { pullRequests: [{ ...pr, repository: 'new/repo' }] })
  expect(diff.filter(item => item.code === 'PR')).toMatchObject([{ title: 'New PR reference · new/repo#9' }])
  expect(changes({ pullRequests: [pr] }, {}).some(item => item.code === 'PR')).toBe(false)
})

it('reports both supersession and the explicit reversal', () => {
  const rule = comment('Please wait until you are assigned.')
  const reversal = comment('You do not need to wait for assignment.', 2)
  const diff = changes({ comments: [rule] }, { comments: [rule, reversal] })
  expect(diff.filter(item => item.code === 'GUIDANCE')).toMatchObject([
    { after: 'SUPERSEDED' }, { title: expect.stringContaining('waived'), url: reversal.url },
  ])
})

it('detects a new pause and contradictory team guidance', () => {
  const pause = comment('Please hold off on working on this issue.')
  expect(changes({}, { comments: [pause] })[0]).toMatchObject({ code: 'GUIDANCE', after: 'ACTIVE' })
  const diff = changes({ comments: [pause] }, { comments: [pause, comment('Contributions are welcome.', 2, 'Bob')] })
  expect(diff.some(change => change.after === 'CONFLICTING')).toBe(true)
})

it('reports assessment increases and decreases alongside actual recommendations', () => {
  const high = { assignees: ['ada'] }
  const up = changes({}, high)
  expect(up.find(item => item.code === 'RISK')).toMatchObject({ before: 'LOW', after: 'HIGH' })
  expect(up.find(item => item.code === 'RECOMMENDATION')).toMatchObject({
    before: 'Consider requesting assignment.', after: 'Coordinate with the assignee or maintainer.',
  })
  expect(changes(high, {}).find(item => item.code === 'RISK').after).toBe('LOW')
})

it.each([[2, 5, '+3'], [5, 3, '-2']])('reports net count %i to %i', (before, after, delta) => {
  const comments = Array.from({ length: 5 }, (_, i) => comment('Thanks', i + 1))
  const diff = changes({ commentCount: before, comments }, { commentCount: after, comments })
  expect(diff).toMatchObject([{ code: 'COMMENTS', before, after, title: expect.stringContaining(delta) }])
})

it('ignores ordering, retrieval time and casing', () => {
  const comments = [offer, comment('Please add tests.', 2, 'dev')]
  const pullRequests = [pr, { ...pr, number: 10 }]
  expect(changes({ comments, pullRequests, assignees: ['A', 'B'] }, {
    repository: 'TEAM/PROJECT', comments: [...comments].reverse(), pullRequests: [...pullRequests].reverse(),
    assignees: ['b', 'a'], retrievedAt: '2026-12-26T01:00:00Z',
  })).toEqual([])
})

it('separates freshness reassessment from a posted event', () => {
  const diff = changes({ comments: [offer] }, { comments: [offer], retrievedAt: '2027-01-26T00:00:00Z' })
  expect(diff.map(item => item.code)).toEqual(['RISK', 'RECOMMENDATION'])
  expect(diff.every(item => item.title.startsWith('Time-based reassessment'))).toBe(true)
})

it('uses stable IDs when two contributor or guidance events share a timestamp', () => {
  const comments = [offer, withdrawal, comment('Please add tests.', 3), comment('Tests are not required.', 4)]
    .map(item => ({ ...item, createdAt: offer.createdAt }))
  expect(changes({ comments }, { comments: [...comments].reverse() })).toEqual([])
})

it('labels an aging pause as a reassessment without reporting a new instruction', () => {
  const comments = [comment('Please hold off on working on this issue.')]
  const diff = changes({ comments }, { comments, retrievedAt: '2027-01-26T00:00:00Z' })
  expect(diff).toMatchObject([{ code: 'RECOMMENDATION', title: expect.stringContaining('Time-based') }])
})

it('does not compare across repositories, issues, or incomplete baselines', () => {
  for (const fields of [{ repository: 'team/another' }, { number: 18 }, { partial: true }, { timelineNotice: 'Missing' }]) {
    expect(changes({}, { ...fields, assignees: ['dev'] })).toEqual([])
  }
})
