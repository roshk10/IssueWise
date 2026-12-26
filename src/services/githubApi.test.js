import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fetchIssue } from './githubApi'
import { assessConflictRisk } from '../utils/assessConflictRisk'

const url = 'https://github.com/example/project/issues/42'
const api = 'https://api.github.com/repos/example/project/issues/42'
const issue = { number: 42, title: 'Fix layout', state: 'open', comments: 1, html_url: url, assignees: [] }
const comment = { id: 11, body: '  Original **text**\n', user: { login: 'dev' }, author_association: 'MEMBER',
  created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-02T00:00:00Z', html_url: url + '#issuecomment-11' }
const fetchMock = vi.fn()

it('keeps an open reference visible and warns about conflicting duplicates', async () => {
  const cross = state => ({ event: 'cross-referenced', source: { issue: {
    state, number: 3, pull_request: {}, html_url: 'https://github.com/example/project/pull/3',
  } } })
  respond({ ...issue, comments: 0 })
  respond([cross('closed'), cross('open')])
  expect(await fetchIssue(url)).toMatchObject({ partial: true, pullRequests: [{ status: 'Open' }] })
})

it('supports GitHub numeric repository links but rejects an unrelated issue path', async () => {
  const link = path => ({ Link: '<https://api.github.com/repositories/34/issues/' + path + '?page=2>; rel="next"' })
  respond({ ...issue, comments: 0 })
  respond([], 200, link('42/timeline'))
  respond([], 200, link('43/timeline'))
  expect((await fetchIssue(url)).timelineNotice).toMatch(/pagination/)
  expect(fetchMock).toHaveBeenCalledTimes(3)
})

it('does not silently convert missing comment bodies to complete evidence', async () => {
  respond(issue)
  respond([{ ...comment, body: null }])
  respond([])
  const result = assessConflictRisk(await fetchIssue(url))
  expect(result).toMatchObject({ risk: 'UNCERTAIN', suggestedComment: null })
  expect(result.completeness.gaps).toContain('COMMENTS_INCOMPLETE')
})

function respond(body, status = 200, headers = {}) {
  fetchMock.mockResolvedValueOnce(Response.json(body, { status, headers }))
}

function nextPage(endpoint, page) {
  return { Link: '<' + api + '/' + endpoint + '?per_page=100&page=' + page + '>; rel="next"' }
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

it('flags overlapping pages instead of counting repeated comments as complete', async () => {
  respond({ ...issue, comments: 2 })
  respond([comment], 200, nextPage('comments', 2))
  respond([comment])
  respond([])
  const result = await fetchIssue(url)
  expect(result.comments).toHaveLength(1)
  expect(result.commentNotice).toBeTruthy()
  expect(result.partial).toBe(true)
})

it('does not silently drop inaccessible references or unidentified PRs', async () => {
  respond({ ...issue, comments: 0 })
  respond([{ event: 'cross-referenced' }, { event: 'cross-referenced', source: { issue: { pull_request: {} } } }])
  expect(await fetchIssue(url)).toMatchObject({ partial: true, timelineNotice: expect.any(String) })
})

it('keeps unsafe fields and off-target links out of dashboard props', async () => {
  respond({ ...issue, html_url: 'https://github.com/settings', title: {}, labels: [{ name: {} }], assignees: {} })
  respond([{ ...comment, body: {}, user: { login: {} }, html_url: 'blob:' + comment.html_url }])
  respond([])
  expect(await fetchIssue(url)).toMatchObject({
    url, title: 'Untitled issue', labels: [], assignment: 'Unknown', partial: true,
    comments: [{ username: 'Unknown', body: '', url: null }],
  })
})

it('stops after cancellation even when the transport resolves successfully', async () => {
  const controller = new AbortController()
  respond(issue)
  respond([comment])
  respond([])
  const pending = fetchIssue(url, controller.signal)
  controller.abort()
  await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('rejects pagination to a different resource on the API host', async () => {
  respond({ ...issue, comments: 0 })
  respond([], 200, nextPage('comments', 2))
  respond([])
  expect((await fetchIssue(url)).timelineNotice).toBeTruthy()
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('fetches the issue first and preserves original comment text and metadata', async () => {
  respond({ ...issue, labels: ['css', { name: 'bug' }], assignees: [{ login: 'one' }, { login: 'two' }] })
  respond([comment])
  respond([])
  const result = await fetchIssue('  ' + url + '?x=1#test ')
  expect(fetchMock.mock.calls.map(([path]) => path)).toEqual([api, api + '/comments?per_page=100', api + '/timeline?per_page=100'])
  expect(fetchMock.mock.calls[0][1].headers.Accept).toBe('application/vnd.github+json')
  expect(result).toMatchObject({
    repository: 'example/project', title: issue.title, number: 42, status: 'Open', partial: false,
    url, labels: ['css', 'bug'], assignees: ['one', 'two'], assignment: '@one, @two',
    comments: [{ id: 11, username: 'dev', body: comment.body, authorAssociation: 'MEMBER',
      url: comment.html_url, createdAt: comment.created_at, updatedAt: comment.updated_at }],
  })
})

it('uses the canonical repository after a redirect even without repository_url', async () => {
  respond({ ...issue, comments: 0, html_url: 'https://github.com/new-org/project/issues/42' })
  respond([])
  expect((await fetchIssue(url)).repository).toBe('new-org/project')
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('skips empty comments on closed issues and handles nullable fields', async () => {
  respond({ ...issue, comments: 0, state: 'closed', body: null, labels: null, assignees: null })
  respond([])
  expect(await fetchIssue(url)).toMatchObject({ status: 'Closed', comments: [], labels: [], description: '', partial: false })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('rejects invalid links before fetching', async () => {
  await expect(fetchIssue('https://github.com/example/project/pull/42')).rejects.toMatchObject({ code: 'invalid' })
  expect(fetchMock).not.toHaveBeenCalled()
})

it('rejects PRs before requesting comments or timeline', async () => {
  respond({ ...issue, pull_request: null })
  await expect(fetchIssue(url)).rejects.toThrow(/pull request/)
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('follows comment pagination and handles deleted users', async () => {
  respond({ ...issue, comments: 2 })
  respond([comment], 200, nextPage('comments', 2))
  respond([{ id: 12, user: null, body: null }])
  respond([])
  const result = await fetchIssue(url)
  expect(result.comments[1]).toMatchObject({ id: 12, username: 'Unknown', body: '' })
  expect(result.partial).toBe(false)
})

it.each(['comments', 'timeline'])('marks %s incomplete at the three-page limit', async endpoint => {
  respond(issue)
  if (endpoint === 'timeline') respond([comment])
  for (let i = 1; i <= 3; i++) respond([{ ...comment, id: i }], 200, nextPage(endpoint, i + 1))
  if (endpoint === 'comments') respond([])
  const result = await fetchIssue(url)
  expect(result.partial).toBe(true)
  expect(result.commentNotice || result.timelineNotice).toMatch(/three pages/)
  expect(fetchMock).toHaveBeenCalledTimes(5)
})

it('preserves retrieved pages on later failures and flags missing timeline', async () => {
  respond(issue)
  respond([comment], 200, nextPage('comments', 2))
  respond({}, 502)
  fetchMock.mockRejectedValueOnce(new TypeError('offline'))
  const result = await fetchIssue(url)
  expect(result.comments).toHaveLength(1)
  expect(result.commentNotice).toContain('502')
  expect(result.timelineNotice).toContain('connection')
  expect(result.partial).toBe(true)
})

it('deduplicates PRs across pages and keeps same-number PRs in other repositories', async () => {
  const pr = { number: 1, title: 'Fix', state: 'open', pull_request: {}, html_url: 'https://github.com/other/lib/pull/1' }
  const cross = source => ({ event: 'cross-referenced', source: { issue: source } })
  respond(issue)
  respond([comment])
  respond([cross(issue), cross(pr), { event: 'mentioned' }], 200, nextPage('timeline', 2))
  respond([cross(pr), cross({ ...pr, html_url: 'https://github.com/example/project/pull/1', state: null })])
  expect((await fetchIssue(url)).pullRequests).toMatchObject([
    { repository: 'other/lib', status: 'Open', number: 1, title: 'Fix', url: pr.html_url },
    { repository: 'example/project', status: 'Unknown' },
  ])
})

it.each([[404, 'missing'], [403, 'rateLimit'], [429, 'rateLimit']])('handles HTTP %i without retries', async (status, code) => {
  respond({}, status, { 'retry-after': '60' })
  await expect(fetchIssue(url)).rejects.toMatchObject({ code })
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('stops after a secondary rate limit and reports both incomplete endpoints', async () => {
  respond(issue)
  respond({ message: 'secondary rate limit' }, 403)
  const result = await fetchIssue(url)
  expect(result.commentNotice).toContain('rate limit')
  expect(result.timelineNotice).toContain('rate limit')
  expect(fetchMock).toHaveBeenCalledTimes(2)
})

it('distinguishes access restrictions from rate limits', async () => {
  respond({ message: 'Forbidden' }, 403)
  await expect(fetchIssue(url)).rejects.toMatchObject({ code: 'missing' })
})

it('keeps issue details when the primary quota is exhausted', async () => {
  respond(issue, 200, { 'x-ratelimit-remaining': '0' })
  const result = await fetchIssue(url)
  expect(result).toMatchObject({ title: issue.title, partial: true, retryable: false })
  expect(result.timelineNotice).toContain('rate limit')
  expect(fetchMock).toHaveBeenCalledTimes(1)
})

it('reports a network error', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('offline'))
  await expect(fetchIssue(url)).rejects.toMatchObject({ code: 'network' })
})

it('propagates cancellation during pagination instead of returning partial data', async () => {
  const controller = new AbortController()
  respond(issue)
  fetchMock.mockImplementationOnce((path, { signal }) => {
    controller.abort()
    signal.throwIfAborted()
  })
  await expect(fetchIssue(url, controller.signal)).rejects.toMatchObject({ name: 'AbortError' })
  expect(fetchMock).toHaveBeenCalledTimes(2)
})
