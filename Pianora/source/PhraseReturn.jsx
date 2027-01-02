import React, { useState, useEffect } from 'react'
import { context, loadPiano, sound, blockPlayback } from './audio'
import Keys from './Keys'

// A score rendition, never described as a recording of the learner.
export function PhraseReturn({ report: r, cfg }) {
  const [on, play] = useState(r.heard && r.stage < 4 && r.to - r.from < 8)
  const [held, light] = useState([]),
    [error, warn] = useState('')
  useEffect(() => {
    if (!on) return
    const ac = context(),
      stops = []
    let done = false,
      timer
    const stop = () => {
      done = true
      clearInterval(timer)
      stops.forEach((f) => f())
      blockPlayback(false, 'return')
    }
    function cancel() {
      play(false)
    }
    document.addEventListener('visibilitychange', cancel)
    blockPlayback(true, 'return')
    async function listen() {
      await loadPiano(r.reference)
      if (done) return
      const origin = ac.currentTime + 0.15,
        unit = 60 / r.tempo,
        first = r.reference[0].q
      const ns = r.reference.map((n) => ({
        ...n,
        start: (n.q - first) * unit,
        end: (n.q - first + n.d) * unit,
      }))
      const last = Math.max(...ns.map((n) => n.end))
      let i = 0,
        prior = ''
      timer = setInterval(() => {
        const now = ac.currentTime - origin
        while (i < ns.length && ns[i].start <= now + 0.12) {
          const n = ns[i++]
          stops.push(sound(n, origin + n.start, n.d * unit))
        }
        const keys = ns
          .filter((n) => n.start <= now && n.end > now)
          .map((n) => n.m)
        if (keys.join() !== prior) {
          prior = keys.join()
          light(keys)
        }
        if (now >= last) play(false)
      }, 22)
    }
    listen().catch(() => {
      if (!done) {
        warn('钢琴采样加载失败，请重试。')
        play(false)
      }
    })
    return () => {
      document.removeEventListener('visibilitychange', cancel)
      stop()
    }
  }, [on])
  return (
    <div className="phraseReturn">
      <button
        className="outlined"
        onClick={() => {
          warn('')
          play(!on)
        }}
      >
        {on ? '停止聆听' : '连起来听一遍'}
      </button>
      {on && (
        <Keys
          guide
          lit={held}
          range={r.reference.slice(0, 12).map((n) => n.m)}
        />
      )}
      {error && <p>{error}</p>}
    </div>
  )
}
