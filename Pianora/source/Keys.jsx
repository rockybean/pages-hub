import { black } from './pitch.js'
import React, { useState, useEffect, useRef } from 'react'
import { name, emit, strike, loadPiano, context } from './audio'
import { Icon } from './art'
const keys = Array.from({ length: 88 }, (_, i) => i + 21)

const whites = keys.filter((m) => !black(m))
const x = (m) => whites.indexOf(black(m) ? m - 1 : m) + (black(m) ? 1 : 0.5)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const codes = 'awsedftgyhujkolp;'
const clock = () => performance.now() / 1000
export default function Keys({
  play = false,
  velocity = 0.68,
  tone,
  guide = false,
  requestPlay,
  volume = 0.65,
  labels = true,
  typing = false,
  targets = [],
  next = [],
  lit = [],
  feedback = {},
  range = [],
  hands = {},
  size = '智能',
  change,
  paused = false,
}) {
  const root = useRef(),
    voices = useRef(new Map()),
    sustain = useRef(new Map()),
    pedal = useRef(false),
    hold = useRef(false)
  const [, redraw] = useState(0),
    [manual, shift] = useState(null),
    [width, measure] = useState(innerWidth),
    [locked, lock] = useState(false),
    [loading, load] = useState(false),
    [error, warn] = useState('')
  const focus = targets.length
    ? targets
    : lit.length
      ? lit
      : range.length
        ? range.slice(0, 1)
        : [60]
  const all = [...focus, ...next]
  const min = Math.floor(Math.min(...all.map(x)) - 0.4),
    max = Math.ceil(Math.max(...all.map(x)) + 0.4)
  const count =
    { 两组: 15, 三组: 22, 四组: 29 }[size] ||
    (size === '88 键'
      ? 52
      : size === '自选'
        ? Math.max(
            targets.length > 1 ? max - min : 0,
            clamp(Math.floor(width / 36), 7, 17),
          )
        : clamp(
            Math.max(
              max - min,
              Math.min(guide ? 10 : 15, Math.floor(width / 30)),
            ),
            7,
            52,
          ))
  const auto = useRef(null)
  const anchor = range.length ? range : focus
  if (
    auto.current == null ||
    min < auto.current ||
    max > auto.current + count ||
    auto.current + count > 52
  ) {
    const mid = (Math.min(...anchor.map(x)) + Math.max(...anchor.map(x))) / 2
    auto.current = clamp(
      Math.round(mid - count / 2),
      Math.max(max - count, 0),
      Math.min(52 - count, Math.max(0, min)),
    )
  }
  useEffect(() => {
    if (size === '自选') shift((n) => n ?? auto.current)
    else shift(null)
  }, [size])
  const left =
    size === '88 键'
      ? 0
      : manual != null &&
          !(targets.length > 1 && (manual > min || manual + count < max))
        ? clamp(manual, 0, 52 - count)
        : auto.current
  const start = whites[left],
    end = whites[left + count - 1]
  const list = keys.filter((m) => m >= start && m <= end)
  useEffect(() => {
    const r = new ResizeObserver(([entry]) => {
      if (root.current && entry) measure(entry.target.clientWidth)
    })
    r.observe(root.current)
    return () => r.disconnect()
  }, [])
  useEffect(() => {
    if (size === '智能') shift(null)
  }, [size, targets.join(), lit.length ? lit[0] : null])
  useEffect(() => {
    if (!play || paused) return
    let live = true
    const ac = context()
    const check = () => lock(ac.state !== 'running')
    check()
    ac.addEventListener('statechange', check)
    load(true)
    loadPiano(
      list.map((m) => ({ m, vel: velocity })),
      null,
      false,
    )
      .then(() => {
        if (live) warn('')
      })
      .finally(() => {
        if (live) load(false)
      })
      .catch(() => {
        if (live) warn('部分采样未载入，按键时重试')
      })
    return () => {
      ac.removeEventListener('statechange', check)
      live = false
    }
  }, [start, end, play, paused, velocity])
  const update = () => redraw((i) => i + 1)
  function up(id, reset = false) {
    const v = voices.current.get(id)
    if (!v) return
    voices.current.delete(id)
    const t = clock()
    emit('input', { ...v.event, off: true, end: t, duration: t - v.event.t })
    if (pedal.current && !reset) sustain.current.set(v.event.id, v)
    else v.stop(reset)
    update()
  }
  function down(id, m) {
    if (!play || paused || !m || voices.current.get(id)?.event.m === m) return
    up(id)
    const event = {
      m,
      t: clock(),
      source: 'screen',
      id: globalThis.crypto?.randomUUID?.() || 'touch-' + id + '-' + clock(),
      confidence: 1,
      onsetConfidence: 1,
      strength: velocity,
      tone,
    }
    const stop = strike(m, warn, velocity, tone)
    voices.current.set(id, { event, stop })
    emit('input', event)
    update()
  }
  function damp(on, reset = false) {
    if (pedal.current !== on)
      emit('input', { t: clock(), pedal: on ? 127 : 0, source: 'screen' })
    pedal.current = on
    if (!on) {
      for (const v of sustain.current.values()) v.stop(reset)
      sustain.current.clear()
    }
    update()
  }
  useEffect(() => {
    function reset() {
      for (const k of voices.current.keys()) up(k, true)
      damp(false, true)
    }
    window.addEventListener('pagehide', reset)
    window.addEventListener('blur', reset)
    document.addEventListener('visibilitychange', reset)
    return () => {
      window.removeEventListener('pagehide', reset)
      window.removeEventListener('blur', reset)
      document.removeEventListener('visibilitychange', reset)
      reset()
    }
  }, [play, paused, typing])
  useEffect(() => {
    if (!typing || !play || paused) return
    const press = (e) => {
      if (
        e.repeat ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        document.querySelector('[role=dialog]') ||
        /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)
      )
        return
      const i = codes.indexOf(e.key.toLowerCase())
      if (i < 0) return
      e.preventDefault()
      down(e.code, clamp(Math.round((start + end - 16) / 24) * 12, 24, 84) + i)
    }
    const release = (e) => up(e.code)
    window.addEventListener('keydown', press)
    window.addEventListener('keyup', release)
    return () => {
      window.removeEventListener('keydown', press)
      window.removeEventListener('keyup', release)
    }
  }, [typing, play, paused, volume, start, end, velocity, tone])
  const move = (e) => {
    if (!hold.current) return
    const b = e.currentTarget.getBoundingClientRect()
    shift(
      clamp(
        Math.round((52 * (e.clientX - b.x)) / b.width - count / 2),
        0,
        52 - count,
      ),
    )
  }
  const active = [...voices.current.values()].map((v) => v.event.m)
  const tail = [...sustain.current.values()].map((v) => v.event.m)
  const multi = new Set(Object.values(hands)).size > 1
  const w = width / count
  return (
    <div
      ref={root}
      className={'klavier ' + (guide ? 'guideKeys' : '')}
      data-range={start + '-' + end}
    >
      {!guide && (
        <div className="rail">
          <button
            aria-label="向左移动音区"
            disabled={!left}
            onClick={() => shift(left - 7)}
          >
            <Icon i="prev" size={16} />
          </button>
          <div
            className="navigator"
            role="slider"
            aria-label="键盘位置"
            aria-valuemin={0}
            aria-valuemax={52 - count}
            aria-valuenow={left}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
                shift(left + (e.key === 'ArrowLeft' ? -1 : 1))
            }}
            onPointerDown={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId) === false)
                e.currentTarget.setPointerCapture(e.pointerId)
              hold.current = true
              move(e)
            }}
            onPointerMove={move}
            onLostPointerCapture={() => (hold.current = false)}
          >
            {keys.map((m) => (
              <i
                key={m}
                className={
                  (black(m) ? 'ebony ' : '') +
                  ([...targets, ...lit, ...active].includes(m) ? 'now' : '')
                }
                style={{ left: x(m) / 0.52 + '%' }}
              />
            ))}
            <b style={{ left: left / 0.52 + '%', width: count / 0.52 + '%' }} />
          </div>
          <button
            aria-label="向右移动音区"
            disabled={left + count >= 52}
            onClick={() => shift(left + 7)}
          >
            <Icon i="next" size={16} />
          </button>
          <button
            onClick={() => {
              shift(null)
              if (size === '自选') change?.('智能')
              else if (manual === null)
                change?.(size === '智能' ? '88 键' : '智能')
            }}
          >
            {size === '自选' ? '自选' : manual !== null ? '复位' : size}
          </button>
          {play && (
            <button
              className={pedal.current ? 'on' : ''}
              aria-pressed={pedal.current}
              onClick={() => damp(!pedal.current)}
            >
              延音
            </button>
          )}
        </div>
      )}
      {play && !paused && (
        <div className="audioReady">
          {locked ? (
            <button
              onClick={() =>
                context()
                  .resume()
                  .catch(() => warn('请轻触重新启用声音'))
              }
            >
              轻触开启琴声
            </button>
          ) : volume === 0 ? (
            '主音量或钢琴音量为零，请在设置中调高'
          ) : loading ? (
            '正在准备钢琴采样…'
          ) : (
            ''
          )}
        </div>
      )}
      {error && <small role="alert">{error}</small>}
      <div
        className={'manual ' + (play ? 'live' : '')}
        style={{ '--kw': w + 'px' }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={(e) => {
          if (!play && requestPlay && !paused) {
            requestPlay()
            return
          }
          if (!play || e.button !== 0 || paused) return
          e.preventDefault()
          if (e.currentTarget.hasPointerCapture(e.pointerId) === false)
            e.currentTarget.setPointerCapture(e.pointerId)
          down(e.pointerId, +e.target.closest('[data-note]')?.dataset.note)
        }}
        onPointerMove={(e) => {
          if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
          const hit = document
            .elementFromPoint(e.clientX, e.clientY)
            ?.closest('[data-note]')
          if (hit && e.currentTarget.contains(hit))
            down(e.pointerId, +hit.dataset.note)
          else up(e.pointerId)
        }}
        onLostPointerCapture={(e) => up(e.pointerId)}
        onPointerUp={(e) => up(e.pointerId)}
        onPointerCancel={(e) => up(e.pointerId, true)}
        onTouchEnd={() => {
          if (play && !paused && locked)
            context()
              .resume()
              .catch(() => {})
        }}
      >
        {list.map((m) => {
          const dark = black(m),
            bw = dark ? 0.62 : 1
          const hit = active.includes(m) || lit.includes(m)
          const state =
            feedback[m] ||
            (targets.includes(m)
              ? multi
                ? hands[m] === '左手'
                  ? 'lhs'
                  : 'rhs'
                : 'goal'
              : next.includes(m)
                ? 'peek'
                : tail.includes(m)
                  ? 'decay'
                  : '')
          return (
            <div
              key={m}
              role={play ? 'button' : 'img'}
              aria-label={name(m)}
              data-note={m}
              className={
                (dark ? 'black' : 'white') + ' ' + state + (hit ? ' down' : '')
              }
              style={{
                left: ((x(m) - left - bw / 2) * 100) / count + '%',
                width: (bw * 100) / count + '%',
              }}
            >
              {labels && (
                <span className={w < (dark ? 39 : 23) ? 'narrow' : ''}>
                  {name(m)}
                </span>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
