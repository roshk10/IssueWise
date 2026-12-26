import {
  CircleDot, FlaskConical, Gauge, Lightbulb, BookMarked,
  CircleCheck, CircleHelp, Signal, TriangleAlert, UserRound,
} from 'lucide-react'
import { useMemo } from 'react'
import { analyzeComments } from '../utils/contributorIntent'
import { assessConflictRisk } from '../utils/assessConflictRisk'
import { detectTechnologies } from '../utils/detectTechnologies'
import { estimateDifficulty } from '../utils/estimateDifficulty'
import TaskEvidence from './TaskEvidence'
import TeamGuidance from './TeamGuidance'
import { resolveMaintainerGuidance } from '../utils/resolveMaintainerGuidance'
import RiskEvidence from './RiskEvidence'
import IntentTimeline from './IntentTimeline'
import GitHubActivity from './GitHubActivity'
import RelatedPullRequests from './RelatedPullRequests'
import SuggestedComment from './SuggestedComment'
import { compareSkills } from '../utils/compareSkills'
import { skillNames } from '../data/skills'

const riskColors = {
  HIGH: 'text-rose-300',
  MEDIUM: 'text-amber-300',
  LOW: 'text-accent',
  UNCERTAIN: 'text-muted',
  UNAVAILABLE: 'text-violet-300',
}

const difficultyColors = {
  EASY: 'text-accent',
  MEDIUM: 'text-amber-300',
  HARD: 'text-rose-300',
  UNKNOWN: 'text-muted',
}

function names(ids) {
  return ids.map(id => skillNames.get(id) ?? id).join(', ') || 'None'
}

export default function AnalysisDashboard({ issue, selectedSkills }) {
  const live = useMemo(() => {
    if (issue.isSample) return null
    const analysis = analyzeComments(issue.comments, issue.retrievedAt)
    return {
      analysis,
      assessment: assessConflictRisk(issue, analysis),
      technologies: detectTechnologies(issue),
      difficulty: estimateDifficulty(issue),
    }
  }, [issue])
  const { risk, recommendation, suggestedComment } = live?.assessment ?? issue
  const teamGuidance = useMemo(() => live?.assessment.teamGuidance
    ?? resolveMaintainerGuidance(issue.comments, issue.retrievedAt), [live, issue])
  const preparation = live?.assessment.preparation ?? teamGuidance.history.map(item => item.action)
  const difficulty = live?.difficulty.level ?? issue.difficulty
  const technologies = live ? live.technologies.map(item => item.id) : issue.technologies
  const { coverage, message, matched, gaps } = compareSkills(selectedSkills, technologies)
  const open = issue.status === 'Open'
  const StatusIcon = open ? CircleDot : issue.status === 'Closed' ? CircleCheck : CircleHelp
  const metrics = [
    { label: 'Assignment', value: issue.assignment, icon: UserRound },
    { label: 'Conflict risk', value: risk, icon: TriangleAlert, color: riskColors[risk.toUpperCase()] },
    { label: 'Estimated difficulty', value: difficulty, icon: Signal, color: difficultyColors[difficulty.toUpperCase()] },
  ]

  return (
    <section id="analysis" aria-labelledby="analysis-title" className="scroll-mt-8 wrap-anywhere rounded-2xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white/[0.02] px-5 py-4 sm:px-8">
        <h2 id="analysis-title" className="flex items-center gap-2 text-sm font-semibold">
          {issue.isSample && <FlaskConical size={17} className="text-accent" aria-hidden="true" />}
          {issue.isSample ? 'Sample analysis' : 'Live GitHub data'}
        </h2>
        {issue.isSample && <span className="text-xs text-muted">Fictional issue and activity</span>}
        {!issue.isSample && <time dateTime={issue.retrievedAt} className="text-xs text-muted">Retrieved {new Date(issue.retrievedAt).toLocaleString()}</time>}
      </header>
      <div className="p-5 sm:p-8">
        {live && !live.assessment.completeness.complete && <p role="status" className="mb-5 rounded-lg bg-amber-300/10 p-3 text-sm text-amber-300">
          Incomplete information. Review the GitHub discussion before posting or starting work.
        </p>}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-sm text-muted">
          <BookMarked size={16} aria-hidden="true" />
          {issue.repository} <span>#{issue.number}</span>
          {issue.url && <a className="ml-auto font-sans text-accent hover:underline" href={issue.url}>View issue on GitHub</a>}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{issue.title}</h3>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${open ? 'bg-accent/10 text-accent' : 'bg-violet-400/10 text-violet-300'}`}>
            <StatusIcon size={14} aria-hidden="true" /> {issue.status}
          </span>
        </div>
        <ul aria-label="Issue labels" className="mt-3 flex flex-wrap gap-2">
          {issue.labels.map(label => (
            <li key={label} className="rounded-full border border-line px-2.5 py-1 text-xs text-muted">{label}</li>
          ))}
        </ul>
        {!issue.isSample && (
          <div className="mt-4 space-y-3 text-sm">
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              {issue.createdAt && <span>Created {new Date(issue.createdAt).toLocaleString()}</span>}
              {issue.updatedAt && <span>Updated {new Date(issue.updatedAt).toLocaleString()}</span>}
              <span>Comments · {issue.commentCount ?? 'Unknown'}</span>
            </div>
            <details>
              <summary className="cursor-pointer text-accent">Issue description</summary>
              <p className="mt-3 whitespace-pre-wrap leading-relaxed">{issue.description || 'No description provided.'}</p>
            </details>
          </div>
        )}
        <dl aria-label="Analysis summary" className="my-6 grid grid-cols-2 gap-y-5 border-t border-line pt-6 md:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="even:border-l even:border-line even:pl-3 md:not-first:border-l md:not-first:border-line md:not-first:pl-6">
              <dt className="flex items-center gap-1.5 text-xs text-muted sm:text-sm">
                <Icon size={16} aria-hidden="true" /> {label}
              </dt>
              <dd className={`mt-1.5 flex items-center gap-3 font-semibold sm:text-lg ${color ?? ''}`}>
                {value ?? 'Unknown'}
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
        {recommendation && <section className="mb-7 flex gap-3 rounded-xl border border-accent/20 bg-accent/5 p-4">
          <Lightbulb className="size-5 shrink-0 text-accent" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h3 className="font-semibold text-accent">{recommendation}</h3>
            {preparation.length > 0 && (
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm">
                {preparation.map(step => <li key={step}>{step}</li>)}
              </ul>
            )}
            {live ? <RiskEvidence assessment={live.assessment} /> : (
              <p className="mt-1 text-sm leading-relaxed text-muted">{issue.reason}</p>
            )}
          </div>
        </section>}
        <TeamGuidance guidance={teamGuidance} sample={issue.isSample} />
        {issue.isSample ? <IntentTimeline activity={issue.activity} /> : <GitHubActivity issue={issue} analysis={live.analysis} />}
        <RelatedPullRequests pullRequests={issue.pullRequests} notice={issue.timelineNotice} />
        <section className="space-y-2 border-t border-line py-6 text-sm">
          <h3 className="flex items-center justify-between gap-2 text-lg font-semibold">
            Skill gap analysis
            {coverage !== null && <span className="text-accent">{coverage}%</span>}
          </h3>
          {technologies.length > 0 && (
            <p><span className="mr-2 text-muted">Likely relevant technologies</span>{names(technologies)}</p>
          )}
          {coverage !== null ? (
            <>
              <p><span className="mr-2 font-medium text-accent">Matched {matched.length} of {matched.length + gaps.length}</span>{names(matched)}</p>
              <p><span className="mr-2 font-medium text-muted">Potential learning gaps</span>{names(gaps)}</p>
            </>
          ) : <p className="text-muted">{message}</p>}
          {technologies.length > 0 && <p className="text-xs leading-5 text-muted">Coverage counts matches with likely technologies. It doesn’t measure proficiency or guarantee suitability.</p>}
        </section>
        {live && <TaskEvidence difficulty={live.difficulty} technologies={live.technologies} />}
        {issue.evidence && <section className="border-t border-line py-6">
          <h3 className="text-lg font-semibold">Analysis evidence</h3>
          <dl className="mt-3 grid gap-5 text-sm leading-relaxed sm:grid-cols-2">
            <div>
              <dt className="font-semibold">{issue.risk} conflict risk</dt>
              <dd className="mt-1 text-muted">{issue.evidence.risk}</dd>
            </div>
            <div>
              <dt className="font-semibold">Estimated difficulty · {issue.difficulty}</dt>
              <dd className="mt-1 text-muted">{issue.evidence.difficulty}</dd>
            </div>
          </dl>
        </section>}
        {suggestedComment && <SuggestedComment key={`${issue.repository}#${issue.number}`} initialText={suggestedComment} />}
      </div>
    </section>
  )
}
