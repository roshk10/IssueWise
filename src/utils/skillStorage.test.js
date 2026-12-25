import { afterEach, expect, it, vi } from 'vitest'
import { loadSkills, saveSkills } from './skillStorage'

afterEach(() => vi.unstubAllGlobals())

it.each([null, '{bad json', '{}', '"html"'])('starts empty for saved value %s', value => {
  vi.stubGlobal('localStorage', { getItem: () => value })
  expect(loadSkills()).toEqual([])
})

it('restores unique supported skills and persists clearing', () => {
  const storage = new Map()
  vi.stubGlobal('localStorage', {
    getItem: key => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
  })
  expect(saveSkills(['html', 'unknown', 'html', 'cpp'])).toBe(true)
  expect(loadSkills()).toEqual(['html', 'cpp'])
  saveSkills([])
  expect(loadSkills()).toEqual([])
})

it('handles blocked reads and writes', () => {
  function blocked() {
    throw new Error('Storage unavailable')
  }
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked })
  expect(loadSkills()).toEqual([])
  expect(saveSkills(['css'])).toBe(false)
})
