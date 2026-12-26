import { expect, it, vi } from 'vitest'
import { syncAnalysisFragment } from './analysisNavigation'

it.each([
  ['#sample', false, true], ['#analysis', true, true], ['#sample', null, true],
  ['#analysis', null, true], ['#sample', true, false], ['#analysis', false, false],
  ['#how-it-works', false, false],
])('syncs %s for sample mode %s', (hash, sample, remove) => {
  const history = { replaceState: vi.fn(), state: { saved: true } }
  const location = { hash, pathname: '/app/', search: '?a=1' }
  syncAnalysisFragment({ location, history }, sample === null ? undefined : { isSample: sample })
  if (remove) expect(history.replaceState).toHaveBeenCalledWith(history.state, '', '/app/?a=1')
  else expect(history.replaceState).not.toHaveBeenCalled()
})
