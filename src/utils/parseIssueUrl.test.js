import { describe, expect, it } from 'vitest'
import { parseIssueUrl } from './parseIssueUrl'

describe('parseIssueUrl', () => {
  it.each([
    'https://github.com/open-dev/UI_kit.js/issues/128',
    '  https://GITHUB.com/open-dev/UI_kit.js/issues/128/?view=all#issuecomment-9  ',
    'https://github.com/open-dev/UI_kit.js/issues/128#discussion',
  ])('extracts the issue from %s', (url) => {
    expect(parseIssueUrl(url)).toEqual({
      owner: 'open-dev',
      repository: 'UI_kit.js',
      number: '128',
    })
  })

  it.each([
    '', 'garbage', 'http://github.com/a/b/issues/1',
    'https://github.com.example.org/a/b/issues/1',
    'https://github.com@evil.org/a/b/issues/1',
    'https://github.com/a/b', 'https://github.com/a/b/pull/1',
    'https://github.com/a/b/issues/', 'https://github.com/a/b/issues/0',
    'https://github.com/a/b/issues/-2', 'https://github.com/a/b/issues/2.5',
    'https://github.com/a/b/issues/2/comments', 'https://github.com//b/issues/1',
    'https://github.com/-a/b/issues/1', 'https://github.com/a--z/b/issues/1',
    'https://github.com/a/../issues/1', 'https://github.com/a/b c/issues/1',
  ])('rejects %s', (url) => {
    expect(parseIssueUrl(url)).toBeNull()
  })
})
