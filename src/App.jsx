import { GitPullRequest } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { fetchIssue } from './services/githubApi'
import SkillPicker from './components/SkillPicker'
import { loadSkills } from './utils/skillStorage'
import { syncAnalysisFragment } from './utils/analysisNavigation'
import { clearAnalysisHistory, finishAnalysis } from './utils/issueHistoryStorage'
import IssueForm from './components/IssueForm'
import AnalysisDashboard from './components/AnalysisDashboard'
import { sampleIssue } from './data/sampleIssue'
import HowItWorks from './components/HowItWorks'

function Brand() {
  return (
    <span className="inline-flex items-center gap-1.5 font-bold tracking-tight sm:gap-2">
      <GitPullRequest aria-hidden="true" className="size-6 text-accent" strokeWidth={2.5} />
      IssueWise
    </span>
  )
}

export default function App() {
  const [selectedSkills, setSelectedSkills] = useState(loadSkills)
  const [analysis, setAnalysis] = useState({ status: 'initial', issue: sampleIssue })
  const [historyMessage, setHistoryMessage] = useState('')
  const active = useRef(null)

  useEffect(() => () => active.current?.abort(), [])

  useEffect(() => {
    const sync = () => syncAnalysisFragment(window, analysis.issue)
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [analysis.issue])

  function clearHistory() {
    if (!window.confirm('Clear analysis history for all issues in this browser? Your saved skills will be kept.')) return
    if (!clearAnalysisHistory()) {
      setHistoryMessage('Couldn’t clear analysis history in this browser.')
      return
    }
    setHistoryMessage('Analysis history cleared.')
    setAnalysis(current => current.result
      ? { ...current, result: { ...current.result, visit: null } }
      : current)
  }

  function reset(demo = false) {
    active.current?.abort()
    active.current = null
    setAnalysis(demo ? { status: 'demo', issue: sampleIssue } : { status: 'idle' })
  }

  async function analyze(url) {
    if (active.current) return
    if (!url) {
      setAnalysis({ status: 'invalid', message: 'Paste a GitHub issue URL to continue.' })
      return
    }
    const controller = new AbortController()
    setHistoryMessage('')
    active.current = controller
    setAnalysis({ status: 'loading' })
    try {
      const issue = await fetchIssue(url, controller.signal)
      if (active.current !== controller || controller.signal.aborted) return
      const result = finishAnalysis(issue, controller.signal)
      setAnalysis({ status: issue.partial ? 'partial' : 'success', issue, result })
    } catch (error) {
      if (!controller.signal.aborted) setAnalysis({ status: error.code || 'error', message: error.message })
    } finally {
      if (active.current === controller) active.current = null
    }
  }

  return (
    <>
      <header className="border-b border-line">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-lg sm:px-8 sm:text-xl">
          <Brand />
          <div className="flex items-center gap-4 text-sm font-medium sm:gap-8">
            <a href="#how-it-works" className="text-muted hover:text-ink">How it works</a>
            <a href="#sample" onClick={() => reset(true)} className="rounded-lg border border-line bg-surface px-3 py-2 hover:border-accent sm:px-5">Try demo</a>
          </div>
        </nav>
      </header>
      <main>
        <section className="hero px-4 pt-16 pb-12 text-center sm:pt-20 sm:pb-16 lg:pt-24">
          <h1 className="text-[clamp(2.5rem,6vw,4.5rem)] leading-[1.08] font-bold tracking-[-0.055em] text-balance">
            Know Before You <span className="text-accent">Contribute.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-pretty text-muted sm:text-lg">
            Check contributor activity, issue complexity and skill requirements before you start working on a GitHub issue.
          </p>
          <IssueForm analysis={analysis} onSubmit={analyze} onEdit={() => reset()} onDemo={() => reset(true)} />
          <SkillPicker selected={selectedSkills} onChange={setSelectedSkills} />
        </section>
        <div className="mx-auto max-w-[960px] px-4 sm:px-8">
          <div id="sample" className="scroll-mt-8" tabIndex={-1}>
            {analysis.issue && <AnalysisDashboard issue={analysis.issue} result={analysis.result} selectedSkills={selectedSkills} />}
          </div>
          <HowItWorks />
        </div>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:px-8">
          <Brand />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <span>Analysis history is stored locally in this browser.</span>
            <button type="button" onClick={clearHistory} className="cursor-pointer py-2 underline underline-offset-4 hover:text-ink">
              Clear analysis history
            </button>
            <span role="status">{historyMessage}</span>
          </div>
          <p>Built for SWoC Season 7</p>
        </div>
      </footer>
    </>
  )
}
