import { GitPullRequest } from 'lucide-react'

export default function App() {
  return (
    <main className="grid min-h-svh place-items-center bg-stone-50 px-6 py-12 text-center text-stone-950">
      <div>
        <GitPullRequest
          aria-hidden="true"
          className="mx-auto mb-6 size-14 rounded-2xl bg-teal-900 p-3 text-teal-50"
        />
        <h1 className="text-5xl font-semibold tracking-tight sm:text-7xl">IssueWise</h1>
        <p className="mt-4 text-lg text-stone-600 sm:text-xl">Know Before You Contribute.</p>
      </div>
    </main>
  )
}
