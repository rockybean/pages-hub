// A physical key may belong to two notated voices at the same instant.
// Keep its longest duration and all score memberships, strike only once.
export function unite(notes) {
  const result = new Map()
  for (const n of notes) {
    const key = n.q + ':' + n.m
    const prev = result.get(key)
    if (!prev) result.set(key, n)
    else
      result.set(key, {
        ...prev,
        d: Math.max(prev.d, n.d),
        layers: [
          ...new Set([
            ...(prev.layers ?? [prev.layer]),
            ...(n.layers ?? [n.layer]),
          ]),
        ],
        vel: Math.max(prev.vel ?? 0, n.vel ?? 0),
      })
  }
  return [...result.values()]
}
