import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import AnalysisDashboard from './AnalysisDashboard'
import { sampleIssue } from '../data/sampleIssue'

it.each([['Open', 'HIGH'], ['Closed', 'UNAVAILABLE']])('updates coverage independently of %s issue risk', (status, risk) => {
  const issue = {
    isSample: false, repository: 'example/project', number: 42,
    title: 'Fix form validation in a React component', description: 'Update Form.tsx',
    status, labels: [], assignment: '@dev', assignees: ['dev'], pullRequests: [],
    retrievedAt: '2026-12-26T00:00:00Z', comments: [],
  }
  function render(selectedSkills) {
    return renderToStaticMarkup(<AnalysisDashboard issue={issue} selectedSkills={selectedSkills} />)
  }
  expect(render([])).toContain('Select your skills')
  const partial = render(['react'])
  expect(partial).toContain('Matched 1 of 2')
  expect(partial).toContain('50%')
  expect(partial).toContain('MEDIUM')
  expect(partial).toContain('Why this difficulty?')
  expect(partial).toContain('How were these technologies detected?')
  expect(partial).toContain('Update Form.tsx')
  const full = render(['react', 'typescript'])
  expect(full).toContain('100%')
  expect(full).toContain(risk)
  expect(full).not.toContain('Consider requesting assignment')
})

it('keeps partial live data distinct from demo results and escapes GitHub text', () => {
  const issue = {
    isSample: false, partial: true, repository: 'example/project', number: 42,
    title: 'Layout', status: 'Open', labels: [], assignment: 'Unassigned',
    retrievedAt: '2026-12-26T00:00:00Z', description: '<b>Example</b>',
    comments: [], pullRequests: [], commentNotice: 'Unavailable', timelineNotice: 'Unavailable',
  }
  const html = renderToStaticMarkup(<AnalysisDashboard issue={issue} selectedSkills={['react']} />)
  expect(html).toContain('Live GitHub data')
  expect(html).toContain('UNCERTAIN')
  expect(html).toContain('Review the original GitHub discussion.')
  expect(html).toContain('UNKNOWN')
  expect(html).toContain('Insufficient information')
  expect(html).toContain('Comments incomplete')
  expect(html).toContain('Check the original discussion for additional team instructions')
  expect(html).not.toContain('No explicit repository team guidance')
  expect(html).toContain('Results cover only the retrieved comments.')
  expect(html).toContain('No clear contribution intent detected in the retrieved comments.')
  expect(html).toContain('Timeline incomplete')
  expect(html).toContain('&lt;b&gt;Example&lt;/b&gt;')
  expect(html).not.toMatch(/No comments|No pull request references|Sample analysis|Suggested contributor comment/)
})

it('shows live evidence and retains original bot comments outside the timeline', () => {
  const url = 'https://github.com/example/project/issues/42#issuecomment-7'
  const issue = {
    isSample: false, repository: 'example/project', number: 42, title: 'Layout',
    status: 'Open', labels: [], assignment: 'Unassigned', pullRequests: [],
    retrievedAt: '2026-12-26T00:00:00Z',
    comments: [
      { id: 7, username: 'dev', body: 'I submitted a PR.', createdAt: '2026-12-25T00:00:00Z', url },
      { id: 8, username: 'helper', isBot: true, body: 'Please assign me', createdAt: '2026-12-25T00:00:01Z' },
    ],
  }
  const html = renderToStaticMarkup(<AnalysisDashboard issue={issue} selectedSkills={[]} />)
  const [timeline, originals] = html.split('Original GitHub comments')
  expect(timeline).toContain('HIGH')
  expect(timeline).toContain('Why this assessment?')
  expect(timeline).toContain('Check the reported pull request before starting.')
  expect(timeline).toContain('Rule-based estimates')
  expect(timeline).toContain('This claim is unverified')
  expect(timeline).toContain('Recent')
  expect(timeline).toContain(url)
  expect(timeline).not.toContain('@helper')
  expect(originals).toContain('@helper')
  expect(originals).toContain('Please assign me')
})

it('renders a low-risk draft without inventing a difficulty or skill percentage', () => {
  const issue = {
    isSample: false, repository: 'example/project', number: 42, title: 'Layout',
    status: 'Open', labels: [], assignment: 'Unassigned', assignees: [], pullRequests: [],
    retrievedAt: '2026-12-26T00:00:00Z', comments: [],
  }
  const html = renderToStaticMarkup(<AnalysisDashboard issue={issue} selectedSkills={['css']} />)
  expect(html).toContain('LOW')
  expect(html).toContain('Consider requesting assignment.')
  expect(html).toContain('could you please assign it to me?')
  expect(html).toContain('UNKNOWN')
  expect(html).toContain('Insufficient information')
  expect(html).not.toMatch(/Analysis pending|\d+%/)
  expect(html).toContain('Copy comment')
  expect(html).toContain('No explicit repository team guidance detected in the retrieved comments.')
})

it('keeps the fictional assessment, timeline, skill coverage and comment in demo mode', () => {
  const html = renderToStaticMarkup(<AnalysisDashboard issue={sampleIssue} selectedSkills={['css']} />)
  expect(html).toContain('Sample analysis')
  expect(html).toContain(sampleIssue.recommendation)
  expect(html).toContain(sampleIssue.suggestedComment)
  expect(html).toContain('Repository Team Guidance')
  expect(html).toContain('Wait for assignment')
  expect(html).toContain('Tests requested')
  expect(html).toContain('Fictional sample')
  expect(html).toContain('Latest intent by contributor')
  expect(html).toContain('25%')
  expect(html).not.toContain('Live GitHub data')
})

it('renders linked team evidence and changes a live recommendation without changing risk', () => {
  const url = 'https://github.com/example/project/issues/42#issuecomment-123'
  const issue = {
    isSample: false, repository: 'example/project', number: 42, title: 'Layout',
    status: 'Open', labels: [], assignment: 'Unassigned', assignees: [], pullRequests: [],
    retrievedAt: '2026-12-26T00:00:00Z',
    comments: [{ id: 123, username: 'dev', authorAssociation: 'OWNER', url,
      createdAt: '2026-12-24T00:00:00Z', body: 'Please discuss your approach first.' }],
  }
  const html = renderToStaticMarkup(<AnalysisDashboard issue={issue} selectedSkills={[]} />)
  expect(html).toContain('LOW')
  expect(html).toContain('Share your proposed approach')
  const guidance = html.split('Repository Team Guidance')[1].split('Contributor intent timeline')[0]
  expect(guidance).toContain('@dev · OWNER')
  expect(guidance).toContain('2 days old')
  expect(guidance).toContain(url)
  expect(html).toContain('I’d like to discuss my proposed approach')
})
