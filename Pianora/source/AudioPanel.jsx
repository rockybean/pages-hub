import React, { useEffect, useRef, useState } from 'react'
import { sessionInfo, context, loadPiano, sound, monitoring } from './audio'
import { measure, voiceGain } from './mixer'
import { Voice, gesture, cancelVoice } from './soundscape'
import { score, works } from './score'
const sliders = [
  ['master', '主音量'],
  ['volume', '钢琴演奏'],
  ['musicVol', '音乐聆听'],
  ['voiceVol', '教学语音'],
  ['tick', '节拍器'],
  ['uiVol', '交互音效'],
]
export default function AudioPanel({ cfg, update, studio, stop }) {
  const [stats, show] = useState(null),
    [opened, expand] = useState(false),
    [message, say] = useState('')
  const active = useRef({ stops: [] })
  useEffect(() => {
    if (!opened) return
    const id = setInterval(() => show(measure()), 120)
    return () => clearInterval(id)
  }, [opened])
  function reset() {
    const s = active.current
    clearTimeout(s.timer)
    s.stops.forEach((f) => f())
    active.current = { stops: [] }
  }
  useEffect(() => reset, [])
  async function preview(label) {
    reset()
    if (monitoring() || studio) {
      say('请先退出练习并断开输入，避免试听干扰识音。')
      return
    }
    cancelVoice()
    stop()
    const s = active.current
    try {
      const a = context()
      await a.resume()
      if (s !== active.current) return
      let span = 0.6
      const music = label === '音乐播放'
      if (label === '交互音效') gesture('heart', cfg.uiVol)
      else if (label === '节拍器') {
        gesture('strong', cfg.tick)
        gesture('weak', cfg.tick, a.currentTime + 0.38)
      } else {
        say('正在载入采样…')
        const notes = music
          ? (
              await score(
                works.find((w) => w.id === 'star'),
                1000,
                cfg,
              )
            ).notes
              .filter((n) => n.q < 4)
              .map((n) => ({ ...n, work: 'star' }))
          : (label === '钢琴单音' ? [60] : [60, 64, 67]).map((m) => ({
              m,
              vel: 0.68,
              q: 0,
              d: 1.2,
            }))
        await loadPiano(notes)
        if (s !== active.current || monitoring()) return
        const start = a.currentTime + 0.01
        for (const n of notes) {
          s.stops.push(
            sound(n, start + n.q * 0.72, n.d * 0.72, 1, music ? 'music' : null),
          )
          span = Math.max(span, (n.q + n.d) * 0.72 + 0.4)
        }
      }
      say(label + ' · 试听中')
      s.timer = setTimeout(() => say(''), span * 1000)
    } catch {
      if (active.current === s)
        say('试听失败，请检查采样加载及浏览器声音权限。')
    }
  }
  return (
    <section className="audioPanel">
      <h3>声音</h3>
      {sliders.map(([k, title]) => (
        <label key={k}>
          {title}
          <output>{Math.round(cfg[k] * 100)}%</output>
          <input
            type="range"
            aria-label={title}
            min={0}
            max={1}
            step={0.01}
            value={cfg[k]}
            onChange={(e) => update({ ...cfg, [k]: +e.target.value })}
          />
        </label>
      ))}
      <h4>声音测试</h4>
      <div className="audition">
        {['钢琴单音', '钢琴和弦', '音乐播放', '节拍器', '交互音效'].map(
          (title) => (
            <button key={title} onClick={() => preview(title)}>
              {title}
            </button>
          ),
        )}
        <Voice
          cfg={{ ...cfg, voice: true }}
          text="先放松手腕，轻轻按下琴键，听一听声音怎样渐渐消失。"
        />
      </div>
      <small role="status">{message}</small>
      <details onToggle={(e) => expand(e.currentTarget.open)}>
        <summary>专业音频诊断</summary>
        {stats ? (
          <>
            <p>
              系统路由 · {sessionInfo()}
              <br />
              {stats.state} · {stats.rate} Hz ·{' '}
              {stats.peak === '−∞' ? '当前窗口静音' : '检测到输出'}
              <br />
              峰值 {stats.peak} dBFS · 短窗均方根 {stats.rms} dBFS
            </p>
            <p>
              单键音源增益 ×{voiceGain({ vel: 0.68 }, false).toFixed(2)}
              <br />
              钢琴 / 乐段试听 / 节拍 / 音效 / 主输出
              <br />
              {stats.gains.join(' / ')}
            </p>
          </>
        ) : (
          <p>播放声音后可查看数据。</p>
        )}
        <small>
          麦克风退出后如声音仍小，请检查系统媒体音量及蓝牙输出。此处测量演奏与试听输出，不包含原生整曲播放、系统语音和设备音量。
          <a
            href={
              import.meta.env.MODE === 'candidate'
                ? './report.html'
                : './report-111.html'
            }
            target="_blank"
            rel="noreferrer"
          >
            全曲响度与真峰值
          </a>
        </small>
      </details>
    </section>
  )
}
