import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import AnalysisDashboard from './AnalysisDashboard'

it('keeps partial live data distinct from demo results and escapes GitHub text', () => {
  const issue = {
    isSample: false, partial: true, repository: 'example/project', number: 42,
    title: 'Layout', status: 'Open', labels: [], assignment: 'Unassigned',
    retrievedAt: '2026-12-26T00:00:00Z', description: '<b>Example</b>',
    comments: [], pullRequests: [], commentNotice: 'Unavailable', timelineNotice: 'Unavailable',
  }
  const html = renderToStaticMarkup(<AnalysisDashboard issue={issue} selectedSkills={['react']} />)
  expect(html).toContain('Live GitHub data')
  expect(html).toContain('Analysis pending')
  expect(html).toContain('Comments incomplete')
  expect(html).toContain('Timeline incomplete')
  expect(html).toContain('&lt;b&gt;Example&lt;/b&gt;')
  expect(html).not.toMatch(/No comments|No pull request references|Sample analysis|Suggested contributor comment/)
})
