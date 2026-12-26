import { CircleCheck, CircleHelp, Clock3, OctagonPause, TriangleAlert } from 'lucide-react'

const styles = {
  invite: [CircleCheck, 'Next step', 'border-accent/30 bg-accent/5 text-accent'],
  review: [Clock3, 'Check first', 'border-amber-300/30 bg-amber-300/5 text-amber-300'],
  caution: [TriangleAlert, 'Competing activity', 'border-rose-300/30 bg-rose-300/5 text-rose-300'],
  paused: [OctagonPause, 'Contributions paused', 'border-rose-300/30 bg-rose-300/5 text-rose-300'],
  unknown: [CircleHelp, 'More information needed', 'border-slate-500 bg-slate-400/5 text-slate-300'],
  closed: [CircleCheck, 'Issue closed', 'border-violet-300/30 bg-violet-300/5 text-violet-300'],
}

function tone(assessment) {
  if (!assessment) return 'review' // The fictional issue asks users to confirm availability.
  const code = assessment.recommendationCode
  if (code === 'CLOSED') return 'closed'
  if (code === 'CONTRIBUTIONS_PAUSED') return 'paused'
  if (code === 'NO_COMPETITION') return 'invite'
  if (['ASSIGNED', 'RECENT_IN_PROGRESS', 'RECENT_PR_SUBMITTED'].includes(code)) return 'caution'
  if (['OPEN_PR', 'RECENT_INTERESTED', 'RECENT_ASSIGNMENT_REQUESTED', 'AGING_COMMITMENT',
    'STALE_COMMITMENT', 'ASSIGNMENT_REQUIRED', 'ASSIGNMENT_WAIVED', 'DISCUSSION_REQUIRED',
    'HISTORICAL_GUIDANCE', 'EXISTING_WORK'].includes(code)) return 'review'
  return 'unknown'
}

export default function Recommendation({ assessment, action, preparation, reason, onEvidence }) {
  const [Icon, label, color] = styles[tone(assessment)]
  const guidance = assessment?.teamGuidance.history.find(item =>
    item.status === 'ACTIVE' && item.category === assessment.recommendationCode)
  const rationale = guidance?.explanation ?? (!assessment || assessment.recommendationCode === assessment.reasonCode ? reason : null)
  return (
    <section aria-label="Recommended next action" className={'mb-5 flex gap-3 rounded-xl border p-4 ' + color}>
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wider uppercase">{label}</p>
        <h3 className="mt-1 text-base leading-snug font-semibold text-ink sm:text-lg">{action}</h3>
        {rationale && <p className="mt-1 text-sm leading-relaxed text-slate-300">{rationale}</p>}
        {preparation.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-300">
            {preparation.map(step => <li key={step}>{step}</li>)}
          </ul>
        )}
        {assessment && <button type="button" aria-controls="risk-evidence" onClick={onEvidence}
          className="mt-1 min-h-10 cursor-pointer text-sm font-medium underline decoration-current/50 underline-offset-4 hover:decoration-current">
          Why this assessment?
        </button>}
      </div>
    </section>
  )
}
