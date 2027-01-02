const beats = {
  star: 48,
  ode: 64,
  bach: 140,
  elise: 187.5,
  minuet: 192,
  farmer: 80.5,
  arabesque: 110,
  minor: 192,
  melody: 96,
  candour: 152,
  rain: 101,
  leaf: 96,
  dream: 129,
  sonata: 584,
  turca: 447,
  moonlight: 276,
}
function second(w, q) {
  const phrase = ['arabesque', 'turca'].includes(w.id)
    ? 8
    : w.id === 'bach'
      ? 32
      : ['elise', 'minuet', 'minor', 'leaf'].includes(w.id)
        ? 12
        : 16
  const breaths = w.id === 'star' ? 0.06 : w.id === 'ode' ? 0.13 : 0.08
  return (
    (q * 60) / w.tempo +
    Math.floor(q / phrase) * breaths +
    Math.max(0, q - beats[w.id] + 4) ** 2 * (w.id === 'bach' ? 0.046 : 0.024)
  )
}
export const duration = (w) => second(w, beats[w.id]) + 0.46
export function timeline(data, w) {
  return data.notes.map((n) => {
    const t = second(w, n.q),
      len = second(w, n.q + n.d) - t
    return {
      ...n,
      work: w.id,
      t,
      vel:
        n.vel *
        (n.hand === '左手'
          ? ['bach', 'farmer', 'arabesque'].includes(w.id)
            ? 1.08
            : 0.86
          : w.id === 'ode'
            ? 1.08
            : 1),
      ring: n.hold ? second(w, n.hold) - t : 0,
      len:
        len * (w.id === 'star' ? 0.91 : 0.99) + (w.id === 'bach' ? 0.055 : 0),
    }
  })
}
