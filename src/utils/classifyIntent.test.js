import { expect, it } from 'vitest'
import { classifyIntent } from './classifyIntent'

it.each([
  ['I would like to work on this', 'INTERESTED'],
  ['I want to contribute to this issue', 'INTERESTED'],
  ['I’d love to WORK  on\nthis!', 'INTERESTED'],
  ['Can I work on this?', 'INTERESTED'],
  ['Thanks - will do the PR.', 'INTERESTED'],
  ['I will submit a PR.', 'INTERESTED'],
  ["I'll open a pull request.", 'INTERESTED'],
  ['I’ll take care of this.', 'INTERESTED'],
  ['I will work on this issue.', 'INTERESTED'],
  ['THANKS — will  do the\nPR!', 'INTERESTED'],
  ["I'll submit a PR. Please unassign me.", 'WITHDRAWN'],
  ['Please assign this to me', 'ASSIGNMENT_REQUESTED'],
  ['Can you assign me this issue?', 'ASSIGNMENT_REQUESTED'],
  ['@maintainer, could you please assign this issue to me?', 'ASSIGNMENT_REQUESTED'],
  ["I'm working on this", 'IN_PROGRESS'],
  ['I have started implementing this', 'IN_PROGRESS'],
  ['I’M CURRENTLY WORKING ON THIS!', 'IN_PROGRESS'],
  ['I have opened a pull request', 'PR_SUBMITTED'],
  ['I submitted a PR', 'PR_SUBMITTED'],
  ["I've just raised a PR #123", 'PR_SUBMITTED'],
  ['I cannot continue working on this', 'WITHDRAWN'],
  ['Please unassign me', 'WITHDRAWN'],
  ['Could you please unassign me?', 'WITHDRAWN'],
  ['Please unassign me after the PR review.', 'WITHDRAWN'],
  ['I am no longer working on this', 'WITHDRAWN'],
  ['I am not working on this anymore', 'WITHDRAWN'],
  ['I started working on this. I can’t continue working on this.', 'WITHDRAWN'],
  ['Is this issue still available?', 'AVAILABILITY_INQUIRY'],
  ['IS ANYONE working on this?', 'AVAILABILITY_INQUIRY'],
  ['Is this available? Please assign me.', 'ASSIGNMENT_REQUESTED'],
  ['Thanks for the explanation!', 'GENERAL_DISCUSSION'],
  ['', 'UNKNOWN'],
  [null, 'UNKNOWN'],
  [{}, 'UNKNOWN'],
])('classifies %s as %s', (body, intent) => {
  expect(classifyIntent(body)).toMatchObject({ intent, explanation: expect.any(String) })
})

it.each([
  'This is not working on my computer',
  'Alex wrote "I am working on this."',
  'Thanks! <!-- Please unassign me -->',
  'Please unassign me unless I reply tomorrow.',
  'Should I ask you to unassign me?',
  'I will do the PR review.',
  'I am not sure whether I am still interested in this.',
  'Please assign this to someone else',
  'I opened a PR in another unrelated project',
  'I opened a PR for another repository',
  'I did not submit a PR',
  'I am not interested in this',
  "Please don't assign me",
  'Do not unassign me',
  'I cannot reproduce the problem',
  'Is this available in version 2?',
  'Would you like to send a PR?',
  'Try writing `I submitted a PR` here.',
  'Would you like to submit a PR?',
  'Can someone open a pull request?',
  'I will not submit a PR.',
  'I might submit a PR if I have time.',
  'He will submit a PR.',
  'Will you do the PR?',
  'Thanks, he will do the PR.',
  'I will submit a PR if I have time.',
  'I will submit a PR?',
  '> Thanks - will do the PR.\nSounds good.',
  '~~~\nI will submit a PR.\n~~~\nTemplate above.',
  'What if I submitted a PR?',
  'I am working on this project for school',
  'Can you tell me whether I am working on this?',
  '> Please assign me\nThanks for sharing',
  '~~~text\nI submitted a PR\n~~~\nWhat does this mean?',
  '```md\nI am working on this\n```\nUse this template.',
])('filters ambiguous or unrelated text: %s', text => {
  expect(classifyIntent(text).intent).toBe('GENERAL_DISCUSSION')
})

it('recognizes the offer before the follow-up question in react/react#24502 comment 1121542777', () => {
  const body = 'I think I will find some time this week @gaearon :) Thanks - will do the PR. Should I tag it with this issue number?'
  const result = classifyIntent(body)
  expect(result.intent).toBe('INTERESTED')
  expect(result.excerpt).toContain('Thanks - will do the PR.')
})

it('ignores a quoted withdrawal and uses the relevant excerpt from a long comment', () => {
  const body = '> Please unassign me\n' + 'technical details '.repeat(5000) + '. I have opened a PR!'
  expect(classifyIntent(body)).toMatchObject({ intent: 'PR_SUBMITTED', excerpt: 'I have opened a PR!' })
})
