import {
  CircleDot, FlaskConical, Gauge, Lightbulb, BookMarked,
  Signal, TriangleAlert, UserRound,
} from 'lucide-react'
import { sampleIssue as issue } from '../data/sampleIssue'
import { compareSkills } from '../utils/compareSkills'
import { skillNames } from '../data/skills'

const metrics = [
  { label: 'Assignment', value: issue.assignment, icon: UserRound },
  { label: 'Conflict risk', value: issue.risk, icon: TriangleAlert, color: 'text-amber-300' },
  { label: 'Difficulty', value: issue.difficulty, icon: Signal, color: 'text-accent' },
]

function names(ids) {
  return ids.map(id => skillNames.get(id) ?? id).join(', ') || 'None'
}

export default function SampleAnalysis({ selectedSkills }) {
  const { coverage, message, matched, gaps } = compareSkills(selectedSkills, issue.technologies)

  return (
    <section id="sample" aria-labelledby="sample-title" className="scroll-mt-8 overflow-hidden rounded-2xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white/[0.02] px-5 py-4 sm:px-8">
        <h2 id="sample-title" className="flex items-center gap-2 text-sm font-semibold">
          <FlaskConical size={17} className="text-accent" aria-hidden="true" />
          Sample analysis
        </h2>
        <span className="text-xs text-muted">Illustrative data</span>
      </header>
      <div className="p-5 sm:p-8">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-sm text-muted">
          <BookMarked size={16} aria-hidden="true" />
          {issue.repository} <span>#{issue.number}</span>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{issue.title}</h3>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-2.5 py-1 text-xs font-semibold text-accent">
            <CircleDot size={14} aria-hidden="true" /> {issue.status}
          </span>
        </div>
        <dl className="my-6 grid grid-cols-2 gap-y-5 border-t border-line pt-6 md:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="even:border-l even:border-line even:pl-3 md:not-first:border-l md:not-first:border-line md:not-first:pl-6">
              <dt className="flex items-center gap-1.5 text-xs text-muted sm:text-sm">
                <Icon size={16} aria-hidden="true" /> {label}
              </dt>
              <dd className={`mt-1.5 flex items-center gap-3 font-semibold sm:text-lg ${color ?? ''}`}>
                {value}
              </dd>
            </div>
          ))}
          <div className="border-l border-line pl-3 md:pl-6">
            <dt className="flex items-center gap-1.5 text-xs text-muted sm:text-sm">
              <Gauge size={16} aria-hidden="true" /> Skill coverage
            </dt>
            <dd aria-live="polite" className="mt-1.5 flex items-center gap-3 font-semibold">
              {coverage === null ? <span className="text-sm">{message}</span> : (
                <>
                  <span className="sm:text-lg">{coverage}%</span>
                  <span aria-hidden="true" className="h-1.5 w-20 overflow-hidden rounded-full bg-line">
                    <span className="block h-full rounded-full bg-accent" style={{ width: coverage + '%' }} />
                  </span>
                </>
              )}
            </dd>
          </div>
        </dl>
        <div className="mb-6 space-y-2 border-t border-line pt-4 text-sm">
          {coverage !== null ? (
            <>
              <p><span className="mr-2 font-medium text-accent">Matched {matched.length} of {matched.length + gaps.length}</span>{names(matched)}</p>
              <p><span className="mr-2 font-medium text-muted">Potential learning gaps</span>{names(gaps)}</p>
            </>
          ) : issue.technologies?.length > 0 && (
            <p><span className="mr-2 text-muted">Sample technologies</span>{names(issue.technologies)}</p>
          )}
          <p className="text-xs leading-5 text-muted">Coverage measures how many issue technologies match your skills. It doesn’t guarantee the issue is a good fit.</p>
        </div>
        <div className="flex gap-3 rounded-xl border border-accent/20 bg-accent/5 p-4">
          <Lightbulb className="size-5 shrink-0 text-accent" aria-hidden="true" />
          <div>
            <p className="font-semibold text-accent">{issue.recommendation}</p>
            <p className="mt-1 text-sm leading-relaxed text-muted">{issue.reason}</p>
          </div>
        </div>
      </div>
    </section>
  )
}
