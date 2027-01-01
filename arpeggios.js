// Mark only notated piano rolls. Match Partwise MusicXML on the quarter-note
// axis, including staff rewind and division changes. Preserve all original pitches.
export function readArpeggios(xml) {
  const positions = []
  if (!xml.includes('arpeggiate')) return positions
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  for (const part of doc.querySelectorAll('score-partwise > part')) {
    let div = 1,
      bar = 0
    for (const measure of part.querySelectorAll(':scope > measure')) {
      bar++
      let q = 0,
        on = 0
      for (const el of measure.children) {
        const length =
          Number(el.querySelector('duration')?.textContent || 0) / div
        if (el.localName === 'attributes')
          div = Number(el.querySelector('divisions')?.textContent || div)
        else if (el.localName === 'backup') q -= length
        else if (el.localName === 'forward') q += length
        else if (el.localName === 'note') {
          if (!el.querySelector('chord')) {
            on = q
            q += length
          }
          const mark = el.querySelector('arpeggiate')
          if (mark)
            positions.push({
              bar,
              q: on,
              direction: mark.getAttribute('direction') === 'down' ? -1 : 1,
            })
        }
      }
    }
  }
  return positions
}
