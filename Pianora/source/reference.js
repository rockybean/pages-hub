// Matching is only run after capture has ended. The recognition worker
// never receives the benchmark reference, the expected pitch or a score.
export function compareReference(reference, observed, tolerance = 90) {
  const byTime = (a, b) => a.t - b.t
  const left = [...reference].sort(byTime)
  const right = observed.filter((n) => n.confirmed).sort(byTime)
  // Per-key ordered matching on a symmetric window maximizes cardinality
  // even when successive re-attacks have overlapping windows.
  let matched = 0,
    error = 0
  const delays = [],
    misses = [],
    extra = []
  const buckets = new Map()
  for (const n of right) {
    if (!buckets.has(n.m)) buckets.set(n.m, [])
    buckets.get(n.m).push(n)
  }
  for (const ref of left) {
    const queue = buckets.get(ref.m)
    while (queue?.[0]?.t < ref.t - tolerance) extra.push(queue.shift())
    if (!queue?.length || queue[0].t > ref.t + tolerance) {
      misses.push(ref)
      continue
    }
    const n = queue.shift()
    matched++
    error += Math.abs(n.t - ref.t)
    if (Number.isFinite(n.received)) delays.push(n.received - ref.t)
  }
  for (const queue of buckets.values()) extra.push(...queue)
  delays.sort((a, b) => a - b)
  return {
    reference: left.length,
    detected: right.length,
    matched,
    misses,
    extra: extra.sort(byTime),
    pending: observed.length - right.length,
    mae: matched ? error / matched : null,
    p95: delays.length ? delays[Math.ceil(0.95 * delays.length) - 1] : null,
    tolerance,
  }
}
