import React, { useEffect, useState } from 'react'
import { channel, speechLevel, duck } from './mixer.js'
import { Icon } from './art'
import { context, blockPlayback, monitoring } from './audio'
// Short, unpitched wood and paper gestures. No samples or network requests.
export function gesture(kind, volume, when, accent = 1) {
  if (!volume || monitoring()) return
  try {
    const a = context(),
      paper = ['back', 'page'].includes(kind),
      t = when ?? a.currentTime,
      duration = paper ? 0.19 : kind === 'tap' ? 0.037 : 0.125
    const b = a.createBuffer(
        1,
        Math.round(a.sampleRate * duration),
        a.sampleRate,
      ),
      x = b.getChannelData(0)
    let seed = 71
    for (let i = 0; i < x.length; i++) {
      seed = (seed * 16807) % 2147483647
      const p = i / x.length
      x[i] =
        (seed / 1073741824 - 1) *
        (paper
          ? Math.sin(p * Math.PI) ** 2 * (0.7 + 0.3 * Math.sin(p * 36))
          : Math.exp(-p * 8))
    }
    const f = a.createBiquadFilter(),
      s = a.createBufferSource(),
      g = a.createGain()
    s.buffer = b
    f.type = 'bandpass'
    f.frequency.value =
      {
        tap: 1240,
        back: 2200,
        page: 3060,
        heart: 1780,
        done: 1960,
        strong: 2250,
        weak: 1380,
      }[kind] || 1640
    f.Q.value = paper ? 0.9 : 3.6
    g.gain.value = accent * (paper ? 0.22 : kind === 'tap' ? 0.55 : 0.86)
    s.connect(f)
      .connect(g)
      .connect(channel(a, ['strong', 'weak'].includes(kind) ? 'tick' : 'ui'))
    s.start(t)
    if (kind === 'done') gesture('heart', volume, t + 0.128, 0.55)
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
