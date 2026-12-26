import { parseIssueUrl } from '../utils/parseIssueUrl.js'

const api = 'https://api.github.com'
const pageLimit = 3

function failure(code, message) {
  return Object.assign(new Error(message), { code })
}

function githubLink(value, origin = 'https://github.com') {
  try {
    const url = new URL(value)
    if (url.origin === origin && !url.username && !url.password) return url.href
  } catch {
    // Missing or malformed links are omitted.
  }
  return null
}

function rateLimit(headers) {
  const delay = Number(headers.get('retry-after'))
  const reset = Number(headers.get('x-ratelimit-reset'))
  const retryAt = delay > 0 ? Date.now() + delay * 1000 : reset * 1000
  const when = retryAt > Date.now() ? 'after ' + new Date(retryAt).toLocaleString() : 'in a few minutes'
  return failure('rateLimit', 'GitHub rate limit reached. Try again ' + when + '.')
}

async function request(url, signal) {
  let response
  try {
    response = await fetch(url, { signal, headers: { Accept: 'application/vnd.github+json' } })
  } catch (error) {
    if (error.name === 'AbortError' || signal?.aborted) throw error
    throw failure('network', 'Couldn’t reach GitHub. Check your connection and retry.')
  }

  const { status, headers } = response
  if (status === 403) {
    const body = await response.json().catch(() => null)
    signal?.throwIfAborted()
    if (headers.get('x-ratelimit-remaining') === '0' || headers.has('retry-after')
      || /rate limit|abuse detection/i.test(body?.message)) {
      throw rateLimit(headers)
    }
    throw failure('missing', 'GitHub denied access. Check that the issue is public.')
  }
  if (status === 429) throw rateLimit(headers)
  if (status === 404 || status === 410 || status === 401) {
    throw failure('missing', 'GitHub couldn’t find this resource or it isn’t public.')
  }
  if (!response.ok) throw failure('server', 'GitHub returned HTTP ' + status + '. Please retry later.')

  try {
    const data = await response.json()
    const next = headers.get('link')?.match(/<([^>]+)>;\s*rel="next"/i)?.[1]
    return { data, next, exhausted: headers.get('x-ratelimit-remaining') === '0' && rateLimit(headers) }
  } catch (error) {
    if (error.name === 'AbortError' || signal?.aborted) throw error
    throw failure('invalidResponse', 'GitHub returned unreadable data. Please retry.')
  }
}

async function pages(endpoint, signal) {
  const items = []
  let url = endpoint + '?per_page=100'
  try {
    for (let page = 1; page <= pageLimit; page++) {
      const { data, next, exhausted } = await request(url, signal)
      if (!Array.isArray(data) || data.some(item => !item || typeof item !== 'object')) {
        throw failure('invalidResponse', 'GitHub returned incomplete data.')
      }
      items.push(...data)
      if (!next) return { items, exhausted }
      if (exhausted) throw exhausted
      url = githubLink(next, api)
      if (!url) throw failure('invalidResponse', 'GitHub returned an invalid pagination link.')
    }
    return { items, notice: 'Only the first three pages were retrieved.' }
  } catch (error) {
    if (error.name === 'AbortError' || signal?.aborted) throw error
    return {
      items,
      notice: error.message,
      exhausted: error.code === 'rateLimit' && error,
      retryable: ['server', 'network', 'invalidResponse'].includes(error.code),
    }
  }
}

function normalizeComment(comment) {
  return {
    id: comment.id,
    username: comment.user?.login ?? 'Unknown',
    isBot: comment.user?.type === 'Bot',
    body: comment.body ?? '',
    createdAt: comment.created_at ?? null,
    updatedAt: comment.updated_at ?? null,
    url: githubLink(comment.html_url),
    authorAssociation: comment.author_association ?? null,
  }
}

function stateOf(item) {
  if (item.state === 'open') return 'Open'
  if (item.state === 'closed') return 'Closed'
  return 'Unknown'
}

function references(events) {
  const unique = new Map()
  for (const event of events) {
    const source = event.source?.issue
    if (event.event !== 'cross-referenced' || !source?.pull_request) continue
    const pr = source.pull_request
    const url = githubLink(pr.html_url) ?? githubLink(source.html_url)
    const path = url && new URL(url).pathname.split('/')
    const repository = source.repository?.full_name ?? source.repository_url?.split('/repos/')[1]
      ?? (path ? path.slice(1, 3).join('/') : null)
    const number = source.number ?? path?.[4]
    const key = repository && number ? repository.toLowerCase() + '#' + number : source.node_id ?? source.id ?? url
    if (!key || unique.has(key)) continue
    unique.set(key, {
      id: key, repository, number, url,
      title: source.title ?? 'Untitled pull request',
      status: pr.merged_at || source.merged_at ? 'Merged' : stateOf(source),
      evidence: 'Referenced this issue in the GitHub timeline. Resolution is unconfirmed.',
    })
  }
  return [...unique.values()]
}

export async function fetchIssue(input, signal) {
  const parsed = parseIssueUrl(input)
  if (!parsed) throw failure('invalid', 'Use an HTTPS issue link like https://github.com/owner/repo/issues/123.')
  const { owner, repository, number } = parsed
  const endpoint = api + '/repos/' + owner + '/' + repository + '/issues/' + number
  const { data, exhausted } = await request(endpoint, signal)
  if (data && typeof data === 'object' && 'pull_request' in data) {
    throw failure('invalid', 'This is a pull request. Paste a GitHub issue URL instead.')
  }
  if (!data || String(data.number) !== number) {
    throw failure('invalidResponse', 'GitHub returned an unexpected issue. Please retry.')
  }
  let comments = { items: [] }
  if (data.comments !== 0) {
    comments = exhausted ? { items: [], notice: exhausted.message } : await pages(endpoint + '/comments', signal)
  }
  const limit = exhausted || comments.exhausted
  const timeline = limit ? { items: [], notice: limit.message } : await pages(endpoint + '/timeline', signal)
  const users = data.assignees ?? [data.assignee]
  const assignees = users.map(user => user?.login).filter(Boolean)
  const knownEmpty = data.assignees?.length === 0 || (!data.assignees && data.assignee === null)
  const canonical = parseIssueUrl(data.html_url) ?? parsed
  const fullName = data.repository_url?.split('/repos/')[1] ?? canonical.owner + '/' + canonical.repository
  const [repoOwner, repoName] = fullName.split('/')
  const commentNotice = comments.notice || (comments.items.length < data.comments ? 'Some comments are missing.' : null)

  return {
    isSample: false,
    owner: repoOwner, repoName, repository: fullName,
    number: data.number, title: data.title ?? 'Untitled issue', description: data.body ?? '',
    status: stateOf(data),
    labels: (data.labels ?? []).map(label => typeof label === 'string' ? label : label?.name).filter(Boolean),
    assignees,
    assignment: assignees.length ? assignees.map(name => '@' + name).join(', ') : knownEmpty ? 'Unassigned' : 'Unknown',
    createdAt: data.created_at ?? null, updatedAt: data.updated_at ?? null,
    url: githubLink(data.html_url) ?? input.trim().split(/[?#]/)[0],
    retrievedAt: new Date().toISOString(),
    commentCount: data.comments ?? null,
    comments: comments.items.map(normalizeComment),
    pullRequests: references(timeline.items),
    commentNotice,
    timelineNotice: timeline.notice ?? null,
    partial: Boolean(commentNotice || timeline.notice),
    retryable: !limit && !timeline.exhausted && Boolean(comments.retryable || timeline.retryable),
  }
}
