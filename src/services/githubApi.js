import { parseIssueUrl } from '../utils/parseIssueUrl.js'

const api = 'https://api.github.com'
const pageLimit = 3

function failure(code, message) {
  return Object.assign(new Error(message), { code })
}

const text = value => typeof value === 'string' ? value : ''
const positiveId = value => Number.isSafeInteger(value) && value > 0
const timestamp = value => Number.isFinite(Date.parse(text(value))) ? value : null

function githubLink(value, origin = 'https://github.com') {
  try {
    const url = new URL(text(value))
    if (url.protocol === 'https:' && url.origin === origin && !url.username && !url.password) return url.href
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
  signal?.throwIfAborted()
  let response
  try {
    response = await fetch(url, { signal, headers: { Accept: 'application/vnd.github+json' } })
  } catch (error) {
    if (error.name === 'AbortError' || signal?.aborted) throw error
    throw failure('network', 'Couldn’t reach GitHub. Check your connection and retry.')
  }

  signal?.throwIfAborted()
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
    signal?.throwIfAborted()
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
      if (!Array.isArray(data) || data.some(item => !item || typeof item !== 'object' || Array.isArray(item))) {
        throw failure('invalidResponse', 'GitHub returned incomplete data.')
      }
      items.push(...data)
      if (!next) return { items, exhausted }
      if (exhausted) throw exhausted
      url = githubLink(next, api)
      // GitHub can replace the repository slug with a numeric ID after redirects.
      const path = url && new URL(url).pathname
      const suffix = endpoint.slice(endpoint.lastIndexOf('/issues/'))
      if (!path || !/^\/(?:repos\/[\w-]+\/[\w.-]+|repositories\/\d+)\/issues\/\d+\/(?:comments|timeline)$/.test(path)
        || !path.endsWith(suffix)) {
        throw failure('invalidResponse', 'GitHub returned an invalid pagination link.')
      }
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

function normalizeComment(comment, issueUrl) {
  const url = issueUrl + '#issuecomment-' + comment.id
  return {
    id: comment.id,
    username: text(comment.user?.login).trim() || 'Unknown',
    isBot: comment.user?.type === 'Bot',
    body: text(comment.body),
    createdAt: timestamp(comment.created_at),
    updatedAt: timestamp(comment.updated_at),
    url: githubLink(comment.html_url)?.toLowerCase() === url.toLowerCase() ? url : null,
    authorAssociation: text(comment.author_association) || null,
  }
}

function stateOf(item) {
  if (item.state === 'open') return 'Open'
  if (item.state === 'closed') return 'Closed'
  return 'Unknown'
}

function references(events) {
  const unique = new Map()
  let incomplete = false
  for (const event of events) {
    if (!text(event.event)) incomplete = true
    if (event.event !== 'cross-referenced') continue
    const source = event.source?.issue
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      incomplete = true
      continue
    }
    if (!source.pull_request) {
      if (!positiveId(source.number) || /\/pull\//.test(text(source.html_url))) incomplete = true
      continue
    }
    const pr = source.pull_request
    const url = [pr.html_url, source.html_url].map(value => githubLink(value))
      .find(link => link && /^https:\/\/github\.com\/[\w-]+\/[\w.-]+\/pull\/[1-9]\d*$/i.test(link)) ?? null
    const path = url && new URL(url).pathname.split('/')
    const repository = text(source.repository?.full_name) || text(source.repository_url).split('/repos/')[1]
      || path?.slice(1, 3).join('/')
    const number = source.number ?? Number(path?.[4])
    if (!repository || !/^[\w-]+\/[\w.-]+$/.test(repository) || !positiveId(number)) {
      incomplete = true
      continue
    }
    const key = repository.toLowerCase() + '#' + number
    const status = timestamp(pr.merged_at) || timestamp(source.merged_at) ? 'Merged' : stateOf(source)
    const previous = unique.get(key)
    if (previous) {
      if (previous.status !== status) incomplete = true
      if (status !== 'Open') continue
    }
    unique.set(key, {
      id: key, repository, number, status,
      url: url?.toLowerCase() === 'https://github.com/' + repository.toLowerCase() + '/pull/' + number ? url : null,
      title: text(source.title) || 'Untitled pull request',
      evidence: 'Referenced this issue in the GitHub timeline. Resolution is unconfirmed.',
    })
  }
  return { pullRequests: [...unique.values()], incomplete }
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
  if (!positiveId(data?.number) || String(data.number) !== number) {
    throw failure('invalidResponse', 'GitHub returned an unexpected issue. Please retry.')
  }
  let comments = { items: [] }
  if (data.comments !== 0) {
    comments = exhausted ? { items: [], notice: exhausted.message } : await pages(endpoint + '/comments', signal)
  }
  const limit = exhausted || comments.exhausted
  const timeline = limit ? { items: [], notice: limit.message } : await pages(endpoint + '/timeline', signal)
  const users = Array.isArray(data.assignees) ? data.assignees : [data.assignee]
  const assignees = users.map(user => text(user?.login).trim()).filter(Boolean)
  const knownEmpty = users.length === 0 || (data.assignees == null && data.assignee === null)
  const canonical = parseIssueUrl(data.html_url)
  const repo = text(data.repository_url).replace(/^https:\/\/api\.github\.com\/repos\//i, 'https://github.com/')
  const fallback = parseIssueUrl(repo + '/issues/' + number) ?? parsed
  const destination = canonical?.number === number ? canonical : fallback
  const fullName = destination.owner + '/' + destination.repository
  const url = 'https://github.com/' + fullName + '/issues/' + number
  const [repoOwner, repoName] = fullName.split('/')
  const unique = new Map()
  let malformed = false
  for (const item of comments.items) {
    if (!positiveId(item.id) || unique.has(item.id)) {
      malformed = true
      continue
    }
    if (item.body != null && typeof item.body !== 'string') malformed = true
    unique.set(item.id, normalizeComment(item, url))
  }
  const commentCount = Number.isSafeInteger(data.comments) && data.comments >= 0 ? data.comments : null
  const commentNotice = comments.notice || (malformed || unique.size !== commentCount ? 'Some comments are missing or inconsistent.' : null)
  const { pullRequests, incomplete } = references(timeline.items)
  const timelineNotice = timeline.notice || (incomplete ? 'Some timeline references were missing or inconsistent.' : null)

  return {
    isSample: false,
    owner: repoOwner, repoName, repository: fullName,
    number: data.number, title: text(data.title) || 'Untitled issue', description: text(data.body),
    status: stateOf(data),
    labels: Array.isArray(data.labels) ? data.labels.map(label => text(label) || text(label?.name)).filter(Boolean) : [],
    assignees,
    assignment: assignees.length ? assignees.map(name => '@' + name).join(', ') : knownEmpty ? 'Unassigned' : 'Unknown',
    createdAt: timestamp(data.created_at), updatedAt: timestamp(data.updated_at),
    url,
    retrievedAt: new Date().toISOString(),
    commentCount,
    comments: [...unique.values()],
    pullRequests,
    commentNotice,
    timelineNotice,
    partial: Boolean(commentNotice || timelineNotice),
    retryable: !limit && !timeline.exhausted && Boolean(comments.retryable || timeline.retryable),
  }
}
