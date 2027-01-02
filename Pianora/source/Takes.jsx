import React, { useEffect, useRef, useState } from 'react'
import { get, set, keys, del } from './storage'
import {
  bus,
  name,
  context,
  recorder,
  loadPiano,
  sound,
  blockPlayback,
} from './audio'
import { gesture } from './soundscape'
import { closeNotes, midiBlob } from './takes'
import Keys from './Keys'
import { works, score } from './score'
import { Icon } from './art'
const seconds = () => performance.now() / 1000
const time = (n) =>
  Math.floor(n / 60) +
  ':' +
  String(Math.floor(n % 60)).padStart(2, '0') +
  '.' +
  (Math.floor(n * 10) % 10)
function download(blob, filename) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 8000)
}
function saveTake(s, blob) {
  const item = {
    key: 'take:' + s.created + '-' + crypto.randomUUID(),
    title: '琴房录音 · ' + new Date(s.created).toLocaleString(),
    source: s.source,
    date: s.created,
    seconds: s.duration,
    events: s.events,
    blob,
  }
  return set(item.key, item).then(() => item)
}
export function Recorder({ source, ready, cfg, lock }) {
  const ref = useRef(),
    canvas = useRef(),
    live = useRef(true),
    [state, show] = useState('idle'),
    [elapsed, tick] = useState(0),
    [message, note] = useState('')
  function pause(s) {
    const t = seconds()
    s.duration += t - s.start
    s.paused = true
    for (const e of s.held.values())
      s.events.push({ ...e, at: s.duration, off: true })
    s.held.clear()
    if (s.pedal) s.events.push({ at: s.duration, pedal: 0 })
    s.pedal = false
    if (s.rec?.state === 'recording') s.rec.pause()
  }
  async function stop() {
    const s = ref.current
    if (!s) return
    ref.current = null
    cancelAnimationFrame(s.frame)
    if (!s.paused) pause(s)
    s.input?.disconnect()
    if (live.current) show('saving')
    if (!s.rec && live.current && cfg.ui) gesture('stop', cfg.uiVol)
    try {
      if (s.rec && s.rec.state !== 'inactive') s.rec.stop()
      const blob = await s.done
      if (s.failed || (s.rec && !blob?.size))
        throw Error('未取得音频，检查麦克风权限。')
      if (!blob && !s.events.some((e) => e.m && !e.off))
        throw Error('未收到琴键演奏，未保存空白录音。')
      await saveTake(s, blob)
      if (live.current) {
        note('已保存至演奏录音')
        if (cfg.ui) gesture('save', cfg.uiVol)
      }
    } catch (e) {
      if (live.current) note('保存失败 · ' + e.message)
    } finally {
      if (live.current) {
        show('idle')
        lock(false)
      }
    }
  }
  useEffect(() => {
    live.current = true
    function push({ detail: e }) {
      const s = ref.current
      if (!s || s.paused || e.source !== s.source) return
      const { m, id, off, pedal, strength, tone, state, confidence } = e
      const at = Math.max(
        s.duration,
        s.duration +
          (e.source === 'mic' ? seconds() : e.off ? e.end : e.t) -
          s.start,
      )
      const row = { m, id, off, pedal, strength, tone, state, confidence, at }
      if (pedal != null) s.pedal = pedal >= 64
      else if (off) {
        if (!s.held.has(id)) return
        s.held.delete(id)
      } else s.held.set(id, row)
      s.events.push(row)
    }
    const leave = () => {
      if (document.hidden) stop()
    }
    document.addEventListener('visibilitychange', leave)
    bus.addEventListener('input', push)
    return () => {
      live.current = false
      bus.removeEventListener('input', push)
      document.removeEventListener('visibilitychange', leave)
      stop()
    }
  }, [])
  useEffect(() => {
    if (!ready) stop()
  }, [ready])
  function start() {
    try {
      if (!ready || ref.current) return
      const s = {
        events: [],
        source,
        created: Date.now(),
        duration: 0,
        held: new Map(),
      }
      let data
      if (source === 'mic') {
        const ac = context(),
          r = (s.rec = recorder())
        if (!r) throw Error('浏览器不支持本地录音。')
        const chunks = []
        r.ondataavailable = (e) => {
          if (e.data.size) chunks.push(e.data)
        }
        s.done = new Promise((resolve) => {
          r.onstop = () =>
            resolve(new Blob(chunks, { type: r.mimeType || chunks[0]?.type }))
        })
        r.onerror = () => {
          s.failed = true
          stop()
        }
        s.input = ac.createMediaStreamSource(r.stream)
        s.analyser = ac.createAnalyser()
        s.analyser.fftSize = 1024
        s.input.connect(s.analyser)
        data = new Float32Array(1024)
        r.start(1000)
      } else if (cfg.ui) gesture('start', cfg.uiVol)
      s.start = seconds()
      ref.current = s
      show('live')
      note('')
      lock(true)
      function draw() {
        if (!s.paused) {
          tick(s.duration + seconds() - s.start)
          const c = canvas.current?.getContext('2d')
          if (c && data) {
            s.analyser.getFloatTimeDomainData(data)
            c.clearRect(0, 0, 512, 60)
            c.beginPath()
            c.strokeStyle = '#365b4c'
            let power = 0
            data.forEach((v, i) => {
              power += v * v
              c.lineTo(i / 2, 30 - v * 84)
            })
            c.stroke()
            c.fillStyle = '#b29a70'
            c.fillRect(0, 56, 512 * Math.min(1, Math.sqrt(power / 1024) * 4), 4)
          }
        }
        s.frame = requestAnimationFrame(draw)
      }
      draw()
    } catch (e) {
      note(e.message)
      lock(false)
    }
  }
  return (
    <div className="rTools record108">
      {state === 'idle' ? (
        <button
          disabled={!ready}
          data-fx="silent"
          className="recordStart"
          onClick={start}
        >
          开始录音
        </button>
      ) : state === 'saving' ? (
        '正在保存…'
      ) : (
        <>
          <strong className={state}>{time(elapsed)}</strong>
          {source === 'mic' && (
            <canvas
              width="512"
              height="60"
              ref={canvas}
              aria-label="麦克风波形与音量"
            />
          )}
          <button
            onClick={() => {
              const s = ref.current
              if (s.paused) {
                s.start = seconds()
                s.paused = false
                s.rec?.resume()
                show('live')
              } else {
                pause(s)
                show('paused')
              }
            }}
          >
            {state === 'live' ? '暂停录音' : '继续录音'}
          </button>
          <button data-fx="silent" onClick={stop}>
            停止录音
          </button>
        </>
      )}
      {message && <span role="status">{message}</span>}
    </div>
  )
}
function Follow({ work, bar }) {
  const [data, load] = useState(),
    [error, warn] = useState(''),
    box = useRef()
  useEffect(() => {
    let live = true
    score(work, 740, { zoom: 1, spacing: 10, replay: true })
      .then((d) => {
        if (live) load(d)
      })
      .catch((e) => warn(e.message))
    return () => {
      live = false
    }
  }, [work])
  const current = data?.measures[bar - 1],
    page = current?.page
  const markup = React.useMemo(
    () => (page ? { __html: data.svg(page) } : null),
    [data, page],
  )
  React.useLayoutEffect(() => {
    const node = box.current
    if (!node || !current) return
    const active = node.querySelector('#' + CSS.escape(current.id))
    if (!active) return
    active.classList.add('playingBar')
    const bb = active.getBoundingClientRect()
    node.scrollTop +=
      bb.y -
      node.getBoundingClientRect().y +
      bb.height / 2 -
      node.clientHeight / 2
    return () => active.classList.remove('playingBar')
  }, [current])
  return markup ? (
    <div ref={box} className="scoreReplay" dangerouslySetInnerHTML={markup} />
  ) : (
    <small>{error || '等待录音中的小节位置'}</small>
  )
}
export function Player({ item, url, work }) {
  const [t, seek] = useState(0),
    [playing, run] = useState(false),
    [error, warn] = useState(''),
    cancel = useRef(() => {}),
    pos = useRef(0)
  const events = item.events || [],
    track = React.useMemo(() => closeNotes(events, item.seconds), [item])
  const actual = url
    ? events.filter((e) => e.m && !e.off && e.at <= t && t - e.at < 0.45)
    : track.filter((n) => n.at <= t && n.end > t)
  const last = events.findLast((e) => e.m && !e.off && e.at <= t)
  function timeAt(v) {
    pos.current = v
    seek(v)
  }
  function stop() {
    cancel.current()
    run(false)
    blockPlayback(false, 'take')
  }
  useEffect(
    () => () => {
      cancel.current()
      blockPlayback(false, 'take')
    },
    [],
  )
  async function play() {
    if (playing) return stop()
    if (pos.current >= item.seconds) timeAt(0)
    let done = false,
      frame
    const active = new Map()
    cancel.current = () => {
      done = true
      cancelAnimationFrame(frame)
      for (const off of active.values()) off()
    }
    run(true)
    blockPlayback(true, 'take')
    try {
      const ac = context()
      await loadPiano(track)
      if (done) return
      let i = 0
      const zero = ac.currentTime - pos.current + 0.04
      function update() {
        const now = Math.max(0, ac.currentTime - zero)
        while (i < track.length && track[i].at < now + 0.16) {
          const n = track[i++]
          if (n.end <= now) continue
          active.set(
            n,
            sound(
              n,
              zero + Math.max(n.at, now),
              n.end - Math.max(now, n.at),
              1,
              'piano',
              Math.max(0, now - n.at),
            ),
          )
        }
        for (const n of active.keys()) if (n.end + 0.6 < now) active.delete(n)
        timeAt(Math.min(now, item.seconds))
        if (now >= item.seconds) {
          stop()
          return
        }
        frame = requestAnimationFrame(update)
      }
      update()
    } catch (e) {
      stop()
      warn(e.message)
    }
  }
  return (
    <section className="play108">
      {url ? (
        <audio
          controls
          src={url}
          onPlay={() => blockPlayback(true, 'take')}
          onPause={() => blockPlayback(false, 'take')}
          onTimeUpdate={(e) => timeAt(e.target.currentTime)}
        />
      ) : (
        <div className="rTools">
          <button className="primary" onClick={play}>
            {playing ? '暂停回放' : '回放演奏'}
          </button>
          <input
            aria-label="回放位置"
            type="range"
            min="0"
            max={item.seconds}
            step=".01"
            value={t}
            onChange={(e) => {
              stop()
              timeAt(+e.target.value)
            }}
          />
          <span>{time(t)}</span>
        </div>
      )}
      <p>
        {last?.bar ? '第 ' + last.bar + ' 小节 · ' : ''}
        {actual.map((n) => name(n.m)).join('  ') || '—'}{' '}
        {last?.feedbackState === '隐藏'
          ? last.verdict
          : last?.feedbackState ||
            last?.verdict ||
            (last?.state && last.state !== 'confirmed' ? '尚未确认' : '')}
      </p>
      {work && !work.midi && !item.task && (
        <Follow work={work} bar={last?.bar} />
      )}
      <Keys
        feedback={Object.fromEntries(
          events
            .filter((e) => !e.off && e.m && e.at <= t && t - e.at < 0.38)
            .map((e) => [
              e.m,
              e.state && e.state !== 'confirmed'
                ? 'uncertain'
                : e.target
                  ? e.target.includes(e.m)
                    ? 'correct'
                    : 'wrong'
                  : '',
            ]),
        )}
        lit={actual
          .filter((e) => !e.state || e.state === 'confirmed')
          .map((n) => n.m)}
        size="88 键"
        labels={false}
      />
      {error}
    </section>
  )
}
export function practiceTake(report) {
  const events = report.events.map((e) => ({
    ...e,
    at: Math.max(
      0,
      ((e.capture || e.received) - (report.recordStart || report.date)) / 1000,
    ),
  }))
  return {
    ...report,
    events,
    seconds: Math.max(report.seconds, (events.at(-1)?.at || 0) + 0.25),
  }
}
function Entry({ item, onEdit, onRemove }) {
  const [open, toggle] = useState(false),
    [url, useUrl] = useState('')
  useEffect(() => {
    if (!item.blob || !open) return
    const s = URL.createObjectURL(item.blob)
    useUrl(s)
    return () => URL.revokeObjectURL(s)
  }, [item.blob, open])
  return (
    <section className="clip108">
      <div className="rTools">
        <button className="clipTitle" onClick={() => toggle(!open)}>
          {item.title}
        </button>
        <button
          aria-label={item.star ? '取消收藏' : '收藏'}
          className={item.star ? 'on' : ''}
          onClick={() => onEdit({ ...item, star: !item.star })}
        >
          <Icon i="heart" />
        </button>
        <button onClick={() => toggle(!open)}>
          {open ? '收起' : '打开录音'}
        </button>
      </div>
      <small>
        {new Date(item.date).toLocaleString()} · {time(item.seconds)} ·{' '}
        {{ mic: '麦克风', midi: 'MIDI', screen: '屏幕钢琴' }[item.source]}　
        {item.work}
      </small>
      {open && (
        <>
          {(!item.blob || url) && <Player item={item} url={url} />}
          <div className="rTools">
            <button
              onClick={() => {
                const title = prompt('录音名称', item.title)?.trim()
                if (title) onEdit({ ...item, title })
              }}
            >
              重命名
            </button>
            <select
              aria-label="关联曲目"
              value={item.work || ''}
              onChange={(e) => onEdit({ ...item, work: e.target.value })}
            >
              <option value="">未关联曲目</option>
              {works.map((w) => (
                <option key={w.id}>{w.title}</option>
              ))}
            </select>
            <button
              onClick={async () =>
                download(
                  item.blob || (await midiBlob(item.events, item.seconds)),
                  item.title +
                    (item.blob
                      ? '.' + item.blob.type.split('/')[1].split(';')[0]
                      : '.mid'),
                )
              }
            >
              导出{item.blob ? '音频' : ' MIDI'}
            </button>
            <button
              onClick={() => confirm('删除这份本地录音？') && onRemove(item)}
            >
              删除录音
            </button>
          </div>
        </>
      )}
    </section>
  )
}
export function Archive({ history, showReport }) {
  const [rows, load] = useState(null),
    [error, warn] = useState('')
  async function refresh() {
    try {
      const all = await keys()
      load(
        (
          await Promise.all(
            all.filter((k) => String(k).startsWith('take:')).map((k) => get(k)),
          )
        )
          .filter(Boolean)
          .sort(
            (a, b) => Number(!!b.star) - Number(!!a.star) || b.date - a.date,
          ),
      )
    } catch (e) {
      warn(e.message)
    }
  }
  useEffect(() => {
    refresh()
  }, [])
  return (
    <>
      <h2>演奏录音</h2>
      <p>仅保存在本机浏览器中。清除网站数据前，请先导出要保留的演奏。</p>
      {error}
      {!rows
        ? '读取中…'
        : !rows.length
          ? '还没有自由录音。'
          : rows.map((item) => (
              <Entry
                key={item.key}
                item={item}
                onEdit={(v) =>
                  set(item.key, v)
                    .then(refresh)
                    .catch((e) => warn(e.message))
                }
                onRemove={() =>
                  del(item.key)
                    .then(refresh)
                    .catch((e) => warn(e.message))
                }
              />
            ))}
      <h3>随谱演奏记录</h3>
      {history
        .filter((r) => r.audio || (r.events?.length && r.source !== '麦克风'))
        .map((r) => (
          <button key={r.date} className="entry" onClick={() => showReport(r)}>
            {r.title} · {new Date(r.date).toLocaleString()}
            <Icon i="arrow" />
          </button>
        ))}
    </>
  )
}
