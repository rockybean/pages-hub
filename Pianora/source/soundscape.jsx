import React, { useEffect, useState } from 'react'
import { channel, speechLevel, duck } from './mixer.js'
import { Icon } from './art'
import { context, blockPlayback, monitoring } from './audio'
// Short, unpitched wood and paper gestures. No samples or network requests.
// [duration, band centre, Q, gain, air, second contact]. Tempered wood & paper.
export const gestures = {
  tap: [0.044, 1130, 2.65, 0.54, 0, 0],
  primary: [0.068, 860, 3.35, 0.68, 0, 0.015],
  back: [0.162, 1590, 0.83, 0.18, 1, 0],
  page: [0.217, 2520, 0.68, 0.22, 1, 0.112],
  heart: [0.098, 1620, 4.9, 0.7, 0, 0.039],
  open: [0.112, 1270, 1, 0.21, 1, 0],
  close: [0.074, 930, 1.4, 0.26, 1, 0],
  start: [0.105, 1480, 3.8, 0.71, 0, 0.047],
  stop: [0.088, 970, 3.3, 0.64, 0, 0.03],
  save: [0.167, 1710, 4.4, 0.66, 0, 0.076],
  calibrate: [0.145, 1860, 4.7, 0.69, 0, 0.064],
  done: [0.196, 1420, 4.6, 0.76, 0, 0.095],
  fail: [0.067, 680, 2.5, 0.3, 0, 0],
  strong: [0.08, 2250, 3.6, 0.85, 0, 0],
  weak: [0.072, 1380, 3.6, 0.75, 0, 0],
}
let lastContact = -Infinity
const cache = new WeakMap()
export function gesture(kind, volume, when, accent = 1) {
  if (!volume || monitoring() || !Object.hasOwn(gestures, kind)) return
  try {
    const ac = context(),
      t = when ?? ac.currentTime,
      tick = ['strong', 'weak'].includes(kind)
    if (!tick) {
      if (t - lastContact < 0.056 && ['tap', 'primary'].includes(kind)) return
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
      let seed = centre + 11
      for (let i = 0; i < x.length; i++) {
        const s = i / ac.sampleRate,
          p = s / duration
        seed = (seed * 16807) % 2147483647
        const contact = (u) =>
          u < 0 ? 0 : Math.min(1, u * 1400) * Math.exp((-9 * u) / duration)
        const env = paper
          ? Math.sin(Math.PI * p) ** 2 *
            (0.65 + 0.21 * Math.sin(p * 39) + 0.13 * Math.cos(p * 87))
          : contact(s) + (again ? 0.54 * contact(s - again) : 0)
        x[i] = (seed / 1073741824 - 1) * env * Math.min(1, (1 - p) * 16)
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
