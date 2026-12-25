const issuePattern = /^https:\/\/github\.com\/([a-z0-9-]{1,39})\/([a-z0-9_.-]{1,100})\/issues\/([1-9]\d*)\/?$/i

export function parseIssueUrl(input) {
  if (typeof input !== 'string') return null

  // Match the original path so a browser can't silently normalize extra segments.
  const [path] = input.trim().split(/[?#]/)
  const match = issuePattern.exec(path)
  if (!match) return null

  const [, owner, repository, number] = match
  if (/^-|--|-$/.test(owner) || repository === '.' || repository === '..') return null

  return { owner, repository, number }
}
