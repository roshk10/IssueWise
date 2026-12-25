import { GitPullRequest } from 'lucide-react'
import { useState } from 'react'
import SkillPicker from './components/SkillPicker'
import { loadSkills } from './utils/skillStorage'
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

  return (
    <>
      <header className="border-b border-line">
        <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 text-lg sm:px-8 sm:text-xl">
          <Brand />
          <div className="flex items-center gap-4 text-sm font-medium sm:gap-8">
            <a href="#how-it-works" className="text-muted hover:text-ink">How it works</a>
            <a href="#sample" className="rounded-lg border border-line bg-surface px-3 py-2 hover:border-accent sm:px-5">Try demo</a>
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
          <IssueForm />
          <SkillPicker selected={selectedSkills} onChange={setSelectedSkills} />
        </section>
        <div className="mx-auto max-w-[960px] px-4 sm:px-8">
          <AnalysisDashboard issue={sampleIssue} selectedSkills={selectedSkills} />
          <HowItWorks />
        </div>
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-6 text-sm text-muted sm:px-8">
          <Brand />
          <p>Built for SWoC Season 7</p>
        </div>
      </footer>
    </>
  )
}
