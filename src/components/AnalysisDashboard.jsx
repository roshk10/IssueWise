import {
  CircleDot, FlaskConical, Gauge, BookMarked,
  CircleCheck, CircleHelp, Signal, TriangleAlert, UserRound,
} from 'lucide-react'
import { useMemo } from 'react'
import { analyzeIssue } from '../utils/createIssueSnapshot'
import IssueChanges from './IssueChanges'
import { detectTechnologies } from '../utils/detectTechnologies'
import { estimateDifficulty } from '../utils/estimateDifficulty'
import IssueDescription from './IssueDescription'
import Recommendation from './Recommendation'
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

function showDetails(id) {
  const section = document.getElementById(id)
  section.open = true
  section.querySelector('summary').focus({ preventScroll: true })
  section.scrollIntoView({ block: 'start' })
}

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

export default function AnalysisDashboard({ issue, selectedSkills, result }) {
  const live = useMemo(() => {
    if (issue.isSample) return null
    return {
      ...(result ?? analyzeIssue(issue)),
      technologies: detectTechnologies(issue),
      difficulty: estimateDifficulty(issue),
    }
  }, [issue, result])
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
    <section id="analysis" tabIndex={-1} aria-labelledby="analysis-title" className="scroll-mt-8 wrap-anywhere rounded-2xl border border-line bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white/[0.02] px-5 py-4 sm:px-8">
        <h2 id="analysis-title" className="flex items-center gap-2 text-sm font-semibold">
          {issue.isSample && <FlaskConical size={17} className="text-accent" aria-hidden="true" />}
          {issue.isSample ? 'Sample analysis' : 'Live GitHub data'}
        </h2>
        {issue.isSample && <span className="text-xs text-muted">Fictional issue and activity</span>}
        {!issue.isSample && <time dateTime={issue.retrievedAt} className="text-xs text-muted">Retrieved {new Date(issue.retrievedAt).toLocaleString()}</time>}
      </header>
      <div className="p-4 sm:p-7">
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
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
            {issue.createdAt && <span>Created {new Date(issue.createdAt).toLocaleString()}</span>}
            {issue.updatedAt && <span>Updated {new Date(issue.updatedAt).toLocaleString()}</span>}
            <span>Comments · {issue.commentCount ?? 'Unknown'}</span>
            <button type="button" className="min-h-10 cursor-pointer text-sm text-accent hover:underline"
              aria-controls="issue-description" onClick={() => showDetails('issue-description')}>Read description</button>
          </div>
        )}
        <dl aria-label="Analysis summary" className="my-5 grid grid-cols-2 gap-y-4 border-t border-line pt-5 min-[900px]:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="min-w-0 border-line even:border-l even:pl-3 min-[900px]:not-first:border-l min-[900px]:not-first:pl-5">
              <dt className="flex items-center gap-1.5 text-xs text-muted sm:text-sm">
                <Icon size={16} aria-hidden="true" /> {label}
              </dt>
              <dd className={`mt-1.5 flex items-center gap-3 font-semibold sm:text-lg ${color ?? ''}`}>
                <span className={color ? 'lowercase first-letter:uppercase' : ''}>{value ?? 'Unknown'}</span>
              </dd>
            </div>
          ))}
          <div className="min-w-0 border-l border-line pl-3 min-[900px]:pl-5">
            <dt className="flex items-center gap-1.5 text-xs text-muted sm:text-sm">
              <Gauge size={16} aria-hidden="true" /> Skill coverage
            </dt>
            <dd aria-live="polite" className="mt-1.5 flex flex-wrap items-center gap-2 font-semibold">
              {coverage === null ? <span className="text-sm">{message}</span> : (
                <>
                  <span className="sm:text-lg">{coverage}%</span>
                  <span aria-hidden="true" className="h-1.5 w-16 overflow-hidden rounded-full bg-line">
                    <span className="block h-full rounded-full bg-accent" style={{ width: coverage + '%' }} />
                  </span>
                </>
              )}
            </dd>
          </div>
        </dl>
        {live && difficulty === 'UNKNOWN' && <p className="mb-4 text-sm text-muted">
          Difficulty unknown · {live.difficulty.primaryReason}
        </p>}
        {recommendation && (
          <Recommendation assessment={live?.assessment} action={recommendation} preparation={preparation}
            reason={live?.assessment.primaryReason ?? issue.reason}
            onEvidence={() => showDetails('risk-evidence')} />
        )}
        <IssueChanges sample={issue.isSample} visit={live?.visit} />
        <TeamGuidance guidance={teamGuidance} sample={issue.isSample} />
        {issue.isSample ? <IntentTimeline activity={issue.activity} /> : <GitHubActivity issue={issue} analysis={live.analysis} />}
        <RelatedPullRequests pullRequests={issue.pullRequests} notice={issue.timelineNotice} />
        <section className="space-y-2 border-t border-line py-5 text-sm">
          <h3 className="flex flex-wrap items-center justify-between gap-2 text-base font-semibold">
            Skill gap analysis
            {coverage !== null && <span className="text-accent">{coverage}%</span>}
          </h3>
          {coverage !== null && (
            <progress className="block h-1.5 w-full accent-accent" aria-label="Technology match" max="100" value={coverage} />
          )}
          {technologies.length > 0 && (
            <p><span className="mr-2 text-muted">Likely relevant technologies</span>{names(technologies)}</p>
          )}
          {coverage !== null ? (
            <>
              <p><span className="mr-2 font-medium text-accent">Matched {matched.length} of {matched.length + gaps.length}</span>{names(matched)}</p>
              <p><span className="mr-2 font-medium text-muted">Potential learning gaps</span>{names(gaps)}</p>
            </>
          ) : <p className="text-muted">{technologies.length
            ? 'Choose your skills above to compare them with these technologies.'
            : 'No supported technologies were reliably identified in the issue title, labels or description.'}</p>}
          {technologies.length > 0 && <p className="text-xs leading-5 text-muted">Coverage counts matches with likely technologies. It doesn’t measure proficiency or guarantee suitability.</p>}
        </section>
        {suggestedComment && <SuggestedComment key={`${issue.repository}#${issue.number}`} initialText={suggestedComment} />}
        {live && <section className="border-t border-line pt-5 text-sm">
          <h3 className="mb-2 text-base font-semibold">Details and evidence</h3>
          <IssueDescription description={issue.description} />
          <RiskEvidence assessment={live.assessment} />
          <TaskEvidence difficulty={live.difficulty} technologies={live.technologies} />
        </section>}
        {issue.evidence && <details className="border-t border-line pt-4">
          <summary className="cursor-pointer font-semibold text-accent">Analysis evidence</summary>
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
        </details>}
      </div>
    </section>
  )
}
