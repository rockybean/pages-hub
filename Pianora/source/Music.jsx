import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react'
import Keys from './Keys'
import { works, score } from './score'
import { Icon, Cover } from './art'
import { disconnect, monitoring } from './audio'
import { localKey } from './storage'
import { cancelVoice } from './soundscape'
import { createPlayer, modes, enqueue } from './player'
import { timeline, duration } from './timeline'
export { duration }
export const time = (s) =>
  Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
const get = (id) => works.find((w) => w.id === id)
const all = works.map((w) => w.id)
export function useMusic(cfg, go, view) {
  const allowed = useRef()
  allowed.current = ![
    '练习',
    '设备配置',
    '自由演奏',
    '屏幕演奏',
    '自由练习',
  ].includes(view)
  const [manager] = useState(() =>
    createPlayer({
      key: localKey('concert'),
      works,
      canPlay: () => allowed.current && !monitoring(),
      prepare: () => {
        cancelVoice()
        disconnect()
      },
    }),
  )
  useEffect(manager.mount, [manager])
  useEffect(
    () => manager.volume(cfg.master, cfg.musicVol),
    [cfg.musicVol, cfg.master, manager],
  )
  const p = useSyncExternalStore(manager.onChange, manager.getSnapshot)
  const listen = (w, ids) => {
    go('聆听')
    manager.play(w.id, w.id === p.id ? p.pos : 0, ids || all)
  }
  const favToggle = (id) =>
    manager.patch({
      fav: p.fav.includes(id) ? p.fav.filter((k) => k !== id) : [id, ...p.fav],
    })
  return { ...manager, ...p, w: get(p.id), listen, favToggle }
}
function Sleep({ m }) {
  return (
    <label className="sleep111">
      睡眠定时
      <select
        aria-label="睡眠定时"
        value={m.sleep || ''}
        onChange={(e) => {
          const x = e.target.value
          m.patch({
            sleep: x === 'end' ? x : x ? Date.now() + Number(x) * 60000 : null,
          })
        }}
      >
        <option value="">关闭</option>
        {typeof m.sleep === 'number' && (
          <option value={m.sleep}>
            {new Date(m.sleep).toLocaleTimeString('zh-CN')} 停止
          </option>
        )}
        {[10, 15, 30, 45, 60, 90].map((t) => (
          <option key={t} value={t}>
            {t} 分钟
          </option>
        ))}
        <option value="end">本曲结束</option>
      </select>
    </label>
  )
}
export function MusicSettings({ m }) {
  const [status, report] = useState('')
  function check() {
    const test = new Audio()
    try {
      test.volume = 0.37
    } catch {}
    report(
      [
        test.canPlayType('audio/mpeg') ? '可解码 MP3' : '未确认 MP3 支持',
        navigator.mediaSession ? '有系统媒体接口' : '未检测到系统媒体接口',
        Math.abs(test.volume - 0.37) > 0.01 ? '请用设备音量键' : '可调媒体音量',
        window.self !== window.top ? '当前为内嵌页面' : '当前为独立页面',
      ].join(' · '),
    )
  }
  return (
    <section className="mediaPrefs">
      <h3>音乐播放</h3>
      {Object.entries({
        background: '允许后台播放',
        remember: '记忆上次聆听位置',
      }).map(([k, name]) => (
        <label key={k}>
          {name}
          <input
            type="checkbox"
            checked={m[k]}
            onChange={() => m.patch({ [k]: !m[k] })}
          />
        </label>
      ))}
      <label>
        播放模式
        <select
          aria-label="默认播放模式"
          value={m.mode}
          onChange={(e) => m.patch({ mode: e.target.value })}
        >
          {modes.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <Sleep m={m} />
      <p>
        锁屏与连续切歌取决于浏览器。系统挂起网页时，定时停止可能延后，恢复后会核对截止时间。重新打开需手动播放。
      </p>
      <button className="outlined" onClick={check}>
        检测播放兼容性
      </button>
      <p role="status">{status}</p>
      <p>
        内嵌页面受限时，
        <a
          href={
            import.meta.env.MODE === 'candidate'
              ? location.href
              : __PIANORA__.site
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          在 Safari 中打开
        </a>
        ，或将链接复制到 Safari。此检测无法验证锁屏播放。
      </p>
    </section>
  )
}
function Playlist({ m, done }) {
  const el = useRef()
  useEffect(() => {
    const d = el.current
    d.showModal()
    return () => d.close()
  }, [])
  function add(id, first) {
    m.patch({
      ids: enqueue(m.ids, id, m.id, first),
      priority: first ? id : m.priority === id ? null : m.priority,
    })
  }
  function start(ids) {
    m.play(ids[0], 0, ids)
    done()
  }
  return (
    <dialog
      ref={el}
      className="playlist111"
      aria-label="播放队列"
      onCancel={done}
      onClick={(e) => {
        if (e.target === el.current) done()
      }}
    >
      <section>
        <div className="line">
          <h2>播放队列</h2>
          <button data-fx="close" onClick={done}>
            完成
          </button>
        </div>
        <div className="listTools">
          <button onClick={() => start(all)}>播放全部</button>
          <button disabled={!m.fav.length} onClick={() => start(m.fav)}>
            播放收藏
          </button>
          <button
            disabled={!m.ids.length}
            onClick={() => m.patch({ ids: [], priority: null })}
          >
            清空队列
          </button>
        </div>
        <Sleep m={m} />
        {!m.ids.length && <p>队列已清空，当前曲目可继续聆听。</p>}
        {m.ids.map((id, i) => (
          <div className="entry111" key={id}>
            <button
              aria-current={id === m.id}
              onClick={() => {
                m.play(id, 0)
                done()
              }}
            >
              <Cover id={id} />
              {get(id).title}
            </button>
            {id !== m.id && (
              <button title="下一首播放" onClick={() => add(id, true)}>
                <Icon i={m.priority === id ? 'check' : 'next'} />
              </button>
            )}
            {[
              [-1, '上移'],
              [1, '下移'],
            ].map(([dir, label]) => (
              <button
                aria-label={label}
                key={dir}
                disabled={!m.ids[i + dir]}
                onClick={() => {
                  const ids = [...m.ids]
                  ids.splice(i, 1)
                  ids.splice(i + dir, 0, id)
                  m.patch({ ids, priority: null })
                }}
              >
                <span style={{ transform: 'rotate(' + dir * 90 + 'deg)' }}>
                  <Icon i="arrow" />
                </span>
              </button>
            ))}
            <button
              aria-label="移除"
              onClick={() =>
                m.patch({
                  ids: m.ids.filter((x) => x !== id),
                  priority: id === m.priority ? null : m.priority,
                })
              }
            >
              <Icon i="close" />
            </button>
          </div>
        ))}
        {m.ids.length < all.length && <h3>添加曲目</h3>}
        {works
          .filter((w) => !m.ids.includes(w.id))
          .map((w) => (
            <div key={w.id} className="entry111">
              <span>{w.title}</span>
              <button onClick={() => add(w.id, false)}>加入队列</button>
              {m.id !== w.id && (
                <button onClick={() => add(w.id, true)}>下一首播放</button>
              )}
            </div>
          ))}
      </section>
    </dialog>
  )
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
export function Concert({
  music: m,
  go,
  volume,
  setVolume,
  mini = false,
  cfg,
}) {
  const [sheet, display] = useState('封面欣赏'),
    [size, resize] = useState('智能'),
    [queue, edit] = useState(false)
  const [loaded, setPages] = useState(null),
    [fail, note] = useState('')
  const w = m.w
  const [visible, setVisible] = useState(!document.hidden)
  useEffect(() => {
    const visibility = () => setVisible(!document.hidden)
    document.addEventListener('visibilitychange', visibility)
    return () => document.removeEventListener('visibilitychange', visibility)
  }, [])
  const scoreView = visible && !mini && sheet !== '封面欣赏'
  useEffect(() => {
    if (!scoreView || !w || loaded?.id === w.id) return
    let active = true
    note('')
    score(w, Math.min(1100, window.innerWidth), cfg)
      .then((data) => {
        if (active)
          setPages({
            id: w.id,
            notes: timeline(data, w),
            markup: Array.from({ length: data.pages }, (_, i) => ({
              __html: data.svg(i + 1),
            })),
          })
      })
      .catch(() => {
        if (active) note('谱面载入失败，请切换至封面再重试。')
      })
    return () => {
      active = false
    }
  }, [w?.id, scoreView])
  // Only the visible key/score view needs frame-level precision.
  const [cursor, place] = useState(0)
  useEffect(() => {
    if (!scoreView || !m.playing) return
    let raf,
      last = -1
    function sync() {
      const t = m.audio.currentTime
      if (Math.abs(t - last) > 0.024) {
        place(t)
        last = t
      }
      raf = requestAnimationFrame(sync)
    }
    sync()
    return () => cancelAnimationFrame(raf)
  }, [scoreView, m.playing, m.audio])
  if (!w) return null
  const end = m.seconds || duration(w),
    pages = loaded?.id === w.id ? loaded : null
  const pos = m.playing && scoreView ? cursor : m.pos
  const active = pages?.notes.findLast((n) => n.t <= pos)
  const title = w.title
  const toggle = (
    <button
      className="spin"
      aria-label={m.loading ? '取消载入' : m.playing ? '暂停播放' : '播放'}
      onClick={m.toggle}
    >
      <span key={String(m.playing)}>
        <Icon
          i={m.loading ? 'close' : m.playing ? 'pause' : 'play'}
          size={24}
        />
      </span>
    </button>
  )
  const transport = (
    <div className={mini ? 'miniTransport' : 'transport'}>
      <button
        aria-label="上一首"
        disabled={!m.ids.length}
        onClick={() => m.step(-1)}
      >
        <Icon i="prev" />
      </button>
      {toggle}
      <button
        aria-label="下一首"
        disabled={!m.ids.length}
        onClick={() => m.step(1)}
      >
        <Icon i="next" />
      </button>
    </div>
  )
  const seek = (
    <input
      className={mini ? 'miniSeek' : 'seek111'}
      type="range"
      aria-label="播放进度"
      min={0}
      max={end}
      value={Math.min(m.pos, end)}
      step=".05"
      onChange={(e) => m.stepTo(+e.target.value)}
      style={{ '--played': (100 * m.pos) / end + '%' }}
    />
  )
  const mode = (
    <button
      className="mode111"
      title={m.mode}
      aria-label={'播放方式 · ' + m.mode}
      onClick={() =>
        m.patch({ mode: modes[(modes.indexOf(m.mode) + 1) % modes.length] })
      }
    >
      <Icon
        i={
          m.mode === '随机播放'
            ? 'shuffle'
            : m.mode === '播完停止'
              ? 'stop'
              : m.mode === '顺序播放'
                ? 'order'
                : m.mode === '单曲循环'
                  ? 'one'
                  : 'loop'
        }
      />
      {!mini && m.mode}
    </button>
  )
  const list = (
    <button data-fx="queue" aria-label="播放队列" onClick={() => edit(true)}>
      <Icon i="queue" />
      {!mini && '队列'}
    </button>
  )
  const dialog = queue && <Playlist m={m} done={() => edit(false)} />
  const state = m.error
    ? '播放中断'
    : m.waiting
      ? '缓冲中'
      : m.loading
        ? '载入中'
        : ''
  if (mini)
    return (
      <>
        <div className="mini dock111">
          <button data-fx="expand" onClick={() => go('聆听')}>
            <Cover id={w.id} />
            <strong>{state || title}</strong>
            <small>{time(m.pos)}</small>
          </button>
          {transport}
          <div className="miniOptions">
            {list}
            {mode}
            <button
              data-fx="expand"
              aria-label="展开播放器"
              onClick={() => go('聆听')}
            >
              <Icon i="expand" />
            </button>
            <button aria-label="关闭播放" onClick={m.close}>
              <Icon i="close" />
            </button>
          </div>
          {seek}
        </div>
        {dialog}
      </>
    )
  return (
    <div className={'concert hall111 ' + (m.playing ? 'sounding' : '')}>
      <div className="line">
        <button data-fx="back" onClick={() => go('曲目图书馆')}>
          <Icon i="back" />
          图书馆
        </button>
        <div className="listenViews">
          {['封面欣赏', '乐谱欣赏', '琴键欣赏'].map((x) => (
            <button
              key={x}
              className={sheet === x ? 'on' : ''}
              onClick={() => display(x)}
            >
              {x}
            </button>
          ))}
        </div>
        {list}
      </div>
      {dialog}
      {sheet === '琴键欣赏' && pages ? (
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
                .filter((n) => n.t + n.len <= pos && n.t + n.ring > pos)
                .map((n) => [n.m, 'decay']),
            )}
            lit={pages.notes
              .filter((n) => n.t <= pos && n.t + n.len > pos)
              .map((n) => n.m)}
            range={pages.notes
              .filter((n) => n.t >= pos && n.t < pos + 3)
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
        <div className="focus" key={w.id}>
          <Cover id={w.id} />
          <h1>{title}</h1>
          <em>{w.sub}</em>
          <p>{w.by}</p>
          {sheet !== '封面欣赏' && !pages && (
            <small>{fail || '正在排版…'}</small>
          )}
        </div>
      )}
      <div role="status" className="listenStatus">
        {m.error ||
          state ||
          (m.fixed
            ? '请使用设备音量键调节音乐音量'
            : m.sleep === 'end'
              ? '本曲结束后停止'
              : m.sleep
                ? new Date(m.sleep).toLocaleTimeString('zh-CN') + ' 停止'
                : '')}
      </div>
      <section className="deck">
        <div className="scrub">
          <span>{time(m.pos)}</span>
          {seek}
          <span>{time(end)}</span>
        </div>
        <div className="controls111">
          <div>
            {mode}
            <Heart music={m} id={w.id} />
          </div>
          {transport}
          <div>
            <button
              aria-label="睡眠定时"
              data-fx="queue"
              onClick={() => edit(true)}
            >
              <Icon i="sleep" />
            </button>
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
        </div>
      </section>
    </div>
  )
}
