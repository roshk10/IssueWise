import { skillNames } from '../data/skills'

const storageKey = 'issuewise.selectedSkills'

export function loadSkills() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (!Array.isArray(saved)) return []
    return [...new Set(saved.filter(id => skillNames.has(id)))]
  } catch {
    return []
  }
}

export function saveSkills(selected) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(selected))
    return true
  } catch {
    return false
  }
}
