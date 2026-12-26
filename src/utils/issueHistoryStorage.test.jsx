import { StrictMode } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { clearAnalysisHistory, finishAnalysis } from './issueHistoryStorage'
import { saveSkills, loadSkills } from './skillStorage'
import { simulateUpdate } from '../data/sampleVisits'
import { sampleIssue } from '../data/sampleIssue'
import AnalysisDashboard from '../components/AnalysisDashboard'

const issue = {
  repository: 'example/project', number: 42, status: 'Open', title: 'React component',
  labels: [], assignment: 'Unassigned', assignees: [], comments: [], pullRequests: [],
  retrievedAt: '2026-12-24T00:00:00Z', commentCount: 0,
}
const assigned = { ...issue, assignees: ['sam'], assignment: '@sam', retrievedAt: '2026-12-25T00:00:00Z' }
const data = new Map()
const storage = {
  getItem: vi.fn(key => data.get(key)),
  setItem: vi.fn((key, value) => data.set(key, value)),
  removeItem: vi.fn(key => data.delete(key)),
}

function render(input, result, skills = []) {
  return renderToStaticMarkup(
    <StrictMode><AnalysisDashboard issue={input} result={result} selectedSkills={skills} /></StrictMode>,
  )
}

beforeEach(() => {
  data.clear()
  vi.clearAllMocks()
  vi.stubGlobal('localStorage', storage)
})
afterEach(() => vi.unstubAllGlobals())

it('saves the first visit then compares against the previous complete visit', () => {
  expect(render(issue, finishAnalysis(issue))).toContain('First analysis saved.')
  const next = { ...issue, repository: 'EXAMPLE/project', retrievedAt: assigned.retrievedAt }
  expect(render(next, finishAnalysis(next))).toContain('No significant changes since your last analysis.')
  expect(JSON.parse([...data.values()][0])).toHaveLength(1)
})

it('never re-reads or writes history on repeated dashboard renders or skill changes', () => {
  finishAnalysis(issue)
  const result = finishAnalysis(assigned)
  for (const skills of [[], ['react'], ['css']]) {
    const html = render(assigned, result, skills)
    expect(html).toContain('Official assignment changed')
    expect(html).toContain('Consider requesting assignment.')
    expect(html).toContain('Coordinate with the assignee or maintainer.')
    expect(html).toContain('This issue is assigned to @sam.')
  }
  expect(storage.getItem).toHaveBeenCalledTimes(2)
  expect(storage.setItem).toHaveBeenCalledTimes(2)
})

it('preserves the last complete baseline after a partial response or cancellation', () => {
  finishAnalysis(issue)
  const partial = { ...assigned, partial: true }
  expect(render(partial, finishAnalysis(partial))).toContain('Comparison skipped')
  const controller = new AbortController()
  controller.abort()
  expect(finishAnalysis(assigned, controller.signal)).toBeNull()
  expect(storage.setItem).toHaveBeenCalledTimes(1)
  expect(finishAnalysis(assigned).visit.previousAt).toBe(issue.retrievedAt)
})

it('ignores invalid JSON, invalid snapshot structures and incompatible versions', () => {
  finishAnalysis(issue)
  const [[key, encoded]] = data
  const [snapshot] = JSON.parse(encoded)
  for (const invalid of ['{', 'null', '{}', '[null]', JSON.stringify([{ ...snapshot, contributors: [null] }]),
    JSON.stringify([{ ...snapshot, version: 99 }])]) {
    data.set(key, invalid)
    expect(finishAnalysis(assigned).visit.previousAt).toBeUndefined()
  }
})

it('handles missing or restricted storage without claiming success', () => {
  vi.stubGlobal('localStorage', undefined)
  expect(render(issue, finishAnalysis(issue))).not.toContain('First analysis saved')
  vi.stubGlobal('localStorage', storage)
  storage.getItem.mockImplementationOnce(() => { throw new Error('blocked') })
  expect(finishAnalysis(issue).visit).toMatchObject({ saved: false, unavailable: true })
  expect(storage.setItem).not.toHaveBeenCalled()
})

it('handles quota failures and preserves the previous comparison', () => {
  finishAnalysis(issue)
  storage.setItem.mockImplementationOnce(() => { throw new Error('quota') })
  const result = finishAnalysis(assigned)
  expect(result.visit.saved).toBe(false)
  expect(render(assigned, result)).toContain('Official assignment changed')
  expect(finishAnalysis(issue).visit.changes).toEqual([])
})

it('evicts the least recently analyzed of 21 distinct issues', () => {
  for (let number = 1; number <= 20; number++) finishAnalysis({ ...issue, number })
  finishAnalysis({ ...issue, number: 1 })
  finishAnalysis({ ...issue, number: 21 })
  const history = JSON.parse([...data.values()][0])
  expect(history).toHaveLength(20)
  expect(history.map(item => item.number)).toContain(1)
  expect(history.map(item => item.number)).not.toContain(2)
})

it('clears only the history key', () => {
  saveSkills(['react'])
  finishAnalysis(issue)
  expect(clearAnalysisHistory()).toBe(true)
  expect(loadSkills()).toEqual(['react'])
  expect(finishAnalysis(issue).visit.previousAt).toBeUndefined()
})

it('simulates the sample update repeatedly without touching live history', () => {
  expect(finishAnalysis(sampleIssue)).toBeNull()
  expect(render(sampleIssue)).toContain('Show what changed')
  const first = simulateUpdate()
  expect(first).toEqual(simulateUpdate())
  expect(first.changes.map(change => change.code)).toEqual(expect.arrayContaining(['RISK', 'RECOMMENDATION', 'GUIDANCE', 'INTENT']))
  expect(first.changes.find(item => item.code === 'RISK')).toMatchObject({ before: 'LOW', after: 'MEDIUM' })
  expect(storage.setItem).not.toHaveBeenCalled()
  expect(storage.getItem).not.toHaveBeenCalled()
})
