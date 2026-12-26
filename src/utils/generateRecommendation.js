const availabilityQuestion = 'Hi! I’m interested in helping with this issue. Is it still available, or is someone already taking it on?'
const statusQuestion = 'Hi! Is the earlier work on this issue still ongoing? I’d be happy to help if there’s anything left to do.'

// Each primary reason selects both the next step and an optional draft.
const guidance = {
  CLOSED: ['Review the resolution or explore another open issue.'],
  ASSIGNED: [
    'Coordinate with the assignee or maintainer.',
    'Hi! I see this issue is assigned. Would collaboration or additional testing be helpful?',
  ],
  RECENT_IN_PROGRESS: [
    'Check whether collaboration is welcome.',
    'Hi! I saw that work has started on this issue. Would help with testing or reproducing the problem be useful?',
  ],
  RECENT_PR_SUBMITTED: [
    'Check the reported pull request before starting.',
    'Hi! Could you point me to the reported pull request? I’d be happy to help review or test it.',
  ],
  OPEN_PR: [
    'Review the referenced pull request first.',
    'Hi! Does the referenced pull request cover this issue? Would review or additional testing help?',
  ],
  RECENT_INTERESTED: ['Confirm availability before starting.', availabilityQuestion],
  RECENT_ASSIGNMENT_REQUESTED: ['Confirm availability before starting.', availabilityQuestion],
  AGING_COMMITMENT: ['Check whether the earlier commitment is still active.', statusQuestion],
  STALE_COMMITMENT: ['Confirm whether previous work is still active.', statusQuestion],
  NO_COMPETITION: [
    'Consider requesting assignment.',
    'Hi! I’d like to work on this issue. If it’s still available, could you please assign it to me?',
  ],
}

export function generateRecommendation(reasonCode, complete, teamGuidance = { history: [] }) {
  const [action, draft] = guidance[reasonCode] ?? ['Review the original GitHub discussion.']
  const { history, incomplete } = teamGuidance
  const unresolvedPause = history.some(item => item.status === 'HISTORICAL' && item.category === 'CONTRIBUTIONS_PAUSED')
  const canDraft = complete && !incomplete && !unresolvedPause
  const current = history.filter(item => item.status === 'ACTIVE')
  const active = new Map(current.filter(item => !item.removed).map(item => [item.category, item.action]))
  const preparation = []
  let recommendation = action
  let recommendationCode = reasonCode
  let suggestedComment = draft
  if (reasonCode === 'CLOSED') return { recommendation, recommendationCode, suggestedComment: null, preparation }

  const conflict = history.some(item => item.status === 'CONFLICTING')
  const historical = history.some(item => item.status === 'HISTORICAL')
  const unrestricted = reasonCode === 'NO_COMPETITION'
  if (active.has('CONTRIBUTIONS_PAUSED')) {
    recommendationCode = 'CONTRIBUTIONS_PAUSED'
    recommendation = active.get('CONTRIBUTIONS_PAUSED')
    suggestedComment = null
    if (conflict) preparation.push('Clarify the conflicting instructions before proceeding.')
  } else if (conflict) {
    recommendationCode = 'CONFLICTING_GUIDANCE'
    recommendation = 'Ask the repository team to clarify the conflicting instructions before starting.'
    suggestedComment = 'Hi! I noticed different instructions in the discussion. Could you clarify which guidance currently applies?'
  } else {
    if (historical) {
      preparation.push('Verify whether the older instructions still apply.')
      if (unrestricted) {
        recommendationCode = 'HISTORICAL_GUIDANCE'
        recommendation = 'Review the earlier team guidance before starting.'
        suggestedComment = null
      }
    }
    if (active.has('EXISTING_WORK') && unrestricted) {
      recommendationCode = 'EXISTING_WORK'
      recommendation = active.get('EXISTING_WORK')
      suggestedComment = statusQuestion
    } else if (active.has('DISCUSSION_REQUIRED') && unrestricted) {
      recommendationCode = 'DISCUSSION_REQUIRED'
      recommendation = active.get('DISCUSSION_REQUIRED')
      suggestedComment = 'Hi! I’d like to discuss my proposed approach before implementing. Are there constraints or a preferred direction I should consider?'
    } else if (active.has('ASSIGNMENT_REQUIRED') && unrestricted) {
      recommendationCode = 'ASSIGNMENT_REQUIRED'
      recommendation = active.get('ASSIGNMENT_REQUIRED')
    } else if (unrestricted && current.some(item => item.removed && item.category === 'ASSIGNMENT_REQUIRED')) {
      recommendationCode = 'ASSIGNMENT_WAIVED'
      recommendation = 'Check the contribution process and confirm availability.'
      suggestedComment = availabilityQuestion
    }
    for (const category of ['EXISTING_WORK', 'DISCUSSION_REQUIRED', 'ASSIGNMENT_REQUIRED', 'TESTS_REQUIRED', 'DOCUMENTATION_REQUIRED']) {
      const step = active.get(category)
      if (step && step !== recommendation) preparation.push(step)
    }
    if (active.has('TESTS_REQUIRED') && suggestedComment && !/test/i.test(suggestedComment)) {
      suggestedComment += ' Are there specific cases you’d like the tests to cover?'
    }
  }
  return {
    recommendation,
    recommendationCode,
    suggestedComment: canDraft ? suggestedComment ?? null : null,
    preparation,
  }
}
