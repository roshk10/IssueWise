import { describe, expect, it } from 'vitest'
import { assessConflictRisk } from './assessConflictRisk'

const retrievedAt = '2026-12-26T12:00:00Z'
const url = 'https://github.com/example/demo/issues/42'

function comment(body, days = 1, username = 'Sam') {
  const createdAt = new Date(Date.parse(retrievedAt) - days * 86400000).toISOString()
  return { id: days, username, body, createdAt, url: url + '#issuecomment-' + days }
}

function assess(fields = {}) {
  return assessConflictRisk({
    status: 'Open', assignees: [], comments: [], pullRequests: [], partial: false,
    retrievedAt, url, ...fields,
  })
}

const working = comment('I am working on this.')
const interested = comment('I would like to work on this.', 3)
const withdrawn = comment('Please unassign me.', 2)
const openPR = { number: 12, repository: 'other/project', status: 'Open', url: 'https://github.com/other/project/pull/12' }

describe('priority and official assignment', () => {
  it('does not override official assignment when the same contributor withdraws', () => {
    const result = assess({ assignees: ['sam'], comments: [withdrawn, interested] })
    expect(result).toMatchObject({ risk: 'HIGH', reasonCode: 'ASSIGNED', contributors: ['sam'] })
    expect(result.suggestedComment).toContain('collaboration')
  })

  it.each([
    {}, { assignees: ['Sam'] }, { comments: [working] },
    { partial: true, assignees: ['Lee'], comments: [working], pullRequests: [openPR] },
  ])('closure overrides %j', fields => {
    const result = assess({ status: 'Closed', ...fields })
    expect(result).toMatchObject({ availability: 'CLOSED', risk: 'UNAVAILABLE', reasonCode: 'CLOSED', suggestedComment: null })
    expect(result.recommendation).toContain('another open issue')
  })

  it('offers help when an assignee exists', () => {
    const result = assess({ assignees: ['Sam'] })
    expect(result).toMatchObject({ risk: 'HIGH', availability: 'ASSIGNED', reasonCode: 'ASSIGNED' })
    expect(result.suggestedComment).toContain('collaboration')
    expect(result.evidence[0]).toMatchObject({ source: 'issue', url })
  })

  it('preserves an official bot assignment without counting a human contributor', () => {
    const result = assess({ assignees: ['helper[bot]'] })
    expect(result).toMatchObject({ risk: 'HIGH', contributors: [], availability: 'ASSIGNED' })
  })

  it('counts each assignee once and keeps independent evidence', () => {
    const result = assess({ assignees: ['sam', 'Lee'], comments: [interested, working], pullRequests: [openPR] })
    expect(result.reasonCode).toBe('ASSIGNED')
    expect(result.contributors).toEqual(['sam', 'Lee'])
    expect(result.primaryReason).toContain('@sam, @Lee')
    expect(result.evidence.map(item => item.code)).toEqual(['ASSIGNED', 'OPEN_PR'])
  })
})

describe('latest meaningful intent', () => {
  it.each([
    ['I am working on this', 1, 'HIGH', 'RECENT_IN_PROGRESS', 'testing'],
    ['I submitted a PR', 7, 'HIGH', 'RECENT_PR_SUBMITTED', 'reported pull request'],
    ['I will submit a PR', 2, 'MEDIUM', 'RECENT_INTERESTED', 'still available'],
    ['Please assign me', 4, 'MEDIUM', 'RECENT_ASSIGNMENT_REQUESTED', 'still available'],
    ['I am working on this', 8, 'MEDIUM', 'AGING_COMMITMENT', 'ongoing'],
    ['I submitted a PR', 21, 'MEDIUM', 'AGING_COMMITMENT', 'ongoing'],
    ['I am working on this', 22, 'LOW', 'STALE_COMMITMENT', 'ongoing'],
  ])('%s at %i days', (body, days, risk, reasonCode, draft) => {
    const signal = comment(body, days)
    const result = assess({ comments: [signal] })
    expect(result).toMatchObject({ risk, reasonCode, availability: 'UNASSIGNED' })
    expect(result.suggestedComment).toContain(draft)
    expect(result.evidence[0]).toMatchObject({ source: 'comment', url: signal.url, timestamp: signal.createdAt })
    if (body === 'I submitted a PR') expect(result.primaryReason).toContain('unverified')
  })

  it('withdrawal removes prior interest', () => {
    const result = assess({ comments: [withdrawn, interested] })
    expect(result.risk).toBe('LOW')
    expect(result.evidence.map(item => item.code)).toEqual(['NO_COMPETITION', 'WITHDRAWN'])
  })

  it('renewed interest supersedes withdrawal without double counting', () => {
    const result = assess({ comments: [comment('I will work on this', 1, 'SAM'), withdrawn, interested] })
    expect(result.risk).toBe('MEDIUM')
    expect(result.contributors).toEqual(['SAM'])
    expect(result.evidence).toHaveLength(1)
  })

  it.each([
    [], [comment('Is anyone working on this?')], [comment('Thanks for the update')],
    [{ ...working, isBot: true }], [comment('Please assign me', 2, 'helper[bot]')],
  ].map(comments => ({ comments })))('ignores non-competing activity $comments', ({ comments }) => {
    const result = assess({ comments })
    expect(result).toMatchObject({ risk: 'LOW', contributors: [], reasonCode: 'NO_COMPETITION' })
    expect(result.suggestedComment).toContain('assign it to me')
  })
})

describe('PR references and uncertainty', () => {
  it('recommends review without assuming resolution', () => {
    const result = assess({ pullRequests: [openPR], comments: [interested] })
    expect(result).toMatchObject({ risk: 'MEDIUM', reasonCode: 'OPEN_PR' })
    expect(result.evidence[0].url).toBe(openPR.url)
    expect(result.suggestedComment).toContain('Does the referenced pull request cover')
    expect(JSON.parse(JSON.stringify(result))).toEqual(result)
  })

  it.each(['Closed', 'Merged'])('ignores %s PRs', status => {
    expect(assess({ pullRequests: [{ status }] }).risk).toBe('LOW')
  })

  it.each([
    { partial: true }, { timelineNotice: 'Truncated' }, { commentNotice: 'Failed' },
    { status: 'Unknown' }, { status: null }, { assignees: null }, { assignees: [null] },
    { assignment: 'Unknown' }, { comments: null }, { comments: [null] }, { commentCount: 1 },
    { pullRequests: null }, { pullRequests: [{ status: 'Unknown' }] }, { pullRequests: [null] },
    { comments: [working], retrievedAt: 'invalid' },
  ])('avoids LOW when information is missing: %j', fields => {
    expect(assess(fields)).toMatchObject({ risk: 'UNCERTAIN', suggestedComment: null, completeness: { complete: false } })
  })

  it('handles missing input', () => {
    expect(assessConflictRisk(null)).toMatchObject({ risk: 'UNCERTAIN', availability: 'UNKNOWN' })
  })

  it.each([
    [{ comments: [working, comment('Please assign me', 3, 'Lee')], pullRequests: [openPR] }, 'HIGH'],
    [{ comments: [interested] }, 'MEDIUM'],
    [{ assignees: ['Lee'] }, 'HIGH'],
    [{ pullRequests: [openPR, { status: 'Unknown' }] }, 'MEDIUM'],
  ])('retains stronger evidence with partial data: %j', (fields, risk) => {
    const result = assess({ ...fields, commentNotice: 'Incomplete' })
    expect(result).toMatchObject({ risk, completeness: { complete: false }, suggestedComment: null })
    expect(result.completeness.gaps).toContain('COMMENTS_INCOMPLETE')
  })
})
