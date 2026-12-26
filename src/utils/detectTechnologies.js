import { skills } from '../data/skills.js'
import { excerpt, issueText } from './issueText.js'

// Ambiguous names need a framework or language context outside exact labels.
const mentions = {
  javascript: /\bjavascript\b|(?<![\w.])js\b/i,
  typescript: /\btypescript\b/i,
  react: /\breact\.?js\b|\breact(?= (?:components?|hooks?|apps?|state|router|native|dom|forms?|context|frontend|rendering|code|project|ui|v?\d+)\b)|\b(?:using|with|in|from|upgrade|update|migrate to) react(?! to\b)\b|^react(?:$|:|,| and (?:typescript|javascript|css)\b)/i,
  vue: /\bvue(?:\.?js)?\b/i,
  angular: /\bangular(?:\.?js)?\b/i,
  nodejs: /\bnode\.?js\b/i,
  express: /\bexpress\.?js\b|\bexpress(?= (?:v?\d+ )?(?:routes?|router|apps?|applications?|middleware|server|api|framework|handlers?)\b)|\b(?:using|with|in|upgrade) express\b/i,
  python: /\bpython(?:3)?\b/i,
  java: /\bjava\b/i,
  c: /\bc(?![+#]) (?:language|compiler|programming|code|function|source|program|library|headers?)\b|\b(?:written in|implemented in|using) c\b(?![+#])/i,
  cpp: /(?<!\w)c\+\+(?!\+)|\bcpp\b/i,
  html: /\bhtml5?\b/i,
  css: /(?<!tailwind[ -])\bcss3?\b/i,
  sql: /\bsql\b/i,
  git: /\bgit\b/i,
  docker: /\bdocker(?:file)?\b/i,
  nextjs: /\bnext\.?js\b/i,
  tailwindcss: /\btailwind(?:[ -]?css)?\b/i,
  django: /\bdjango\b/i,
  flask: /\bflask\b/i,
}

const extensions = {
  javascript: /(?<!\b(?:react|node|next|vue|express|angular))\.(?:[cm]?js|jsx)\b/i,
  typescript: /\.(?:ts|tsx)\b/i,
  python: /\.py\b/i,
  java: /\.java\b/i,
  c: /\.c\b/i,
  cpp: /\.(?:cpp|hpp|cxx)\b/i,
  css: /\.css\b/i,
  html: /\.html?\b/i,
  sql: /\.sql\b/i,
  vue: /\.vue\b/i,
}

// Only allow direct package bindings. Never run prose or filename rules on code.
function importedSkill(text) {
  const js = text.match(/^import [\w$*,{} ]+ from\s+(['"])(react|express|vue)\1;?$/)
    ?? text.match(/^(?:const|let|var)\s+[\w$]+\s*=\s*require\(\s*(['"])(react|express|vue)\1\s*\);?$/)
  if (js) return js[2]
  return text.match(/^from (django|flask)(?:\.\w+)* import \w+/)?.[1]
}

function matchSkill({ id, name }, { text, source, code, imported }) {
  if (code) {
    if (imported === id) return { index: 0, type: 'inferred', explanation: 'A code snippet imports ' + name + '. It may only be part of a reproduction.' }
    return
  }
  const extension = extensions[id]?.exec(text)
  const mention = mentions[id]?.exec(text)
  const exact = text.toLowerCase() === name.toLowerCase()
  if ((exact && (source === 'label' || !['c', 'express', 'react'].includes(id)))
    || (mention && text[mention.index - 1] !== '.')) {
    return { index: mention?.index ?? 0, type: 'explicit', explanation: name + ' is named in the issue ' + source + '.' }
  }
  if (extension) {
    return { index: extension.index, type: 'inferred', explanation: 'The ' + extension[0] + ' extension suggests ' + name + '.' }
  }
  if (id === 'react' && /\bcomponent\b/i.test(text)) {
    const hook = /\buse(?:Effect|State|Context|Reducer)\b/.exec(text)
    if (hook) return { index: hook.index, type: 'inferred', explanation: hook[0] + ' in component code suggests React.' }
  }
}

export function detectTechnologies(issue) {
  const entries = issueText(issue, { includeImports: true })
  for (const entry of entries) {
    if (entry.code) entry.imported = importedSkill(entry.text)
  }
  const detected = []
  for (const skill of skills) {
    let best
    for (const entry of entries) {
      const match = matchSkill(skill, entry)
      if (!match || (best && match.type === 'inferred')) continue
      best = {
        id: skill.id, name: skill.name, source: entry.source, type: match.type,
        excerpt: excerpt(entry.text, match.index), explanation: match.explanation,
      }
      // A targeted filename in the title outranks incidental references in the body.
      if (entry.source === 'title' || match.type === 'explicit') break
    }
    if (best) detected.push(best)
  }
  return detected
}
