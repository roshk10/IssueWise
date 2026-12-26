import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { analyzeIssue } from '../utils/createIssueSnapshot'
import { sampleIssue } from '../data/sampleIssue'
import AnalysisDashboard from './AnalysisDashboard'
import IssueDescription from './IssueDescription'

const issue = {
  repository: 'example/project', number: 1, title: 'Improve navigation',
  assignment: 'Unassigned', status: 'Open', assignees: [], comments: [], pullRequests: [],
  labels: ['level: medium', 'area: frontend', 'type: feature'], retrievedAt: '2026-12-26T12:00:00Z',
}

function dashboard(fields = {}) {
  const input = { ...issue, ...fields }
  const result = { ...analyzeIssue(input), visit: { saved: true, changes: [] } }
  return renderToStaticMarkup(<AnalysisDashboard issue={input} result={result} selectedSkills={[]} />)
}

function comment(body, id = 1) {
  return { id, body, username: 'sam', authorAssociation: 'MEMBER', createdAt: '2026-12-25T08:00:00Z' }
}

it('keeps the decision above history and makes supporting details reachable', () => {
  const html = dashboard()
  const sections = ['Analysis summary', 'Recommended next action', 'Since your last visit',
    'Repository Team Guidance', 'Contributor intent timeline', 'Related pull requests',
    'Skill gap analysis', 'Suggested contributor comment', 'Details and evidence', 'Issue description']
  let previous = -1
  for (const section of sections) {
    const position = html.indexOf(section)
    expect(position).toBeGreaterThan(previous)
    previous = position
  }
  for (const id of ['issue-description', 'risk-evidence']) {
    expect(html).toContain('aria-controls="' + id + '"')
    expect(html).toContain('<details id="' + id + '"')
  }
  expect(html).toContain('The repository label indicates medium difficulty.')
  expect(html).toContain('No supported technologies')
  expect(html).not.toContain('<progress')
})

it.each([
  [{}, 'Next step', 'text-accent'],
  [{ comments: [comment('Please wait for assignment.')] }, 'Check first', 'text-amber-300'],
  [{ comments: [comment('Please hold off on working on this.')] }, 'Contributions paused', 'text-rose-300'],
  [{ comments: [comment('I am working on this.')] }, 'Competing activity', 'text-rose-300'],
  [{ status: 'Closed' }, 'Issue closed', 'text-violet-300'],
  [{ comments: [comment('Please assign me.')] }, 'Check first', 'text-amber-300'],
  [{ pullRequests: [{ number: 3, repository: 'org/project', id: 3, status: 'Open' }] }, 'Check first', 'text-amber-300'],
  [{ partial: true }, 'More information needed', 'text-slate-300'],
])('styles the recommended action for %j', (fields, label, color) => {
  const panel = dashboard(fields).split('aria-label="Recommended next action"')[1].split('</section>')[0]
  expect(panel).toContain(color)
  expect(panel).toContain(label)
  expect(panel).toContain('<svg')
})

it('keeps the demo advisory and its skill progress accessible', () => {
  const html = renderToStaticMarkup(<AnalysisDashboard issue={sampleIssue} selectedSkills={['css']} />)
  expect(html).toContain('Check first')
  expect(html).toContain('text-amber-300')
  expect(html).toMatch(/<progress [^>]*value="25"/)
  expect(html).not.toContain('Read description')
})

it('keeps all signals in a long discussion and exposes the summary first', () => {
  const comments = Array.from({ length: 7 }, (_, i) => comment('I am working on this.', i + 1))
  const html = dashboard({ comments })
  expect(html).toMatch(/Work in progress.*Contributor states and timeline \(7 signals\).*Latest intent by contributor/)
  expect(html.match(/<blockquote/g)?.length).toBeGreaterThanOrEqual(7)
})

it('formats the issue template without opening the disclosure or executing HTML', () => {
  const description = [
    '### Problem', 'Use `app.ts`', '', '- First', '- Second', '### What to build',
    '1. Test', '2. Fix', '_No response_', '```html', '<script>bad()</script>', '```',
    '<img src="https://example.com/tracker">', '![external](https://example.com/image)',
  ].join('\n')
  const html = renderToStaticMarkup(<IssueDescription description={description} />)
  expect(html).not.toMatch(/<details[^>]* open|<script|<img|<iframe/)
  expect(html).toMatch(/<h4[^>]*>Problem<\/h4>.*<code[^>]*>app.ts<\/code>/)
  expect(html).toMatch(/<ul[^>]*><li>First<\/li><li>Second<\/li>/)
  expect(html).toContain('<ol ')
  expect(html).toMatch(/<em[^>]*>No response<\/em>/)
  expect(html).toContain('<code>&lt;script&gt;bad()&lt;/script&gt;</code>')
})

it('preserves indentation in an unclosed tilde fence and wraps long lines', () => {
  const description = '~~~js\n  ' + 'x'.repeat(500)
  const html = renderToStaticMarkup(<IssueDescription description={description} />)
  expect(html).toContain('whitespace-pre-wrap wrap-anywhere')
  expect(html).toContain('<code>  ' + 'x'.repeat(500))
})
