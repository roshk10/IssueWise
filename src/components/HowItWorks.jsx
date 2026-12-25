import { ClipboardPaste, ListChecks, Signpost } from 'lucide-react'

const steps = [
  { icon: ClipboardPaste, title: 'Paste an issue URL', detail: 'Copy the link from a public GitHub issue.' },
  { icon: ListChecks, title: 'Review activity and requirements', detail: 'Check who’s interested, the difficulty and which skills you’ll need.' },
  { icon: Signpost, title: 'Decide your next step', detail: 'Start work, ask about availability or explore another issue.' },
]

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-16 sm:py-20" aria-labelledby="steps-title">
      <h2 id="steps-title" className="text-center text-3xl font-semibold tracking-tight">How it works</h2>
      <ol className="mt-9 grid gap-8 md:grid-cols-3">
        {steps.map(({ icon: Icon, title, detail }, index) => (
          <li key={title}>
            <div className="flex items-center gap-3 text-accent">
              <Icon size={22} aria-hidden="true" />
              <span className="font-mono text-sm">0{index + 1}</span>
            </div>
            <h3 className="mt-3 font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-muted">{detail}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
