import React, {
  useState as state,
  useEffect as effect,
  useMemo as memo,
  useRef as ref,
} from 'react'
import { set } from './storage'
import Diagnostics from './Diagnostics'
import { score } from './score'
import { Icon } from './art'
import { I, Modal, useBus } from './main'
import {
  blockPlayback,
  context,
  loadPiano,
  sound,
  silence,
  name,
  recorder,
  click,
} from './audio'
import {
  groups,
  align,
  classify,
  confirmed,
  breakdown,
  chordWindow,
  estimatePeriod,
} from './match'
const modes = ['等待跟弹', '自适应', '固定速度', '考核']
const labels = (g) => g?.keys.map(name).join(' + ')
export default function Studio({
  work,
  bar = 1,
  from,
  end,
  chapter = -1,
  hand = '双手',
  mode = '等待跟弹',
  cfg,
  link,
  status,
  error,
  record,
  resume,
  back,
  settings,
  slow,
}) {
  const [data, load] = state(null),
    [problem, warn] = state(''),
    [width, resize] = state(innerWidth)
  effect(() => {
    let live = true
    score(work, width, cfg)
      .then((v) => {
        if (live) load(v)
      })
      .catch((e) => warn(e.message))
    const fn = () => resize(innerWidth)
    window.addEventListener('resize', fn)
    return () => {
      live = false
      window.removeEventListener('resize', fn)
    }
  }, [work, width, cfg.zoom, cfg.spacing])
  if (!data)
    return (
      <main className="home">
        <button onClick={back}>返回</button>
        {problem || '正在载入乐谱…'}
      </main>
    )
  return (
    <Player
      {...{
        work,
        bar,
        from,
        end,
        chapter,
        hand,
        mode,
        cfg,
        link,
        status,
        error,
        record,
        resume,
        back,
        settings,
        data,
        slow,
      }}
    />
  )
}
function Player({
  work,
  bar,
  from,
  end,
  chapter,
  hand,
  mode,
  cfg,
  link,
  status,
  error,
  record,
  resume,
  back,
  settings,
  data,
  slow,
}) {
  const [range, setRange] = state({
    from: from ?? (chapter >= 0 || end ? bar : 1),
    to: end || data.count,
    hand,
    mode,
    chapter,
  })
  const [tempo, bpm] = state(
      Math.round(work.tempo * (slow ? 0.5 : cfg.speed / 100)),
    ),
    [loop, repeat] = state(!!slow),
    [metro, tick] = state(false)
  const [pos, move] = state(0),
    [panel, show] = state(''),
    [run, playing] = state(''),
    [notice, say] = state(''),
    [mark, paint] = state(''),
    [page, flip] = state(1),
    [full, expand] = state(false),
    [hide, fade] = state(false),
    [recording, allow] = state(false)
  const session = ref(),
    scroller = ref(),
    timeout = ref(),
    cursor = ref(0),
    seq = memo(
      () =>
        groups(
          data.notes.filter(
            (n) =>
              n.bar >= range.from &&
              n.bar <= range.to &&
              (range.hand === '双手' || n.hand === range.hand),
          ),
        ),
      [range, data],
    )
  const target = seq[pos],
    test = range.mode === '考核',
    fixed = range.mode === '固定速度',
    lesson = work.lessons[range.chapter]
  function seek(i) {
    cursor.current = i
    move(i)
    const g = seq[i]
    if (g && !session.current?.demo)
      resume({
        id: work.id,
        bar: g.bar,
        mode: range.mode,
        hand: range.hand,
        chapter: range.chapter,
        end: range.to,
        from: range.from,
      })
  }
  effect(() => {
    const i = seq.findIndex((g) => g.bar >= bar)
    cursor.current = Math.max(0, i)
    move(cursor.current)
  }, [])
  const finger = target?.notes.find((n) => n.hand === '右手')
  const tip = !finger
    ? null
    : work.id === 'star' && finger.bar <= 2
      ? [1, null, 2, null, 3, 1, null, 4, null, 5][finger.m - 60]
      : work.id === 'ode' && finger.bar <= 8
        ? [1, null, 2, null, 3, 4, null, 5][finger.m - 60]
        : work.id === 'bach' && finger.bar === 1
          ? { 67: 1, 72: 3, 76: 5 }[finger.m]
          : null
  const pages = memo(
    () =>
      data.pages
        ? [page, ...(page < data.pages && cfg.auto ? [page + 1] : [])].map(
            (p) => ({ p, markup: { __html: data.svg(p) } }),
          )
        : [],
    [data, page, cfg.auto],
  )
  effect(() => {
    const g = target
    if (!g || !data.pages) return
    const m = data.measures[g.bar - 1]
    if (cfg.auto && (m.page < page || m.page > page + 1)) {
      flip(m.page)
      return
    }
    const area = scroller.current
    const elem = document.getElementById(m.id)
    if (!elem) return
    const rect = elem.getBoundingClientRect(),
      box = area.getBoundingClientRect()
    const bg = area.querySelector('.highlight')
    Object.assign(bg.style, {
      left: rect.left - box.left + area.scrollLeft + 'px',
      top: rect.top - box.top + area.scrollTop - 6 + 'px',
      width: rect.width + 'px',
      height: rect.height + 12 + 'px',
    })
    area
      .querySelectorAll('.cue,.wrong,.right,.waiting')
      .forEach((e) => e.classList.remove('cue', 'wrong', 'right', 'waiting'))
    if (!test)
      for (const n of g.notes)
        document
          .getElementById(n.id)
          ?.classList.add(mark || (cfg.hint ? 'cue' : 'idle'))
    if (cfg.auto) {
      if (m.page > page && rect.top < box.top + box.height * 0.24) {
        flip(m.page)
        return
      }
      if (rect.bottom > box.bottom - 32 || rect.top < box.top)
        area.scrollTo({
          top: area.scrollTop + rect.top - box.top - 40,
          behavior:
            cfg.motion && !matchMedia('(prefers-reduced-motion:reduce)').matches
              ? 'smooth'
              : 'instant',
        })
    }
  }, [pos, mark, pages, test, cfg.hint, seq, full])
  function wake() {
    fade(false)
    clearTimeout(timeout.current)
    if (full) timeout.current = setTimeout(() => fade(true), 4000)
  }
  effect(() => {
    wake()
    return () => clearTimeout(timeout.current)
  }, [full])
  function fullscreen() {
    if (!full) document.documentElement.requestFullscreen?.().catch(() => {})
    else if (document.fullscreenElement) document.exitFullscreen()
    expand(!full)
  }
  function halt(save = true, completed = false) {
    const s = session.current
    if (!s) return
    session.current = null
    playing('')
    clearInterval(s.timer)
    clearTimeout(s.chord)
    clearTimeout(s.next)
    silence()
    if (s.demo) {
      blockPlayback(false)
      cursor.current = s.first
      move(s.first)
      say('')
      return
    }
    if (s.rec?.state === 'recording') s.rec.stop()
    if (!save || !s.events.some((e) => !e.off && e.m)) return
    const report = {
      stats: s.stats,
      coverage: s.matched.size,
      date: s.date,
      id: work.id,
      title: work.title,
      chapter: range.chapter,
      mode: range.mode,
      source: s.source,
      seconds: Math.max(0, Math.round((performance.now() - s.start) / 1000)),
      events: s.events,
      errors: s.errors,
      wrong: s.wrong,
      hits: s.hits,
      total: seq.length,
      pass:
        completed &&
        s.first === 0 &&
        s.matched.size === seq.length &&
        !s.wrong &&
        range.chapter >= 0,
      audio: !!s.rec,
    }
    record(report)
  }
  effect(
    () => () => {
      halt(false)
    },
    [],
  )
  useBus('status', (v) => {
    if (!v && session.current && !session.current.demo) {
      halt()
      say('输入已中断，请重新连接。')
    }
  })
  effect(() => {
    function pause() {
      if (document.hidden) halt()
    }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  })
  function navigate(b) {
    halt()
    paint('')
    say('')
    const i = seq.findIndex((g) => g.bar >= b)
    if (i !== -1) {
      seek(i)
      flip(data.measures[seq[i].bar - 1]?.page || 1)
    }
  }
  function configure(changes) {
    halt()
    show('')
    say('')
    paint('')
    const r = { ...range, ...changes }
    if (
      r.to < r.from ||
      !data.notes.some(
        (n) =>
          n.bar >= r.from &&
          n.bar <= r.to &&
          (r.hand === '双手' || n.hand === r.hand),
      )
    )
      return say('所选小节没有该声部的可练音符。')
    setRange(r)
    cursor.current = 0
    move(0)
    flip(data.measures[r.from - 1]?.page || 1)
  }
  function advance(s, i) {
    if (i + 1 < seq.length) {
      seek(i + 1)
      return
    }
    if (loop) {
      if (fixed) {
        s.restart()
        s.bins = []
      }
      seek(0)
      return
    }
    halt(true, true)
    cursor.current = 0
    move(0)
  }
  function judge(s, events) {
    let i = cursor.current
    const keys = [...new Set(events.filter(confirmed).map((e) => e.m))]
    if (
      (test || range.mode === '自适应') &&
      keys.length &&
      events.every(confirmed)
    ) {
      s.history.now = events[0].t
      const j = align(seq, i, keys, s.history, s.period, work.id)
      for (; i < j; i++) {
        s.errors.push({
          bar: seq[i].bar,
          reason: '遗漏音符',
          text: labels(seq[i]),
        })
        s.wrong++
      }
      i = j
    }
    const g = seq[i]
    if (!g) return
    const result = classify(g, events)
    const parts = breakdown(g, events)
    const summary = [
      ['已确认', parts.confirmed],
      ['缺少', parts.missing],
      ['多余', parts.extra],
      ['待确认', parts.pending],
    ]
      .filter(([, v]) => v.length)
      .map(([label, v]) => label + ' ' + v.map(name).join(' '))
      .join(' · ')
    if (events.length) events[0].group = parts
    for (const e of events) {
      e.bar = g.bar
      e.target = g.keys
      e.verdict = result
    }
    if (result === '待确认') s.stats.pending++
    if (result !== '待确认' && g.keys.length > 1) {
      s.stats.chords++
      if (result === '正确') s.stats.complete++
    }
    if (fixed && result === '正确') {
      s.stats.timed++
      s.stats.within++
    }
    const dt = events[0]?.delta
    if (
      fixed &&
      result === '正确' &&
      Math.abs(dt) > Math.max(0.06, Math.min(0.18, 12 / tempo))
    ) {
      s.stats.within--
      s.errors.push({
        bar: g.bar,
        reason: dt < 0 ? '过早起音' : '过晚起音',
        text: Math.round(dt * 1000) + ' ms',
      })
    }
    if (result === '正确') {
      const t = events[0].t,
        prev = s.history.at(-1)
      if (
        !fixed &&
        prev &&
        t - prev.t > Math.max(4, 3 * (g.q - prev.q) * s.period)
      ) {
        s.stats.pauses++
        s.errors.push({
          bar: g.bar,
          reason: '乐句停顿',
          text: (t - prev.t).toFixed(1) + ' 秒',
        })
      }
      s.history.push({ q: g.q, t, keys })
      if (s.history.length > 12) s.history.shift()
      if (!fixed) s.period = estimatePeriod(s.history, s.period)
      if (!test)
        for (const n of g.notes) {
          const elem = document.getElementById(n.id)
          elem?.classList.add('right')
          setTimeout(() => elem?.classList.remove('right'), 200)
        }
      s.hits++
      s.matched.add(i)
      s.streak = 0
      paint('')
      say(test ? '' : cfg.feedback ? '已匹配 ' + labels(g) : '')
    } else if (result === '待确认') {
      if (!test) {
        paint('waiting')
        say(
          (events.some((e) => e.state === 'unconfirmed')
            ? '无法确认 · '
            : '待确认 · ') + summary,
        )
      }
    } else {
      s.wrong++
      s.streak++
      s.errors.push({
        bar: g.bar,
        reason: result,
        text:
          '目标 ' + labels(g) + '，输入 ' + (keys.map(name).join(' + ') || '—'),
      })
      if (!test && cfg.feedback) {
        paint('wrong')
        say(
          (s.streak >= 2 && range.mode === '自适应' ? '重新定位中 · ' : '') +
            result +
            ' · ' +
            summary +
            (cfg.hint ? ' · 目标 ' + labels(g) : ''),
        )
      }
    }
    if (fixed || result === '正确') advance(s, i)
  }
  useBus('clear', () => {
    const s = session.current
    if (s) {
      clearTimeout(s.chord)
      s.pending = []
      s.bins = []
      paint('')
    }
  })
  useBus('meter', (data) => {
    if (
      data.settled &&
      !data.events.some((e) => !e.off) &&
      session.current &&
      !session.current.demo &&
      !test &&
      cfg.feedback
    ) {
      paint('')
      say('无法确认 · 请重新弹奏')
    }
  })
  useBus('preview', (ns) => {
    if (session.current && !session.current.demo && !test && cfg.feedback) {
      paint('waiting')
      say('待确认 · ' + ns.map((n) => name(n.m)).join(' '))
    }
  })
  useBus('input', (event) => {
    const s = session.current
    if (!s || s.demo || !s.at) return
    if (event.source === 'mic' && event.t < s.listening) return
    const e = { ...event, bar: seq[cursor.current]?.bar, received: Date.now() }
    s.events.push(e)
    if (e.off || e.pedal != null) return
    if (fixed) {
      const t =
        e.t -
        (event.source === 'mic'
          ? 0
          : performance.now() / 1000 - context().currentTime) -
        cfg.latency / 1000
      const i = cursor.current,
        next = seq[i + 1]
      let slot = i
      while (slot + 1 < seq.length && t > (s.at(slot) + s.at(slot + 1)) / 2)
        slot++
      e.delta = t - s.at(slot)
      if (e.delta < -0.45) return
      ;(s.bins[slot] ??= []).push(e)
      return
    }
    const windowMs = chordWindow(
      seq[cursor.current],
      work.id,
      tempo,
      cfg.tolerance,
    )
    // A late spectral review may resolve a tentative candidate within the group.
    if (confirmed(e))
      s.pending = s.pending.filter(
        (p) => p.m !== e.m || confirmed(p) || e.t - p.t > windowMs / 1000,
      )
    if (
      s.pending.length &&
      (e.t - s.pending[0].t > windowMs / 1000 ||
        s.pending.some((n) => n.m === e.m))
    ) {
      clearTimeout(s.chord)
      judge(s, s.pending)
      s.pending = []
      if (!session.current) return
    }
    s.pending.push(e)
    const flush = () => {
      if (session.current !== s) return
      const batch = s.pending
      s.pending = []
      judge(s, batch)
      requestAnimationFrame(() => {
        for (const n of batch)
          n.feedback = performance.timeOrigin + performance.now()
      })
    }
    clearTimeout(s.chord)
    if (
      s.pending.length === 1 &&
      seq[cursor.current]?.keys.length === 1 &&
      e.source === 'midi'
    )
      s.chord = setTimeout(flush, 28)
    else
      s.chord = setTimeout(
        flush,
        e.source === 'mic' && seq[cursor.current]?.keys.length === 1
          ? 38
          : Math.max(8, windowMs - 1000 * (e.t - s.pending[0].t)),
      )
  })
  async function start(demo) {
    if (session.current) {
      halt()
      return
    }
    if (!target) return
    if (!status && !demo) {
      await link()
      say('连接后请再次开始跟弹')
      return
    }
    const ac = context(),
      first = cursor.current
    const s = {
      demo,
      date: Date.now(),
      start: performance.now(),
      first,
      stats: {
        chords: 0,
        complete: 0,
        timed: 0,
        within: 0,
        pending: 0,
        pauses: 0,
      },
      events: [],
      matched: new Set(),
      hits: 0,
      wrong: 0,
      errors: [],
      streak: 0,
      history: [],
      bins: [],
      pending: [],
      period: 60 / tempo,
      source: cfg.type === 3 ? 'MIDI' : '麦克风',
    }
    session.current = s
    playing(demo ? '示范' : '跟弹')
    paint('')
    say('')
    try {
      await ac.resume()
      if (demo) {
        blockPlayback(true)
        say('载入钢琴采样…')
        await loadPiano(seq.flatMap((g) => g.notes))
      }
      if (session.current !== s) return
      if (!demo && recording) {
        s.rec = recorder()
        if (!s.rec) throw Error('当前设备无法录音')
        s.rec.ondataavailable = (e) => {
          if (s.events.some((n) => n.m && !n.off))
            set(s.date, e.data).catch(() => say('录音存储失败'))
        }
        s.rec.start()
      }
      s.listening = ac.currentTime
      let origin = ac.currentTime + 0.09,
        beat = 0,
        index = first,
        offset = first
      s.restart = () => {
        origin = ac.currentTime + 0.09
        beat = 0
        offset = 0
      }
      const count = !demo && fixed ? 4 : 0
      s.at = (i) => origin + (count + seq[i].q - seq[offset].q) * s.period
      const last = seq.at(-1),
        duration = Math.max(...last.notes.map((n) => n.d)) * s.period
      say(demo ? '钢琴示范' : count ? '预备四拍' : '正在聆听')
      s.timer = setInterval(() => {
        const now = ac.currentTime
        if ((metro || beat < count) && origin + beat * s.period < now + 0.08) {
          click(origin + beat * s.period, cfg.tick, beat % 4 === 0)
          beat++
        }
        if (demo) {
          while (index < seq.length && s.at(index) < now + 0.12) {
            for (const n of seq[index].notes)
              sound(n, s.at(index), n.d * s.period, cfg.volume)
            index++
          }
          if (
            cursor.current + 1 < seq.length &&
            s.at(cursor.current + 1) <= now
          ) {
            cursor.current++
            move(cursor.current)
          }
          if (now > s.at(seq.length - 1) + duration) {
            if (loop) {
              origin = now + 0.06
              beat = 0
              index = first
              cursor.current = first
              move(first)
            } else {
              halt(false)
              cursor.current = first
              move(first)
            }
          }
        } else if (fixed) {
          const i = cursor.current
          if (
            now >=
            s.at(i) +
              Math.min(0.42, seq[i + 1] ? (s.at(i + 1) - s.at(i)) / 2 : 0.4) +
              (cfg.type === 3 ? 0.02 : 0.25) +
              cfg.latency / 1000
          )
            judge(s, s.bins[i] || [])
        }
      }, 20)
    } catch (e) {
      halt(false)
      say(e.message)
    }
  }
  return (
    <div
      className={'studio ' + (full ? 'full ' : '') + (hide ? 'hide' : '')}
      onPointerDown={wake}
    >
      <header>
        <div className="row">
          <I
            i="back"
            title="返回"
            onClick={() => {
              if (run) {
                halt()
                return
              }
              if (full) fullscreen()
              back()
            }}
          />
          <div>
            <h3>{work.title}</h3>
            <small>
              {lesson?.[0] || '全曲练习'} · 第 {target?.bar} / {data.count} 小节
            </small>
          </div>
        </div>
        <div className="row">
          <button onClick={() => (status ? show('输入诊断') : link())}>
            <Icon i={cfg.type === 3 ? 'midi' : 'mic'} />
            {status ? '已连接' : '连接设备'}
          </button>
          <I i="book" title="教学与范围" onClick={() => show('教学与范围')} />
          <I
            i="settings"
            title="设置"
            onClick={() => {
              halt()
              settings()
            }}
          />
          <I i="full" title="全屏" onClick={fullscreen} />
        </div>
      </header>
      <div className="sheet" ref={scroller}>
        {data.pages ? (
          <>
            <div className="highlight" />{' '}
            {page === 1 && !full && (
              <div className="title">
                <h2>{work.title}</h2>
                <small>{work.sub || work.by}</small>
              </div>
            )}
            {pages.map(({ p, markup }) => (
              <div key={p} className="page" dangerouslySetInnerHTML={markup} />
            ))}
          </>
        ) : (
          <div className="panel">
            <h2>MIDI 事件匹配 · 每四拍一组</h2>
            {seq.slice(pos, pos + 12).map((g, i) => (
              <button
                key={i}
                className={!i ? 'on' : ''}
                onClick={() => {
                  halt()
                  seek(pos + i)
                }}
              >
                {test ? '•' : labels(g)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="status">
        {data.pages > 1 && (
          <>
            <button disabled={page <= 1} onClick={() => flip(page - 1)}>
              上一页
            </button>
            {page} / {data.pages}
            <button
              disabled={page >= data.pages}
              onClick={() => flip(page + 1)}
            >
              下一页
            </button>
          </>
        )}
        <span>{error || notice}</span>
        {!test && cfg.hint && (
          <b>
            目标　{labels(target)}
            {cfg.fingers && tip ? '　右手建议 ' + tip + ' 指' : ''}
          </b>
        )}
      </div>
      <footer>
        <I
          i="prev"
          title="上一小节"
          onClick={() => navigate(Math.max(range.from, target.bar - 1))}
        />
        <button className="primary" onClick={() => start(false)}>
          <Icon i={run ? 'pause' : 'mic'} />
          {run ? '暂停' + run : '开始跟弹'}
        </button>
        <I i="next" title="下一小节" onClick={() => navigate(target.bar + 1)} />
        <button disabled={!!run} onClick={() => start(true)}>
          <Icon i="play" />
          示范
        </button>
        <I
          i="loop"
          title="循环"
          active={loop}
          onClick={() => {
            halt()
            repeat(!loop)
          }}
        />
        <button
          onClick={() => {
            halt()
            show('速度')
          }}
        >
          {tempo} BPM
        </button>
        <I
          i="metro"
          title="节拍器"
          active={metro}
          onClick={() => {
            halt()
            tick(!metro)
          }}
        />
        <select
          aria-label="练习声部"
          value={range.hand}
          onChange={(e) => configure({ hand: e.target.value, chapter: -1 })}
        >
          {['双手', '左手', '右手'].map((h) => (
            <option key={h}>{h}</option>
          ))}
        </select>
        <select
          aria-label="模式"
          value={range.mode}
          onChange={(e) => configure({ mode: e.target.value })}
        >
          {modes.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </footer>
      {panel && (
        <Modal title={panel} close={() => show('')}>
          {panel === '输入诊断' ? (
            <Diagnostics {...{ cfg, status, link, error }} />
          ) : panel === '速度' ? (
            <label>
              {tempo} BPM
              <input
                type="range"
                min={Math.round(work.tempo * 0.25)}
                max={Math.round(work.tempo * 1.25)}
                value={tempo}
                onChange={(e) => bpm(+e.target.value)}
              />
            </label>
          ) : (
            <>
              <p>{work.source}</p>
              <p>{work.intro}</p>
              <p>
                {lesson?.[4] ||
                  work.lessons.find(
                    (l) => l[1] <= target.bar && l[2] >= target.bar,
                  )?.[4]}
              </p>
              <button
                onClick={() =>
                  configure({ from: 1, to: data.count, chapter: -1 })
                }
              >
                全曲
              </button>
              <button
                onClick={() =>
                  configure({ from: target.bar, to: target.bar, chapter: -1 })
                }
              >
                仅当前小节
              </button>
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  configure({
                    from: +e.target.a.value,
                    to: +e.target.b.value,
                    chapter: -1,
                  })
                }}
              >
                第{' '}
                <input
                  name="a"
                  type="number"
                  required
                  min="1"
                  max={data.count}
                  defaultValue={range.from}
                />{' '}
                至{' '}
                <input
                  name="b"
                  type="number"
                  required
                  min="1"
                  max={data.count}
                  defaultValue={range.to}
                />{' '}
                小节<button>应用</button>
              </form>
              {cfg.type !== 3 && (
                <label>
                  保存下一次跟弹的麦克风录音
                  <input
                    type="checkbox"
                    checked={recording}
                    onChange={() => allow(!recording)}
                  />
                </label>
              )}
              <p>
                章节通过条件为从头完成所有目标音组，且没有已确认的错音或遗漏。
              </p>
              {work.lessons.map(([title, from, to, h, text], j) => (
                <section key={j}>
                  <button
                    onClick={() => configure({ from, to, hand: h, chapter: j })}
                  >
                    {title} · {from} – {to} 小节 · {h}
                  </button>
                  <p>{text}</p>
                </section>
              ))}
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
