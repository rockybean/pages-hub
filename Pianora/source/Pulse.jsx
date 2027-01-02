import React, { useEffect, useRef, useState } from 'react'
import { context, monitoring } from './audio'
import { channel } from './mixer'
const defaults = {
  bpm: 76,
  beats: 4,
  unit: 4,
  division: 1,
  lead: 0,
  rise: 0,
  wood: 0,
  digital: false,
}
function click(ac, t, style, accent, gain) {
  const dur = [0.064, 0.031, 0.096][style],
    buffer = ac.createBuffer(1, Math.round(ac.sampleRate * dur), ac.sampleRate),
    x = buffer.getChannelData(0)
  let z = 53
  for (let i = 0; i < x.length; i++) {
    z = (z * 16807) % 2147483647
    const s = i / ac.sampleRate,
      f = (accent === 1 ? 1.32 : 1) * [775, 1430, 540][style],
      a = s * 2 * Math.PI * f
    x[i] =
      0.55 *
      accent *
      Math.exp((-7 * s) / dur) *
      (Math.sin(a) +
        0.32 * Math.sin(1.63 * a) +
        [0.42, 0.91, 0.04][style] * (z / 1073741824 - 1))
  }
  const src = ac.createBufferSource()
  src.buffer = buffer
  src.connect(gain)
  src.start(t)
}
// Sound is scheduled on the audio clock. The frame callback only reads its transport.
export function Pulse({ cfg, save, compact = false }) {
  const [running, run] = useState(false),
    [beat, set] = useState(null),
    [error, warn] = useState(''),
    arm = useRef(),
    taps = useRef([])
  const { bpm, beats, unit, division, lead, rise, wood, digital } = {
    ...defaults,
    ...cfg.pulse,
  }
  function edit(v) {
    save({ ...cfg, pulse: { ...defaults, ...cfg.pulse, ...v } })
  }
  function tap() {
    const t = performance.now()
    let a = taps.current
    if (t - a.at(-1) > 3000) a.length = 0
    a.push(t)
    if (a.length > 6) a.shift()
    if (a.length > 1)
      edit({
        bpm: Math.max(
          20,
          Math.min(240, Math.round((60000 * (a.length - 1)) / (t - a[0]))),
        ),
      })
  }
  useEffect(() => {
    if (!running) {
      set(null)
      return
    }
    const ac = context(),
      output = ac.createGain(),
      queue = []
    output.connect(channel(ac, 'tick'))
    let next = ac.currentTime + 0.062,
      i = 0,
      frame,
      current
    function schedule() {
      const now = ac.currentTime
      if (next < now - 0.005) {
        warn('节拍时钟中断，请重新开始。')
        run(false)
        return
      }
      while (next < now + 0.125) {
        const k = Math.floor(i / division),
          sub = i % division,
          tempo = Math.min(
            240,
            bpm + rise * Math.max(0, Math.floor(k / beats) - lead),
          ),
          dt = 60 / tempo
        if (!sub) queue.push({ t: next, k, dt, tempo })
        if (!monitoring())
          click(ac, next, wood, sub ? 0.27 : k % beats === 0 ? 1 : 0.59, output)
        i++
        next += dt / division
      }
    }
    function draw() {
      const t = ac.currentTime
      let newly = false
      while (queue[0]?.t <= t) {
        current = queue.shift()
        newly = true
      }
      if (newly) set(current)
      if (arm.current && current)
        arm.current.setAttribute(
          'transform',
          'rotate(' +
            24 *
              Math.cos(Math.PI * (current.k + (t - current.t) / current.dt)) +
            ' 110 184)',
        )
      frame = requestAnimationFrame(draw)
    }
    schedule()
    draw()
    const timer = setInterval(schedule, 24)
    return () => {
      clearInterval(timer)
      cancelAnimationFrame(frame)
      output.disconnect()
    }
  }, [running, bpm, beats, division, lead, rise, wood])
  return (
    <section className={'pulse108 ' + (compact ? 'inlinePulse' : '')}>
      {!compact && !digital && (
        <svg viewBox="0 0 220 226" aria-label="机械节拍器">
          <defs>
            <linearGradient id="oak">
              <stop stopColor="#3e2b20" />
              <stop offset=".42" stopColor="#996646" />
              <stop offset=".7" stopColor="#775038" />
              <stop offset="1" stopColor="#34221c" />
            </linearGradient>
          </defs>
          <path
            fill="url(#oak)"
            d="M32 207L80 14Q110 9 140 14L188 207V217H32Z"
          />
          <path
            fill="#2b302b"
            stroke="#c1a070"
            strokeWidth="2"
            d="M49 196L87 24H133L171 196Z"
          />
          <path fill="#ebddbf" d="M97 35h26l9 126H88Z" />
          {Array.from({ length: 22 }, (_, i) => (
            <path
              key={i}
              d={
                'M' +
                (i % 3 ? 104 : 97) +
                ' ' +
                (43 + i * 5) +
                'H' +
                (i % 3 ? 116 : 123)
              }
              stroke="#86704f"
            />
          ))}
          <g ref={arm}>
            <rect x="108" y="7" width="4" height="179" fill="#d7bb82" />
            <rect
              x="99"
              y={31 + (112 * (bpm - 20)) / 220}
              width="22"
              height="18"
              rx="3"
              fill="#b29257"
              stroke="#f4e2b8"
            />
            <circle cx="110" cy="184" r="8" fill="#d7bb82" />
          </g>
        </svg>
      )}
      <div>
        <div className="pulseNum">
          {beat?.tempo ?? bpm}{' '}
          <small>
            BPM · {beats}/{unit}
          </small>
        </div>
        <div className="beats108">
          {Array.from({ length: beats }, (_, i) => (
            <b key={i} className={beat?.k % beats === i ? 'hit' : ''}>
              {i + 1}
            </b>
          ))}
        </div>
        {beat?.k < lead * beats && '预备拍'}
        <input
          aria-label="节拍速度"
          type="range"
          min="20"
          max="240"
          value={bpm}
          onChange={(e) => edit({ bpm: +e.target.value })}
        />
        <div className="rTools">
          <button
            className="primary"
            onClick={() => {
              context()
              warn('')
              run(!running)
            }}
          >
            {running ? '停止节拍' : '开始节拍'}
          </button>
          <button onClick={tap}>点击测速</button>
          {!compact && (
            <button onClick={() => edit({ digital: !digital })}>
              {digital ? '机械模式' : '数字模式'}
            </button>
          )}
        </div>
        <details>
          <summary>拍号、细分与音色</summary>
          <div className="rTools">
            {[
              ['beats', '每小节', 12],
              ['unit', '拍值', [2, 4, 8, 16]],
              ['division', '每拍细分', 4],
              ['lead', '预备小节', [0, 1, 2, 4]],
              ['rise', '每小节提速', [0, 1, 2, 3, 5]],
              ['wood', '声音', [0, 1, 2]],
            ].map(([k, l, a]) => (
              <label key={k}>
                {l}
                <select
                  value={cfg.pulse?.[k] ?? defaults[k]}
                  onChange={(e) => edit({ [k]: +e.target.value })}
                >
                  {(typeof a === 'number'
                    ? Array.from({ length: a }, (_, i) => i + 1)
                    : a
                  ).map((i) => (
                    <option key={i} value={i}>
                      {k === 'wood'
                        ? ['木质', '清脆', '柔和'][i]
                        : k === 'unit'
                          ? '1/' + i
                          : i}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              音量{' '}
              <input
                type="range"
                min="0"
                max="100"
                value={cfg.tick * 100}
                onChange={(e) => save({ ...cfg, tick: e.target.value / 100 })}
              />
            </label>
          </div>
        </details>
        {monitoring() && <p>麦克风工作时仅显示节拍。</p>}
        {error}
      </div>
    </section>
  )
}
