import React, { useRef, useState, useEffect } from 'react'
import { bus, name } from './audio'
import { compareReference } from './reference'
import { confirmed } from './match'
import { ratio } from './practice'
const clock = () => performance.timeOrigin + performance.now()
export default function Reference() {
  const [devices, list] = useState([]),
    [selected, select] = useState(''),
    [error, fail] = useState(''),
    [phase, set] = useState(''),
    [result, report] = useState(null),
    [count, show] = useState(0)
  const active = useRef(),
    mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      active.current?.cancel()
    }
  }, [])
  async function find() {
    fail('')
    try {
      const access = await navigator.requestMIDIAccess()
      const inputs = Array.from(access.inputs.values()).filter(
        (p) => p.state === 'connected',
      )
      if (!mounted.current) return
      list(inputs)
      select(inputs[0]?.id || '')
      if (!inputs.length) fail('没有发现 MIDI 输入，请接好数码钢琴再查找。')
    } catch {
      fail('无法访问 MIDI，请在网站设置中检查设备权限。')
    }
  }
  async function run() {
    if (active.current) return
    const port = devices.find((p) => p.id === selected)
    if (!port || port.state !== 'connected')
      return fail('MIDI 未连接，请重新查找。')
    report(null)
    fail('')
    show(0)
    set('连接中')
    const notes = [],
      detected = []
    let start,
      end = Infinity,
      timer
    const midi = ({ data, timeStamp }) => {
      const [cmd, m, v] = data
      const t = performance.timeOrigin + timeStamp - start
      if (
        t >= 0 &&
        t <= end &&
        (cmd & 240) === 144 &&
        v > 0 &&
        m >= 21 &&
        m <= 108
      ) {
        notes.push({ m, t })
        show(notes.length)
      }
    }
    const mic = ({ detail: n }) => {
      const t = n.capture - start
      if (n.source === 'mic' && !n.off && t >= 0 && t <= end)
        detected.push({
          t,
          m: n.m,
          confirmed: confirmed(n),
          received: clock() - start,
        })
    }
    const lost = () => {
      if (port.state === 'disconnected') cancel('MIDI 已断开，本轮不统计。')
    }
    const gap = () => cancel('音频已中断，本轮不统计。')
    function cancel(message) {
      clearTimeout(timer)
      port.removeEventListener('midimessage', midi)
      port.removeEventListener('statechange', lost)
      bus.removeEventListener('input', mic)
      bus.removeEventListener('clear', gap)
      active.current = null
      if (mounted.current) {
        set('')
        fail(message || '')
      }
    }
    function finish() {
      end = clock() - start
      set('等待最后的起音')
      timer = setTimeout(() => {
        if (!notes.length) return cancel('未收到 MIDI 按键，无法建立参考。')
        cancel()
        report(compareReference(notes, detected))
      }, 500)
    }
    const run = { cancel, finish }
    active.current = run
    bus.addEventListener('clear', gap)
    try {
      await port.open()
    } catch {
      if (active.current === run) cancel('无法打开 MIDI 设备。')
      return
    }
    if (active.current !== run) return
    if (port.state === 'disconnected') return lost()
    start = clock()
    port.addEventListener('statechange', lost)
    port.addEventListener('midimessage', midi)
    bus.addEventListener('input', mic)
    set('对照中')
  }
  return (
    <details className="reference">
      <summary>用 MIDI 核对麦克风</summary>
      <p>
        打开数码钢琴扬声器，同时连接
        MIDI。请在开始和结束前各留一秒安静。琴序只在本页临时比较两路起音，不保存音频。
      </p>
      {!navigator.requestMIDIAccess ? (
        <p>当前浏览器不支持 Web MIDI。可继续使用麦克风诊断。</p>
      ) : (
        <>
          {!phase && <button onClick={find}>查找 MIDI 输入</button>}
          {devices.length > 0 && !phase && (
            <>
              <select
                aria-label="对照设备"
                value={selected}
                onChange={(e) => select(e.target.value)}
              >
                {devices.map((p, i) => (
                  <option key={p.id} value={p.id}>
                    {p.name || '设备 ' + (i + 1)}
                  </option>
                ))}
              </select>
              <button className="primary" onClick={run}>
                开始对照
              </button>
            </>
          )}
          {phase && (
            <p>
              {phase} · MIDI 已收到 {count} 音
            </p>
          )}
          {phase === '对照中' && (
            <button onClick={() => active.current.finish()}>结束对照</button>
          )}
          {error && <p className="error">{error}</p>}
          {result && (
            <section>
              <h3>
                命中 {result.matched} / {result.reference} 音
              </h3>
              <p>
                精确率 {ratio(result.matched, result.detected)}　召回率{' '}
                {ratio(result.matched, result.reference)}　F1{' '}
                {ratio(2 * result.matched, result.detected + result.reference)}
              </p>
              <p>
                漏检 {result.misses.length} 音　误报 {result.extra.length}{' '}
                音　待确认 {result.pending} 音
              </p>
              {result.matched > 0 && (
                <p>
                  起音平均绝对偏差 {Math.round(result.mae)} ms　MIDI 至识别消息
                  P95 {Math.round(result.p95)} ms
                </p>
              )}
              <p>
                相同音高在 ±{result.tolerance} ms
                内一一配对。只统计确认音，待确认不能抵消漏检。时间包含两台设备的传输差异。
              </p>
              {[
                ['漏检', result.misses],
                ['误报', result.extra],
              ].map(([label, rows]) =>
                rows.length ? (
                  <details key={label}>
                    <summary>{label}明细</summary>
                    {rows.map((r, i) => (
                      <span key={i}>
                        {(r.t / 1000).toFixed(2)} s　{name(r.m)}　
                      </span>
                    ))}
                  </details>
                ) : null,
              )}
            </section>
          )}
        </>
      )}
    </details>
  )
}
