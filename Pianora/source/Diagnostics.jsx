import { log, engineName } from './engine/diagnosticLog.js'
import { black } from './pitch.js'
import { buildInfo } from './About'
import Reference from './Reference'
import React, { useState, useEffect, useRef } from 'react'
import { useBus } from './main'
import { Icon } from './art'
import { name, currentPhase, disconnect } from './audio'
import { confirmed } from './match'
const ms = (x) => (Number.isFinite(x) ? x.toFixed(1) + ' ms' : '—')
const db = (x) => (x > 0 ? (20 * Math.log10(x)).toFixed(1) + ' dBFS' : '—')
const keys = Array.from({ length: 88 }, (_, i) => i + 21)

const natural = keys.filter((m) => !black(m))
export const Keyboard = React.memo(
  function Keyboard({ active, pending }) {
    const draw = (m) => {
      const sharp = black(m),
        x = natural.filter((k) => k < m).length * 16
      const color = active.includes(m)
        ? '#64866d'
        : pending.includes(m)
          ? '#ceb17a'
          : sharp
            ? '#362f26'
            : '#fffdf5'
      return (
        <rect
          key={m}
          data-midi={m}
          x={x - (sharp ? 5 : 0)}
          y="0"
          width={sharp ? 10 : 16}
          height={sharp ? 54 : 86}
          rx="1.6"
          fill={color}
          stroke="#88765c"
          strokeWidth=".65"
        />
      )
    }
    return (
      <svg viewBox="0 -1 832 108" role="img" aria-label="88 键识别示意图">
        {natural.map(draw)}
        {keys.filter(black).map(draw)}
        {[21, 36, 48, 60, 72, 84, 96, 108].map((m) => (
          <text
            key={m}
            textAnchor="middle"
            fontSize="12"
            fill="#807568"
            y="103"
            x={natural.indexOf(m) * 16 + 8}
          >
            {name(m)}
          </text>
        ))}
      </svg>
    )
  },
  (a, b) =>
    a.active.join() === b.active.join() &&
    a.pending.join() === b.pending.join(),
)
export default function Diagnostics({ cfg, status, link, error }) {
  const [phase, setPhase] = useState(currentPhase),
    [frame, set] = useState(),
    [recent, show] = useState([]),
    [held, hold] = useState([]),
    [tentative, preview] = useState([]),
    [lag, measure] = useState(),
    [pedal, cc] = useState()
  const timer = useRef()
  const midi = cfg.type === 3
  useEffect(() => () => clearTimeout(timer.current), [])
  useBus('phase', setPhase)
  useBus('clear', () => {
    show([])
    set(null)
    hold([])
    preview([])
    measure(null)
    cc(null)
  })
  const lastMeter = useRef(-1)
  useBus('meter', (d) => {
    if (
      d.events.length ||
      d.settled ||
      d.reset ||
      Math.abs(d.t - lastMeter.current) > 0.065
    ) {
      lastMeter.current = d.t
      set(d)
    }
    if (d.latency != null) measure(d.latency)
    if (d.settled) preview([])
  })
  useBus('preview', preview)
  useBus('input', (e) => {
    if (e.pedal != null) {
      cc(e.pedal)
      return
    }
    if (e.source === 'midi')
      hold((xs) => [...xs.filter((m) => m !== e.m), ...(e.off ? [] : [e.m])])
    if (e.off) return
    show((xs) => [e, ...xs].slice(0, 14))
    if (!confirmed(e)) {
      preview((xs) => [e, ...xs])
      clearTimeout(timer.current)
      timer.current = setTimeout(() => preview([]), 700)
    }
  })
  const active = midi ? held : frame?.active || []
  const notes = recent.filter((n) => recent[0].t - n.t <= 0.13)
  const latest = log.matches.at(-1)
  const stats = frame?.perf ?? log.last?.perf
  const values = [
    [
      '输入音量',
      midi
        ? '力度 ' + (recent[0]?.velocity ?? '—')
        : db(frame?.rms ?? log.last?.rms),
    ],
    ['环境底噪', midi ? '不适用' : db(frame?.noise ?? log.last?.noise)],
    ['基准音', midi ? '数字音高' : (frame?.a ?? cfg.a) + ' Hz'],
    [
      '输入采样率',
      (status?.rate ?? log.input?.rate)
        ? (status?.rate ?? log.input.rate) + ' Hz'
        : '—',
    ],
    ['最近推理', ms(stats?.compute)],
    ['推理 P95', ms(stats?.compute95)],
    ['起音至主线程', ms(lag)],
    ['丢失采样点', stats?.samplesLost ?? '—'],
    ['音频中断', stats?.gaps ?? '—'],
    ['当前积压估计', ms(stats?.backlog)],
    ['最大积压估计', ms(stats?.peakBacklog)],
    ['待合并事件', stats?.pending ?? '—'],
    ['主线程迟到批次', stats?.uiLate ?? '—'],
    ['采集至送达', ms(stats?.deliveryMs)],
  ]
  return (
    <section className="diagnose">
      <div className="diagline">
        <Icon i={midi ? 'midi' : 'mic'} />
        <strong>{error?.includes('权限') ? '权限未授权' : phase}</strong>
        <button onClick={() => (status ? disconnect() : link())}>
          {status ? '断开设备' : '连接设备'}
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <p>
        {status?.label}　{status?.engine || '尚未启动'}{' '}
        {status && !midi ? '· 模型已加载' : ''}
      </p>
      {!midi && (
        <meter min="0" max="1" value={Math.min(1, (frame?.rms || 0) * 10)} />
      )}
      <h3>{active.map(name).join('　') || '等待琴音'}</h3>
      <Keyboard active={active} pending={tentative.map((e) => e.m)} />
      <p>
        最近音组　
        {notes
          .filter(confirmed)
          .map((n) => name(n.m))
          .join(' + ') || '—'}
        　
        {midi
          ? 'CC64　' + (pedal ?? '—')
          : '待确认　' + (tentative.map((n) => name(n.m)).join(' + ') || '—')}
      </p>
      <dl>
        {values.map(([key, val]) => (
          <div key={key}>
            <dt>{key}</dt>
            <dd>{val}</dd>
          </div>
        ))}
      </dl>
      <details>
        <summary>高级识别诊断 · {engineName}</summary>
        <p>
          {log.input?.label || '尚无麦克风记录'} ·{' '}
          {log.last?.quality || '待检测'}
        </p>
        {latest && (
          <p>
            第 {latest.bar} 小节 · {latest.hand} · {latest.mode}
            <br />
            目标 {latest.target.map(name).join('、')} · 检测{' '}
            {latest.actual.map((n) => name(n.m)).join('、') || '无'} ·{' '}
            {latest.result}
          </p>
        )}
        <p>
          仅保留当前页面最近一次连接的 512 个起音与 256
          次判定。断开后可导出，不含录音、波形、文件名或设备标识符。
        </p>
        <button
          disabled={!log.last}
          onClick={() => {
            const a = document.createElement('a')
            a.download = 'pianora-diagnostics.json'
            a.href = URL.createObjectURL(
              new Blob([JSON.stringify(log.report(buildInfo), null, 2)], {
                type: 'application/json',
              }),
            )
            a.click()
            setTimeout(() => URL.revokeObjectURL(a.href), 10000)
          }}
        >
          导出识别诊断报告
        </button>
        <button
          disabled={!log.last}
          onClick={() => {
            log.reset()
            show([])
            set(null)
            measure(null)
          }}
        >
          清除诊断记录
        </button>
        {log.frames
          .slice(-12)
          .reverse()
          .map((n) => (
            <p key={n.id}>
              {n.t.toFixed(3)} s · {n.name} · {Math.round(n.confidence * 100)}%
              · {n.state === 'confirmed' ? '已确认' : '待确认'} ·{' '}
              {ms(n.latency)}
            </p>
          ))}
      </details>
      {status?.rate && !midi ? <Reference /> : null}
      <small>
        琴序 V{buildInfo.version} · {buildInfo.build.slice(0, 12)} ·{' '}
        {cfg.light ? '轻量识音' : '多音复核'}
      </small>
      {recent[0]?.audit && (
        <details>
          <summary>最近一次击弦的声学证据</summary>
          {Object.entries({
            初判: recent[0].audit.raw,
            复核: recent[0].audit.temporal,
            过滤后: recent[0].audit.filtered,
          }).map(
            ([label, rows]) =>
              rows && (
                <p key={label}>
                  {label}　
                  {rows
                    .map(([m, v]) => name(m) + ' ' + Math.round(v * 100) + '%')
                    .join(' / ') || '无'}
                </p>
              ),
          )}
          <small>显示音高置信度。无参考 MIDI 时无法确定真实按键。</small>
        </details>
      )}
      <h3>起音记录</h3>
      <div className="diagrow">
        <span>音频秒</span>
        <span>音名</span>
        <span>音高 Hz</span>
        <span>偏移 ¢</span>
        <span>置信度</span>
        <span>判断</span>
      </div>
      {recent.slice(0, 6).map((n, i) => (
        <div className="diagrow" key={i}>
          <span>{n.t.toFixed(3)}</span>
          <span>{name(n.m)}</span>
          <span>
            {midi || !Number.isFinite(n.cents)
              ? '—'
              : (
                  (frame?.a ?? cfg.a) *
                  2 ** ((n.m - 69 + n.cents / 100) / 12)
                ).toFixed(1)}
          </span>
          <span>
            {midi || !Number.isFinite(n.cents) ? '—' : n.cents.toFixed(1)}
          </span>
          <span>{(n.confidence * 100).toFixed(1)}%</span>
          <span>
            {confirmed(n)
              ? '已确认'
              : n.confidence < 0.35
                ? '无法确认'
                : '待确认'}
          </span>
        </div>
      ))}
      <p>
        {midi
          ? 'MIDI 直接记录音高编号和踏板控制值。'
          : '频率由模板音高偏移估算。置信度表示证据强度。处理耗时按音频块统计，起音至主线程包含音频分析窗，不含硬件与绘屏。'}
      </p>
      {status?.settings && (
        <details>
          <summary>浏览器实际采集设置</summary>
          <pre>{JSON.stringify(status.settings, null, 2)}</pre>
        </details>
      )}
    </section>
  )
}
