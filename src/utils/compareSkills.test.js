import { describe, expect, it } from 'vitest'
import { compareSkills } from './compareSkills'
import { sampleIssue } from '../data/sampleIssue'

describe('compareSkills', () => {
  const technologies = sampleIssue.technologies

  it('matches all technologies even with extra selected skills', () => {
    expect(compareSkills([...technologies, 'python'], technologies)).toEqual({
      matched: technologies, gaps: [], coverage: 100,
    })
  })

  it('identifies React as the remaining sample technology', () => {
    expect(compareSkills(['html', 'css', 'javascript'], technologies)).toEqual({
      matched: ['html', 'css', 'javascript'], gaps: ['react'], coverage: 75,
    })
  })

  it('reports zero when none of the selected skills match', () => {
    expect(compareSkills(['java'], technologies)).toEqual({
      matched: [], gaps: technologies, coverage: 0,
    })
  })

  it('avoids scoring or assuming gaps before selection', () => {
    expect(compareSkills([], technologies)).toMatchObject({
      coverage: null, message: 'Select your skills', gaps: [],
    })
  })

  it('requires issue technologies even when selections are empty', () => {
    for (const selected of [[], ['css']]) {
      expect(compareSkills(selected, [])).toMatchObject({
        coverage: null, message: 'Insufficient information',
      })
    }
  })

  it('counts repeated skills and technologies only once', () => {
    expect(compareSkills(['css', 'css'], ['css', 'css', 'html'])).toEqual({
      matched: ['css'], gaps: ['html'], coverage: 50,
    })
  })

  it('rounds coverage to the nearest whole percent', () => {
    expect(compareSkills(['css', 'html'], ['css', 'html', 'react']).coverage).toBe(67)
  })
})
