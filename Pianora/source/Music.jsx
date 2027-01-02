import React, { useState, useEffect, useMemo, useRef } from 'react'
import Keys from './Keys'
import { works, score } from './score'
import { Icon, Cover } from './art'
import { context, sound, loadPiano, silence, disconnect } from './audio'
import { localKey } from './storage'
import { cancelVoice } from './soundscape'
export const time = (s) =>
  Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const beats = {
  star: 48,
  ode: 64,
  bach: 140,
  elise: 187.5,
  minuet: 192,
  farmer: 80.5,
  arabesque: 110,
  minor: 192,
  melody: 96,
  candour: 152,
  rain: 101,
  leaf: 96,
  dream: 129,
  sonata: 584,
  turca: 447,
  moonlight: 276,
}
function second(w, q) {
  const phrase = ['arabesque', 'turca'].includes(w.id)
    ? 8
    : w.id === 'bach'
      ? 32
      : ['elise', 'minuet', 'minor', 'leaf'].includes(w.id)
        ? 12
        : 16
  const breaths = w.id === 'star' ? 0.06 : w.id === 'ode' ? 0.13 : 0.08
  return (
    (q * 60) / w.tempo +
    Math.floor(q / phrase) * breaths +
    Math.max(0, q - beats[w.id] + 4) ** 2 * (w.id === 'bach' ? 0.046 : 0.024)
  )
}
export const duration = (w) => second(w, beats[w.id]) + 0.46
const get = (k) => works.find((w) => w.id === k)
export function useMusic(cfg, go) {
  const key = localKey('concert'),
    [p, set] = useState(() => ({
      ids: works.map((w) => w.id),
      mode: '顺序播放',
      recent: [],
      fav: [],
      pos: 0,
      ...JSON.parse(localStorage.getItem(key) || '{}'),
      playing: false,
      loading: false,
    })),
    session = useRef(),
    latest = useRef(),
    [pages, setPages] = useState()
  latest.current = p
  function store(v) {
    const { id, ids, pos, fav, mode, recent } = v
    localStorage.setItem(
      key,
      JSON.stringify({ id, ids, pos, fav, mode, recent }),
    )
  }
  function patch(v) {
    latest.current = { ...latest.current, ...v }
    set(latest.current)
  }
  useEffect(
    () => store(p),
    [p.id, p.ids, Math.floor(p.pos), p.fav, p.mode, p.playing],
  )
  function stop() {
    const s = session.current
    if (s) {
      clearInterval(s.timer)
      session.current = null
      silence()
    }
    patch({ playing: false, loading: false })
  }
  function step(dir, auto = false) {
    const { id, ids, mode } = latest.current,
      i = ids.indexOf(id),
      n = ids.length
    if (!n) return stop()
    if (auto && mode === '顺序播放' && i >= n - 1) {
      stop()
      patch({ pos: 0 })
      return
    }
    const j =
      auto && mode === '单曲循环'
        ? i
        : mode === '随机播放' && n > 1
          ? (i + 1 + Math.floor(Math.random() * (n - 1))) % n
          : (i + dir + n) % n
    play(ids[j])
  }
  async function play(id, pos = 0, ids) {
    if (!get(id)) return
    stop()
    cancelVoice()
    disconnect()
    const s = (session.current = { position: pos })
    const w = get(id)
    patch({ id, pos, ids: ids || latest.current.ids, loading: true, error: '' })
    try {
      const a = context()
      await a.resume()
      if (s !== session.current) return
      const data = await score(w, Math.min(1100, window.innerWidth), cfg)
      if (session.current !== s) return
      const notes = data.notes.map((n) => {
        const t = second(w, n.q),
          len = second(w, n.q + n.d) - t
        return {
          ...n,
          work: w.id,
          t,
          vel:
            n.vel *
            (n.hand === '左手'
              ? ['bach', 'farmer', 'arabesque'].includes(w.id)
                ? 1.08
                : 0.86
              : w.id === 'ode'
                ? 1.08
                : 1),
          ring: n.hold ? second(w, n.hold) - t : 0,
          len:
            len * (w.id === 'star' ? 0.91 : 0.99) +
            (w.id === 'bach' ? 0.055 : 0),
        }
      })
      await loadPiano(notes, (ready, total) => {
        if (session.current === s) patch({ loading: ready + ' / ' + total })
      })
      if (session.current !== s) return
      const end = duration(w)
      setPages({
        id,
        notes,
        measures: data.measures,
        markup: Array.from({ length: data.pages }, (_, i) => ({
          __html: data.svg(i + 1),
        })),
      })
      patch({
        playing: true,
        loading: false,
        recent: [id, ...latest.current.recent.filter((x) => x !== id)],
      })
      pos = s.position
      let i = 0,
        at = a.currentTime + 0.085 - pos,
        visual = -1
      // Seeking reuses the score, samples and scheduler. Reschedule any
      // ringing notes from their sample offsets, with a new audio origin.
      s.seek = (value) => {
        silence()
        i = 0
        pos = value
        visual = pos - 0.033
        at = a.currentTime + 0.05 - pos
      }
      s.timer = setInterval(() => {
        if (session.current !== s) return
        if (a.state !== 'running') {
          stop()
          return
        }
        const t = a.currentTime - at
        while (i < notes.length && notes[i].t < t + 0.2) {
          const n = notes[i++]
          const until = n.t + Math.max(n.len, n.ring)
          if (until > Math.max(pos, t)) {
            const start = Math.max(pos, t, n.t)
            sound(n, at + start, until - start, 1, 'music', start - n.t)
          }
        }
        if (t > visual + 0.033) {
          visual = t
          patch({ pos: Math.min(end, Math.max(0, t)) })
        }
        if (t >= end) step(1, true)
      }, 24)
    } catch (e) {
      if (session.current === s) {
        stop()
        patch({ error: '播放中断，请检查网络后重试。' + e.message })
      }
    }
  }
  useEffect(() => {
    const freeze = () => {
      if (document.hidden && session.current) {
        store(latest.current)
        stop()
      }
    }
    document.addEventListener('visibilitychange', freeze)
    return () => {
      document.removeEventListener('visibilitychange', freeze)
      if (session.current) clearInterval(session.current.timer)
    }
  }, [])
  function listen(w, ids) {
    go('聆听')
    play(w.id, w.id === p.id ? p.pos : 0, ids || works.map((x) => x.id))
  }
  const fav = (id) =>
    patch({
      fav: p.fav.includes(id) ? p.fav.filter((x) => x !== id) : [id, ...p.fav],
    })
  const toggle = () => (p.playing || p.loading ? stop() : play(p.id, p.pos))
  const stepTo = (pos) => {
    const s = session.current
    if (s) {
      s.position = pos
      s.seek?.(pos)
    }
    patch({ pos })
  }
  return {
    ...p,
    patch,
    w: get(p.id),
    pages,
    play,
    step,
    stepTo,
    toggle,
    listen,
    stop,
    favToggle: fav,
  }
}
export function Heart({ music, id }) {
  const yes = music.fav.includes(id)
  return (
    <button
      className={'icon heart ' + (yes ? 'loved' : '')}
      aria-label={yes ? '取消收藏' : '收藏'}
      aria-pressed={yes}
      onClick={() => music.favToggle(id)}
    >
      <Icon i="heart" />
    </button>
  )
}
const Sheet = React.memo(function Sheet({ pages, active }) {
  const root = useRef()
  useEffect(() => {
    if (!root.current || !active) return
    const el = document.getElementById(active.id)
    if (!el) return
    const p = el.getBoundingClientRect(),
      box = root.current.getBoundingClientRect()
    const cursor = root.current.firstChild
    Object.assign(cursor.style, {
      left: p.left - box.left + 'px',
      top: p.top - box.top + root.current.scrollTop - 21 + 'px',
    })
    if (p.top < box.top + 18 || p.bottom > box.bottom - 48)
      root.current.scrollTo({
        top: p.top - box.top + root.current.scrollTop - 80,
        behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'instant'
          : 'smooth',
      })
  }, [active])
  return (
    <div ref={root} className="concertSheet">
      <i />
      {pages.markup.map((markup, i) => (
        <div key={i} className="page" dangerouslySetInnerHTML={markup} />
      ))}
    </div>
  )
})
export function Concert({ music: m, go, volume, setVolume, mini = false }) {
  const [sheet, display] = useState('封面欣赏'),
    [size, resize] = useState('智能'),
    [queue, edit] = useState(false)
  const w = m.w
  if (!w) return null
  const play = (
    <button
      className="spin"
      aria-label={m.loading ? '取消载入' : m.playing ? '暂停播放' : '播放'}
      onClick={m.toggle}
    >
      <Icon i={m.loading ? 'close' : m.playing ? 'pause' : 'play'} size={24} />
    </button>
  )
  const next = (
    <button aria-label="下一首" onClick={() => m.step(1)}>
      <Icon i="next" />
    </button>
  )
  const title = m.loading
    ? '载入采样 ' + (typeof m.loading === 'string' ? m.loading : '…')
    : m.error
      ? '播放中断'
      : w.title
  if (mini)
    return (
      <div className="mini">
        <button onClick={() => go('聆听')}>
          <Cover id={w.id} />
          <strong>{title}</strong>
          <small>{time(m.pos)}</small>
        </button>
        <div className="miniTransport">
          <button aria-label="上一首" onClick={() => m.step(-1)}>
            <Icon i="prev" />
          </button>
          {play}
          {next}
        </div>
        <div className="miniOptions">
          <button
            title={m.mode}
            aria-label={'播放方式 · ' + m.mode}
            className={m.mode === '单曲循环' ? 'on' : ''}
            onClick={() =>
              m.patch({ mode: m.mode === '单曲循环' ? '顺序播放' : '单曲循环' })
            }
          >
            <Icon i="loop" />
          </button>
          <input
            aria-label="播放音量"
            type="range"
            min="0"
            max="1"
            step=".01"
            value={volume}
            onChange={(e) => setVolume(+e.target.value)}
          />
          <button
            aria-label="收起播放器"
            onClick={() => {
              m.stop()
              m.patch({ id: null, pos: 0 })
            }}
          >
            <Icon i="close" />
          </button>
        </div>
        <input
          className="miniSeek"
          type="range"
          aria-label="播放进度"
          min={0}
          max={duration(w)}
          value={m.pos}
          step={0.05}
          onChange={(e) => m.stepTo(+e.target.value)}
          style={{ '--played': (100 * m.pos) / duration(w) + '%' }}
        />
      </div>
    )
  const end = duration(w),
    pages = m.pages?.id === w.id ? m.pages : null
  const active = pages?.notes.findLast((n) => n.t <= m.pos)
  return (
    <div className={'concert ' + (m.playing ? 'sounding' : '')}>
      <div className="line">
        <button onClick={() => go('曲目图书馆')}>
          <Icon i="back" />
          图书馆
        </button>
        <div className="listenViews">
          {['封面欣赏', '乐谱欣赏', '琴键欣赏'].map((x) => (
            <button
              key={x}
              className={sheet === x ? 'on' : ''}
              onClick={() => {
                display(x)
                edit(false)
              }}
            >
              {x}
            </button>
          ))}
        </div>
        <button onClick={() => edit(!queue)}>
          <Icon i="queue" />
          队列
        </button>
      </div>
      {queue ? (
        <section className="queue">
          <h2>播放队列</h2>
          <p>按加入顺序播放。点曲名立即聆听。</p>
          {m.ids.map((id, i) => (
            <div className="line" key={id}>
              <button
                className={id === w.id ? 'on' : ''}
                onClick={() => m.play(id)}
              >
                {get(id).title}
              </button>
              <button
                disabled={!i}
                onClick={() => {
                  let ids = m.ids.slice()
                  ids.splice(i, 1)
                  ids.splice(i - 1, 0, id)
                  m.patch({ ids })
                }}
              >
                上移
              </button>
              <button
                disabled={m.ids.length === 1}
                onClick={() => {
                  const ids = m.ids.filter((x) => x !== id)
                  if (id === w.id) m.play(ids[0], 0, ids)
                  else m.patch({ ids })
                }}
              >
                移除
              </button>
            </div>
          ))}
          {works
            .filter((x) => !m.ids.includes(x.id))
            .map((x) => (
              <button
                key={x.id}
                onClick={() => m.patch({ ids: [...m.ids, x.id] })}
              >
                加入《{x.title}》
              </button>
            ))}
          <div>
            <button
              disabled={!m.fav.length}
              onClick={() => m.play(m.fav[0], 0, m.fav)}
            >
              播放收藏
            </button>
            <button
              onClick={() =>
                m.play(
                  works[0].id,
                  0,
                  works.map((x) => x.id),
                )
              }
            >
              播放全部
            </button>
            <button className="primary" onClick={() => edit(false)}>
              完成
            </button>
          </div>
        </section>
      ) : sheet === '琴键欣赏' && pages ? (
        <div className="pianoConcert">
          <h2>{title}</h2>
          <p>
            {w.by} · 第 {active?.bar || 1} 小节
          </p>
          <Keys
            size={size}
            change={resize}
            feedback={Object.fromEntries(
              pages.notes
                .filter((n) => n.t + n.len <= m.pos && n.t + n.ring > m.pos)
                .map((n) => [n.m, 'decay']),
            )}
            lit={pages.notes
              .filter((n) => n.t <= m.pos && n.t + n.len > m.pos)
              .map((n) => n.m)}
            range={pages.notes
              .filter((n) => n.t >= m.pos && n.t < m.pos + 3)
              .map((n) => n.m)}
          />
        </div>
      ) : sheet === '乐谱欣赏' && pages ? (
        <>
          <h3>
            {title} · {w.by}
          </h3>
          <Sheet pages={pages} active={active} />
        </>
      ) : (
        <div className="focus">
          <Cover id={w.id} />
          <h1>{title}</h1>
          <em>{w.sub}</em>
          <p>
            {w.by}　·　
            {['elise', 'minuet', 'bach'].includes(w.id)
              ? '完整曲谱'
              : '钢琴教学版'}
          </p>
          {sheet !== '封面欣赏' && !pages && <small>播放后载入乐谱</small>}
        </div>
      )}
      {m.error && <p className="error">{m.error}</p>}
      <section className="deck">
        <div className="scrub">
          <span>{time(m.pos)}</span>
          <input
            type="range"
            aria-label="播放进度"
            value={m.pos}
            min="0"
            max={end}
            step=".05"
            onChange={(e) => m.stepTo(+e.target.value)}
          />
          <span>{time(end)}</span>
        </div>
        <div className="transport">
          <button aria-label="上一首" onClick={() => m.step(-1)}>
            <Icon i="prev" />
          </button>
          {play}
          {next}
        </div>
        <div className="extras">
          <button
            onClick={() => {
              const modes = ['顺序播放', '列表循环', '单曲循环', '随机播放']
              m.patch({ mode: modes[(modes.indexOf(m.mode) + 1) % 4] })
            }}
          >
            <Icon i={m.mode === '随机播放' ? 'shuffle' : 'loop'} />
            {m.mode}
          </button>
          <Heart music={m} id={w.id} />
          <Icon i="volume" />
          <input
            aria-label="播放音量"
            type="range"
            min="0"
            max="1"
            step=".01"
            value={volume}
            onChange={(e) => setVolume(+e.target.value)}
          />
        </div>
      </section>
    </div>
  )
}
