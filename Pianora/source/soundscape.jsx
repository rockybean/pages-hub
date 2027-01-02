import React, { useEffect, useState } from 'react'
import { channel, speechLevel, duck } from './mixer.js'
import { Icon } from './art'
import { context, blockPlayback, monitoring } from './audio'
// Short, unpitched wood and paper gestures. No samples or network requests.
// [duration, band centre, Q, gain, air, second contact]. Tempered wood & paper.
export const gestures = {
  expand: [0.182, 1140, 1.17, 0.3, 1, 0.067],
  queue: [0.14, 1710, 1.22, 0.32, 1, 0.045],
  tap: [0.044, 1140, 2.33, 0.44, 0, 0],
  primary: [0.076, 866, 2.84, 0.61, 0, 0.023],
  back: [0.138, 1060, 1.1, 0.23, 1, 0],
  page: [0.192, 2040, 0.92, 0.23, 1, 0.092],
  heart: [0.139, 1420, 3.97, 0.69, 0, 0.054],
  unheart: [0.099, 1115, 3.6, 0.52, 0, 0.048],
  open: [0.124, 1450, 0.96, 0.23, 1, 0],
  close: [0.076, 1085, 1.25, 0.28, 1, 0.035],
  start: [0.115, 1340, 4.5, 0.72, 0, 0.061],
  stop: [0.086, 825, 3.2, 0.71, 0, 0.041],
  save: [0.184, 1265, 4.2, 0.63, 0, 0.09],
  calibrate: [0.166, 1660, 4.9, 0.71, 0, 0.059],
  done: [0.24, 1270, 5.1, 0.78, 0, 0.106],
  fail: [0.096, 550, 1.9, 0.32, 0, 0.026],
  strong: [0.08, 2250, 3.6, 0.85, 0, 0],
  weak: [0.072, 1380, 3.6, 0.75, 0, 0],
}
let lastContact = -Infinity
const recent = new Map()
const cache = new WeakMap()
export function gesture(kind, volume, when, accent = 1) {
  if (!volume || monitoring() || !Object.hasOwn(gestures, kind)) return
  try {
    const ac = context(),
      t = when ?? ac.currentTime,
      tick = ['strong', 'weak'].includes(kind)
    if (!tick) {
      if (t - lastContact < 0.056 && ['tap', 'primary'].includes(kind)) return
      if (t - (recent.get(kind) ?? -Infinity) < 0.072) return
      recent.set(kind, t)
      lastContact = t
    }
    const [duration, centre, q, level, paper, again] = gestures[kind]
    if (!cache.has(ac)) cache.set(ac, new Map())
    const bank = cache.get(ac)
    if (!bank.has(kind)) {
      const b = ac.createBuffer(
          1,
          Math.ceil(ac.sampleRate * duration),
          ac.sampleRate,
        ),
        x = b.getChannelData(0)
      // A low, damped body precedes the dry contact. Paper uses a
      // differentiated friction bed and a second brush at the fold.
      let seed = centre + 11,
        body = 0,
        prior = 0
      for (let i = 0; i < x.length; i++) {
        const s = i / ac.sampleRate,
          p = s / duration
        seed = (seed * 16807) % 2147483647
        const contact = (u) =>
          u < 0 ? 0 : Math.min(1, u * 1400) * Math.exp((-9 * u) / duration)
        const noise = seed / 1073741824 - 1
        body += 0.13 * (noise - body)
        const second = again ? contact(s - again) : 0
        const env = paper
          ? Math.sin(Math.PI * p) ** 1.65 *
              (0.61 +
                0.24 * Math.sin(p * 31 + 6 * body) +
                0.1 * Math.cos(p * 73)) +
            0.23 * second
          : contact(s) + 0.58 * second
        const sample = paper ? 0.54 * noise - 0.2 * prior + 0.74 * body : noise
        x[i] = sample * env * Math.min(1, (1 - p) * 16)
        prior = noise
      }
      bank.set(kind, b)
    }
    const src = ac.createBufferSource(),
      f = ac.createBiquadFilter(),
      g = ac.createGain()
    src.buffer = bank.get(kind)
    f.type = 'bandpass'
    f.frequency.setValueAtTime(centre, t)
    const rise = [
      'expand',
      'queue',
      'open',
      'save',
      'calibrate',
      'start',
      'done',
      'heart',
    ].includes(kind)
    f.frequency.exponentialRampToValueAtTime(
      centre * (rise ? 1.43 : 0.72),
      t + duration,
    )
    f.Q.value = q
    g.gain.value = accent * level
    src
      .connect(f)
      .connect(g)
      .connect(channel(ac, tick ? 'tick' : 'ui'))
    if (!tick) {
      const body = ac.createBiquadFilter(),
        gain = ac.createGain()
      body.type = paper ? 'lowpass' : 'bandpass'
      body.frequency.value = centre * (paper ? 0.72 : 0.43)
      body.Q.value = paper ? 0.6 : 2.4
      gain.gain.setValueAtTime(accent * level * (paper ? 0.31 : 0.67), t)
      gain.gain.linearRampToValueAtTime(0, t + duration)
      src.connect(body).connect(gain).connect(channel(ac, 'ui'))
    }
    src.start(t)
  } catch {}
}
let speaking = false
export function cancelVoice() {
  if (speaking) {
    speaking = false
    window.speechSynthesis?.cancel()
    duck(false)
    blockPlayback(false, 'voice')
  }
}
export function Voice({ cfg, text, short = false }) {
  const [state, set] = useState(''),
    [warn, error] = useState('')
  useEffect(
    () => () => {
      cancelVoice()
    },
    [text],
  )
  if (!cfg.voice) return null
  function play() {
    const engine = window.speechSynthesis
    if (!engine) return error('此浏览器不支持语音')
    if (state === '朗读中') {
      engine.pause()
      set('已暂停')
      return
    }
    if (state === '已暂停') {
      engine.resume()
      set('朗读中')
      return
    }
    const voices = engine
      .getVoices()
      .filter((v) => /^zh(-CN|-Hans|$)/i.test(v.lang))
    if (!voices.length && engine.getVoices().length)
      return error('请先在系统中安装普通话语音')
    cancelVoice()
    const u = new SpeechSynthesisUtterance(
      text
        .replace(/([A-G])♯(\d)/g, '升$1 $2')
        .replace(/([A-G])(\d)/g, '$1 $2')
        .replace(/　| · /g, '，'),
    )
    u.lang = 'zh-CN'
    u.volume = speechLevel(cfg)
    u.rate = 0.9
    if (voices.length)
      u.voice =
        voices.find((v) => /natural|tingting|xiaoxiao|美嘉/i.test(v.name)) ||
        voices[0]
    speaking = u
    duck(true)
    blockPlayback(true, 'voice')
    set('朗读中')
    error('')
    u.onend = u.onerror = (e) => {
      if (speaking !== u) return
      speaking = false
      duck(false)
      blockPlayback(false, 'voice')
      set('')
      if (e.error) error('语音不可用，请检查系统中文语音包')
    }
    engine.speak(u)
  }
  return (
    <span className="voice">
      <button
        aria-label={state === '朗读中' ? '暂停讲解' : '语音讲解'}
        onClick={play}
      >
        <Icon i={state === '朗读中' ? 'pause' : 'voice'} />
        {!short &&
          (state === '朗读中' ? '暂停讲解' : state ? '继续讲解' : '语音讲解')}
      </button>
      {state && (
        <button
          onClick={() => {
            cancelVoice()
            set('')
          }}
        >
          停止
        </button>
      )}
      {warn}
    </span>
  )
}
