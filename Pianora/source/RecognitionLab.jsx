import React, { useState, useRef, useEffect } from 'react'
import { useBus } from './main'
import { Keyboard } from './Diagnostics'
import { name, disconnect, currentPhase } from './audio'
import { breakdown, classify, confirmed } from './match'

const keys = Array.from({ length: 88 }, (_, i) => [21 + i])
const trials = {
  '88 键逐音': keys,
  相邻半音: [[60], [61], [62], [63], [64]],
  八度辨别: [[48], [60], [72], [60, 72]],
  双音: [
    [48, 55],
    [60, 64],
    [63, 66],
  ],
  三音和弦: [
    [48, 52, 55],
    [60, 64, 67],
    [57, 60, 64],
  ],
  复杂和弦: [
    [48, 55, 60, 64],
    [43, 50, 59, 62, 65],
  ],
  重复音: [[60], [60], [60], [60]],
  快速音型: [[60], [62], [64], [65], [67], [65], [64], [62], [60]],
  踏板余音: [
    [48, 55],
    [64, 67],
    [62, 65],
  ],
  弱音与强音: [[60], [60]],
}
export default function RecognitionLab({
  cfg,
  status,
  link,
  error,
  calibrate,
}) {
  const [kind, select] = useState(Object.keys(trials)[0]),
    [index, move] = useState(0),
    [log, setLog] = useState([]),
    [part, setPart] = useState([]),
    [phase, setPhase] = useState(currentPhase)
  const batch = useRef([]),
    timer = useRef(),
    cursor = useRef(0),
    pedal = useRef(false),
    last = useRef(),
    strength = useRef()
  const plan = trials[kind],
    goal = plan[index]
  function clear() {
    clearTimeout(timer.current)
    batch.current = []
  }
  function reset(start = 0) {
    clear()
    cursor.current = start
    move(start)
    last.current = null
    strength.current = null
    setLog([])
    setPart([])
    pedal.current = false
  }
  useEffect(() => clear, [])
  useBus('phase', setPhase)
  useBus('clear', () => reset())
  function flush() {
    const got = batch.current,
      i = cursor.current,
      keys = plan[i]
    clear()
    if (!got.length || !keys) return
    const info = breakdown({ keys }, got)
    let result = info.pending.length ? '暂未确认' : classify({ keys }, got)
    const e = got[0],
      gap =
        last.current == null ? null : Math.round(1000 * (e.t - last.current))
    last.current = e.t
    if (
      result === '正确' &&
      kind === '踏板余音' &&
      cfg.type === 3 &&
      !e.sustain
    )
      result = '未收到踏板按下'
    if (result === '正确' && kind === '弱音与强音') {
      if (i === 0) strength.current = e.strength
      else if (!(e.strength > strength.current)) result = '第二次输入未增强'
    }
    if (result === '正确') {
      cursor.current++
      move(cursor.current)
    }
    setLog((rows) =>
      [{ result, keys, info, gap, level: e.strength }, ...rows].slice(0, 160),
    )
    setPart([])
  }
  useBus('input', (e) => {
    if (!status || e.source === 'screen' || e.off) return
    if (e.pedal != null) {
      pedal.current = e.pedal >= 64
      return
    }
    if (!plan[cursor.current]) return
    if (confirmed(e))
      batch.current = batch.current.filter(
        (n) => n.m !== e.m || confirmed(n) || e.t - n.t > 0.14,
      )
    if (
      batch.current.length &&
      (e.t - batch.current[0].t > 0.14 ||
        batch.current.some((n) => e.m === n.m))
    )
      flush()
    if (!plan[cursor.current]) return
    batch.current.push({ ...e, sustain: pedal.current })
    setPart([...batch.current])
    clearTimeout(timer.current)
    timer.current = setTimeout(
      flush,
      Math.max(12, 145 - 1000 * (e.t - batch.current[0].t)),
    )
  })
  const shown = part.length
    ? breakdown({ keys: goal || [] }, part)
    : log[0]?.info
  return (
    <section className="lab">
      <p>
        {status?.label || '尚未连接'}　{phase}
      </p>
      <button
        className="outlined"
        onClick={() => (status ? disconnect() : link())}
      >
        {status ? '断开设备' : '连接设备'}
      </button>
      <button onClick={calibrate}>重新校准</button>
      {error && <p className="error">{error}</p>}
      <label>
        选择项目　
        <select
          aria-label="测试项目"
          value={kind}
          onChange={(e) => {
            select(e.target.value)
            reset()
          }}
        >
          {Object.keys(trials).map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {plan === keys && (
        <label>
          定位琴键　
          <select
            aria-label="定位琴键"
            value={Math.min(87, index)}
            onChange={(e) => reset(+e.target.value)}
          >
            {keys.map(([m], i) => (
              <option key={m} value={i}>
                {name(m)}
              </option>
            ))}
          </select>
        </label>
      )}
      <h2>
        {goal
          ? (goal.length > 1 ? '同时弹 ' : '弹 ') + goal.map(name).join('、')
          : '已到本项末尾'}
      </h2>
      <small>
        本轮正确 {log.filter((x) => x.result === '正确').length} 组　已尝试{' '}
        {log.length} 组
      </small>
      {kind === '弱音与强音' && (
        <p>
          {index ? '比第一次弹得更响' : '先轻弹一次'}
          。仅比较两次输入的相对强度。
        </p>
      )}
      {kind === '踏板余音' && (
        <p>踩住踏板，依次弹各组。麦克风仅检测新音，MIDI 另检查 CC64。</p>
      )}
      {kind === '八度辨别' && <p>可故意弹高一个八度，观察目标是否仍然保留。</p>}
      <Keyboard active={shown?.keys || []} pending={shown?.pending || []} />
      <p aria-live="polite">
        {part.length ? '正在确认' : log[0]?.result || '等待输入'}　
        {shown?.keys.map(name).join('、')}
      </p>
      {shown?.missing.length > 0 && (
        <p>还需确认 {shown.missing.map(name).join('、')}</p>
      )}
      <button onClick={() => reset()}>重新测试</button>
      <p>
        图中仅显示实际输入。每组按独立起音核对，静音不计。此处不写入课程成绩。
      </p>
      <details>
        <summary>本轮输入明细</summary>
        {log.map((x, i) => (
          <p key={i}>
            目标 {x.keys.map(name).join('、')} · {x.result} · 输入{' '}
            {x.info.keys.map(name).join('、') || '待确认'}{' '}
            {x.gap != null ? ' · 间隔 ' + x.gap + ' ms' : ''}{' '}
            {Number.isFinite(x.level)
              ? ' · 相对强度 ' + x.level.toPrecision(3)
              : ''}
          </p>
        ))}
      </details>
    </section>
  )
}
