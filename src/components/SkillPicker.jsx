import { useState } from 'react'
import { Check, ChevronDown, CodeXml, Plus } from 'lucide-react'
import { skills } from '../data/skills'
import { saveSkills } from '../utils/skillStorage'

export default function SkillPicker({ selected, onChange }) {
  const [saveFailed, setSaveFailed] = useState(false)

  function update(next) {
    onChange(next)
    setSaveFailed(!saveSkills(next))
  }

  return (
    <details className="group mx-auto mt-5 max-w-3xl rounded-xl border border-line bg-surface text-left text-sm">
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-2 rounded-xl px-4 py-3 hover:text-accent">
        <CodeXml size={18} aria-hidden="true" className="text-accent" />
        <span className="font-medium">Your skills <span className="text-muted">(optional)</span></span>
        <span className="ml-auto text-xs text-muted" aria-live="polite">{selected.length} selected</span>
        <ChevronDown size={16} aria-hidden="true" className="group-open:rotate-180" />
      </summary>
      <div className="border-t border-line px-4 pb-4">
        <div className="flex items-center justify-between gap-3 py-2 text-muted">
          <p>Choose technologies you know.</p>
          <button type="button" disabled={!selected.length} onClick={() => update([])}
            className="cursor-pointer py-2 text-accent hover:underline disabled:cursor-default disabled:text-muted">
            Clear
          </button>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Technologies you know">
          {skills.map(({ id, name }) => {
            const active = selected.includes(id)
            const Icon = active ? Check : Plus
            return (
              <button key={id} type="button" aria-pressed={active}
                onClick={() => update(active ? selected.filter(skill => skill !== id) : [...selected, id])}
                className="flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-page px-3 py-2 hover:border-muted aria-pressed:border-accent aria-pressed:bg-accent/10 aria-pressed:text-accent">
                <Icon size={14} aria-hidden="true" /> {name}
              </button>
            )
          })}
        </div>
        {saveFailed && <p role="status" className="mt-3 text-amber-300">Your browser couldn’t save these changes. They may be lost on refresh.</p>}
      </div>
    </details>
  )
}
