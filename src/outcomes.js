// Bernoulli naive Bayes over role and tag tokens. Use presence evidence
// only, with Laplace smoothing, equal priors and a bounded tie-breaker.
function tokens(l) {
  return new Set(
    (l.role + ' ' + l.tags)
      .toLowerCase()
      .match(/[\p{L}\p{N}]{3,}/gu)
      ?.slice(0, 60) || [],
  )
}
export function trainOutcomes(leads) {
  const counts = [new Map(), new Map()],
    sizes = [0, 0]
  for (const l of leads) {
    const y = ['Client lost', 'Client won'].indexOf(l.stage)
    if (y < 0) continue
    sizes[y]++
    for (const t of tokens(l)) counts[y].set(t, (counts[y].get(t) || 0) + 1)
  }
  if (Math.min(...sizes) < 2) return () => 0
  return (l) => {
    let odds = 0
    for (const t of tokens(l)) {
      const [lost, won] = counts.map((c) => c.get(t) || 0)
      if (won + lost >= 2) odds += Math.log(((won + 1) * (sizes[0] + 2)) / ((lost + 1) * (sizes[1] + 2)))
    }
    return Math.round(3 * Math.tanh(odds / 2))
  }
}
