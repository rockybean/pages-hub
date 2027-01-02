// A take has its own monotonic clock. Stops and pedal releases remain separate
// from note ons so a held key cannot be mistaken for another strike.
export function closeNotes(events, length) {
  const held = new Map(),
    ring = [],
    notes = []
  let pedal = false
  function end(n, at) {
    n.end = Math.max(n.at + 0.012, at)
  }
  function release(n, t) {
    n.off = Math.max(t, n.at + 0.012)
    if (pedal) ring.push(n)
    else end(n, t)
  }
  for (const e of events) {
    const at = Math.max(0, e.at)
    if (e.pedal != null) {
      pedal = e.pedal >= 64
      if (!pedal) for (const n of ring.splice(0)) end(n, at)
      continue
    }
    if (!e.m) continue
    if (e.off) {
      const n = held.get(e.id)
      if (n) release(n, at)
      held.delete(e.id)
      continue
    }
    if (e.state && e.state !== 'confirmed') continue
    const n = { m: e.m, vel: e.strength ?? 0.68, at, tone: e.tone }
    held.set(e.id, n)
    notes.push(n)
  }
  for (const n of held.values()) release(n, length)
  for (const n of ring) end(n, length)
  return notes
}
export async function midiBlob(events, seconds) {
  const lib = await import('@tonejs/midi'),
    m = new (lib.Midi || lib.default.Midi)(),
    t = m.addTrack()
  for (const n of closeNotes(events, seconds))
    t.addNote({
      midi: n.m,
      time: n.at,
      duration: n.off - n.at,
      velocity: Math.min(1, n.vel),
    })
  for (const e of events)
    if (e.pedal != null)
      t.addCC({ number: 64, time: e.at, value: e.pedal / 127 })
  t.addCC({ number: 64, time: seconds, value: 0 })
  return new Blob([m.toArray()], { type: 'audio/midi' })
}
