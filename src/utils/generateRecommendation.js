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

export function generateRecommendation(reasonCode, complete) {
  const [action, draft] = guidance[reasonCode] ?? ['Review the original GitHub discussion.']
  return {
    recommendation: action,
    suggestedComment: complete ? draft ?? null : null,
  }
}
