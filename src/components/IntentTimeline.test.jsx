import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { sampleIssue } from '../data/sampleIssue'
import IntentTimeline from './IntentTimeline'

it('keeps earlier interest in the history but only shows the withdrawal in the latest summary', () => {
  const activity = [...sampleIssue.activity].reverse()
  const html = renderToStaticMarkup(<IntentTimeline activity={activity} />)
  const [summary, history] = html.split('</aside>')

  expect(summary).toContain('Withdrew')
  expect(summary).not.toContain('Expressed interest')
  expect(summary).toContain('Asked about availability')
  expect(summary).toContain('Requested assignment')
  expect(history).toMatch(/Expressed interest.*Earlier.*Withdrew.*Latest/)
  expect(activity).toEqual([...sampleIssue.activity].reverse())
})
