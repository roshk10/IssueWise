export function compareSkills(selectedSkills, technologies) {
  const selected = new Set(selectedSkills)
  const required = [...new Set(technologies)]

  if (!required.length || !selected.size) {
    return {
      coverage: null,
      message: required.length ? 'Select your skills' : 'Insufficient information',
      matched: [],
      gaps: [],
    }
  }

  const matched = required.filter(id => selected.has(id))
  const gaps = required.filter(id => !selected.has(id))
  return {
    coverage: Math.round(100 * matched.length / required.length),
    matched,
    gaps,
  }
}
