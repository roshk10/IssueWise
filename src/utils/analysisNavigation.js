// Native anchors handle scrolling. Remove stale targets without adding history entries.
export function syncAnalysisFragment({ location, history }, issue) {
  const target = issue ? (issue.isSample ? '#sample' : '#analysis') : ''
  if (['#sample', '#analysis'].includes(location.hash) && location.hash !== target) {
    history.replaceState(history.state, '', location.pathname + location.search)
  }
}
