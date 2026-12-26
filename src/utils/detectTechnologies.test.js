import { expect, it } from 'vitest'
import { skills } from '../data/skills'
import { compareSkills } from './compareSkills'
import { detectTechnologies } from './detectTechnologies'

it.each([
  ["import React from 'react'", 'react'],
  ['import express from "express";', 'express'],
  ["const express = require('express')", 'express'],
  ['from django.http import HttpResponse', 'django'],
])('reports only the package as inferred evidence in %s', (statement, id) => {
  const description = '~~~\n' + statement + '\n~~~'
  expect(detectTechnologies({ description })).toMatchObject([
    { id, source: 'description', type: 'inferred', excerpt: statement, explanation: expect.stringMatching(/import/i) },
  ])
})

it.each(['## Environment', 'Stack trace:', '### Example dependencies', 'Logs:', '## Unrelated example'])(
  'ignores code under %s', heading => {
    expect(ids({ description: heading + '\n~~~js\nimport React from "react"\n~~~' })).toEqual([])
  },
)

it('does not read arbitrary snippets or log fences as task text', () => {
  expect(ids({ description: '~~~js\n// import React from "react"\nimport express from "express-utils"\nconst SQL = "Python"\n~~~\n~~~log\nimport React from "react"\n~~~' })).toEqual([])
})

function ids(issue) {
  return detectTechnologies(issue).map(item => item.id)
}

it.each(skills)('supports the selectable $name label', ({ id, name }) => {
  expect(ids({ labels: [name.toUpperCase()] })).toEqual([id])
})

it.each([
  ['JS', 'javascript'], ['React.js', 'react'], ['reactjs', 'react'], ['React component', 'react'],
  ['NodeJS', 'nodejs'], ['Node.js', 'nodejs'], ['Vue.js', 'vue'], ['NextJS', 'nextjs'],
  ['Next.js', 'nextjs'], ['Tailwind', 'tailwindcss'], ['TailwindCSS', 'tailwindcss'],
  ['Express.js', 'express'], ['express middleware', 'express'], ['C compiler', 'c'],
  ['Express 5 app', 'express'],
  ['C++17', 'cpp'], ['Dockerfile', 'docker'], ['AngularJS', 'angular'],
])('matches %s without adding another technology', (name, id) => {
  expect(ids({ title: 'Update ' + name })).toEqual([id])
})

it.each([
  ['app.js', 'javascript'], ['app.jsx', 'javascript'], ['app.ts', 'typescript'],
  ['App.tsx', 'typescript'], ['file.py', 'python'], ['Server.java', 'java'],
  ['parser.c', 'c'], ['main.cpp', 'cpp'], ['api.hpp', 'cpp'], ['style.css', 'css'],
  ['index.html', 'html'], ['query.sql', 'sql'], ['Home.vue', 'vue'],
])('preserves inferred evidence from %s', (file, id) => {
  const title = 'Fix ' + file
  const result = detectTechnologies({ title })
  expect(result).toEqual([expect.objectContaining({
    id, type: 'inferred', source: 'title', excerpt: title, explanation: expect.any(String),
  })])
})

it('prefers a targeted title filename to a debugging note', () => {
  expect(detectTechnologies({ title: 'Fix parser.py', description: 'Attach to the Python process' })[0].source).toBe('title')
})

it('deduplicates aliases and retains the source of direct evidence', () => {
  const issue = { title: 'Update JavaScript', labels: ['JS'], description: 'Edit file.js using TypeScript' }
  expect(detectTechnologies(issue)).toMatchObject([
    { id: 'javascript', name: 'JavaScript', source: 'title', type: 'explicit' },
    { id: 'typescript', name: 'TypeScript', source: 'description', type: 'explicit' },
  ])
})

it.each([
  'Press C to continue to the next page on GitHub',
  'We need to react to changes and express our concerns',
  'The next step uses JSON, JSX or TSX',
  'See https://github.com/python/react.js/issues/2',
  'Hello Python team,',
  'Environment: Python 3.11, Java 17, Docker',
  'Tested with Python and Node.js\nJava: 17\nNode.js: 18',
  '### Environment\n- Angular\n- Node.js v20\n- Java\n',
  'Stack trace:\n    at render (src/component.js:15:7)\n    at handle (app.ts:5:1)',
  'React version: 18.0.2\nPython version: 3.10',
  '~~~log\nDocker Python JavaScript\n~~~',
  'at Object.start (/dist/app.js:123:9)',
])('ignores unrelated mentions in %s', description => {
  expect(ids({ description, repository: 'org/react', comments: [{ body: 'CSS' }] })).toEqual([])
})

it('resumes detection after an environment section', () => {
  expect(ids({ description: '## Environment\nPython\n## Requested change\nFix SQL query' })).toEqual(['sql'])
})

it('handles malformed data and absent descriptions', () => {
  expect(ids(null)).toEqual([])
  expect(ids({ title: {}, labels: [null, 1], description: [] })).toEqual([])
  expect(ids({ title: 'JavaScript, CSS and C++' }).sort()).toEqual(['cpp', 'css', 'javascript'])
})

it('compares only supported unique skills as preferences change', () => {
  const tech = ids({ title: 'JavaScript JS and CSS with Rust', labels: ['CSS'] })
  expect(compareSkills([], tech).message).toBe('Select your skills')
  expect(compareSkills(['css'], tech)).toMatchObject({ coverage: 50, gaps: ['javascript'] })
  expect(compareSkills(['css', 'javascript'], tech).coverage).toBe(100)
  expect(compareSkills(['css'], ids({ title: 'Rust' })).message).toBe('Insufficient information')
})
