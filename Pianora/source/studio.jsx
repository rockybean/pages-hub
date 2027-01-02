import { log } from './engine/diagnosticLog.js'
import { buildInfo } from './About'
import { observation } from './practice'
import Journey from './Journey'
import { edition, lessonTask, lessonMode, independent } from './learning'
import React, {
  useState as state,
  useEffect as effect,
  useMemo as memo,
  useRef as ref,
} from 'react'
import Keys from './Keys'
import { disconnect, currentPhase } from './audio'
import { set, localKey } from './storage'
import { Coach, technique } from './Teaching'
import { gesture, cancelVoice, Voice } from './soundscape'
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
  follow,
  practiceVerdict,
  confirmed,
  breakdown,
  groupWindow,
  estimatePeriod,
} from './match'
import { inPart } from './parts.js'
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
  guided,
  skill,
  original,
  savedTempo,
  savedLoop,
  blocked,
  heardBefore,
  task: initialTask,
  phase = 0,
  savedStage,
  coach,
  savedIndex,
  returnTo,
  recalibrate,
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
      <main className="loader">
        <img src="./mark.svg" />
        <h2>{problem || '正在载入乐谱…'}</h2>
        <p>
          {work.title} · {work.by}
        </p>
        <button className="outlined" onClick={back}>
          返回
        </button>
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
        guided,
        skill,
        original,
        savedTempo,
        savedLoop,
        blocked,
        heardBefore,
        task: initialTask,
        phase,
        savedStage,
        coach,
        savedIndex,
        returnTo,
        recalibrate,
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
  guided,
  skill,
  original,
  savedTempo,
  savedLoop,
  blocked,
  heardBefore,
  task: initialTask,
  phase = 0,
  savedStage,
  coach,
  savedIndex,
  returnTo,
  recalibrate,
}) {
  const [screen, toggle] = state(
      () =>
        JSON.parse(localStorage.getItem(localKey('screen')) ?? 'null') ??
        (!cfg.calibrated && cfg.type !== 3 && !cfg.basic),
    ),
    [layout, view] = state(
      !screen && !work.rows && (cfg.calibrated || cfg.basic)
        ? '专注乐谱'
        : '乐谱与琴键',
    ),
    [size, zoom] = state('智能'),
    [task, assign] = state(initialTask),
    [chapterStep, goStep] = state(phase),
    [stage, stageSet] = state(
      savedStage ?? (mode === '考核' ? 4 : mode === '固定速度' ? 3 : 0),
    ),
    [flash, light] = state({}),
    [live, sounding] = state([]),
    [demoKeys, animate] = state([]),
    [compact, shrink] = state(false)
  const [signal, updateSignal] = state(currentPhase)
  useBus('phase', updateSignal)
  const lights = ref({})
  function color(ms, state) {
    for (const m of ms) {
      clearTimeout(lights.current[m])
      lights.current[m] = setTimeout(
        () => light((old) => ({ ...old, [m]: '' })),
        state === 'mistake' ? 780 : state === 'uncertain' ? 640 : 410,
      )
    }
    light((old) => ({
      ...old,
      ...Object.fromEntries(ms.map((m) => [m, state])),
    }))
  }
  effect(
    () => () => {
      Object.values(lights.current).forEach(clearTimeout)
    },
    [],
  )
  function source(v) {
    connection.current++
    halt(true, false, true)
    disconnect()
    playing('')
    toggle(v)
    localStorage.setItem(localKey('screen'), JSON.stringify(v))
    show('')
    say('')
    light({})
    sounding([])
    paint('')
    allow(false)
  }
  const [heard, hear] = state(!!heardBefore),
    [help, assist] = state(false),
    [beatFlash, pulse] = state(null),
    [selecting, setSelection] = state(null)
  const drag = ref(),
    connection = ref(0),
    topic = skill != null ? technique(skill) : null
  const [range, setRange] = state({
    from: from ?? (chapter >= 0 || end ? bar : 1),
    to: end || data.count,
    hand,
    mode,
    chapter,
  })
  const [tempo, bpm] = state(
      savedTempo ||
        Math.round(
          slow
            ? (original || work.tempo) * 0.5
            : (work.tempo * cfg.speed) / 100,
        ),
    ),
    [loop, repeat] = state(savedLoop ?? !!slow),
    [metro, tick] = state(() => mode === '固定速度' && !!coach)
  const [panel, show] = state(guided ? '本课目标' : ''),
    [run, playing] = state(''),
    [notice, say] = state(''),
    [mark, paint] = state(''),
    [page, flip] = state(1),
    [full, expand] = state(false),
    [hide, fade] = state(false),
    [recording, allow] = state(false)
  const guide = ref(false),
    session = ref(),
    scroller = ref(),
    timeout = ref(),
    whole = memo(
      () =>
        groups(
          data.notes.filter(
            (n) =>
              n.bar >= range.from && n.bar <= range.to && inPart(n, range.hand),
          ),
        ),
      [range, data],
    )
  const seq = memo(() => lessonTask(whole, task), [whole, task])
  const exercise = task && task.type !== 'slice'
  const [pos, move] = state(() =>
    seq[savedIndex]?.bar === bar
      ? savedIndex
      : task
        ? 0
        : Math.max(
            0,
            seq.findIndex((g) => g.bar >= bar),
          ),
  )
  const cursor = ref(pos)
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
        coach,
        edition,
        task,
        savedStage: stage,
        returnTo,
        savedIndex: i,
        phase: chapterStep,
        skill,
        guided: false,
        savedTempo: tempo,
        savedLoop: loop,
        heardBefore: heard,
        slow,
        original,
        bar: g.bar,
        mode: range.mode,
        hand: range.hand,
        chapter: range.chapter,
        end: range.to,
        from: range.from,
      })
  }
  effect(() => {
    if (!target || session.current?.demo) return
    resume({
      id: work.id,
      coach,
      edition,
      task,
      savedStage: stage,
      returnTo,
      savedIndex: pos,
      phase: chapterStep,
      skill,
      slow,
      original,
      bar: target.bar,
      mode: range.mode,
      hand: range.hand,
      chapter: range.chapter,
      end: range.to,
      from: range.from,
      guided: panel === '本课目标',
      savedTempo: tempo,
      savedLoop: loop,
      heardBefore: heard,
    })
  }, [range, tempo, loop, heard, panel, task, stage, chapterStep])
  const finger = target?.notes.find(
    (n) => n.hand === (work.id === 'farmer' ? '左手' : '右手'),
  )
  const tip = !finger
    ? null
    : work.id === 'dream' &&
        [2, 10].includes(finger.bar) &&
        finger.m === 65 &&
        finger.q % 4 === 1
      ? 5
      : work.id === 'sonata' && [1, 29].includes(finger.bar)
        ? { 72: 1, 76: 3, 79: 5 }[finger.m]
        : work.id === 'leaf' &&
            [1, 9].includes(finger.bar) &&
            finger.q % 3 === 0
          ? 4
          : work.id === 'farmer' && finger.q <= 0.5
            ? { 48: 5, 53: 2 }[finger.m]
            : work.id === 'arabesque' && [3, 4].includes(finger.bar)
              ? { 69: 1, 71: 2, 72: 3, 74: 4, 76: 5 }[finger.m]
              : work.id === 'star' && finger.bar <= 2
                ? [1, null, 2, null, 3, 1, null, 4, null, 5][finger.m - 60]
                : work.id === 'ode' && finger.bar <= 8
                  ? [1, null, 2, null, 3, 4, null, 5][finger.m - 60]
                  : work.id === 'bach' && finger.bar === 1
                    ? { 67: 1, 72: 3, 76: 5 }[finger.m]
                    : work.id.startsWith('elise') && finger.bar < 3
                      ? { 76: 5, 75: 4 }[finger.m]
                      : work.id === 'minuet' && finger.bar === 1
                        ? { 74: 5, 67: 1, 69: 2, 71: 3, 72: 4 }[finger.m]
                        : null
  const pages = memo(
    () =>
      data.pages
        ? [
            page,
            ...(page < data.pages && cfg.auto && cfg.layout !== '分页乐谱'
              ? [page + 1]
              : []),
          ].map((p) => ({ p, markup: { __html: data.svg(p) } }))
        : [],
    [data, page, cfg.auto, cfg.layout],
  )
  effect(() => {
    const g = target
    if (!g || exercise || !data.pages || layout === '专注琴键') return
    const m = data.measures[g.bar - 1]
    if (
      cfg.auto &&
      (m.page < page || m.page > page + (cfg.layout === '分页乐谱' ? 0 : 1))
    ) {
      flip(m.page)
      return
    }
    const area = scroller.current
    const elem = document.getElementById(m.id)
    if (!elem) return
    const lines = Array.from(area.querySelectorAll('.system'))
    const ix = lines.indexOf(elem.closest('.system'))
    const count = { 单行专注: 1, 双行练习: 2 }[cfg.layout]
    lines.forEach(
      (line, i) =>
        (line.style.opacity =
          !count ||
          !cfg.auto ||
          (i >= Math.min(ix, lines.length - count) &&
            i < Math.min(ix, lines.length - count) + count)
            ? '1'
            : '0'),
    )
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
      if (rect.bottom > box.bottom - 32 || rect.top < box.top || count)
        area.scrollTo({
          top:
            area.scrollTop +
            rect.top -
            box.top -
            (count === 1 ? Math.max(10, (box.height - rect.height) / 2) : 36),
          behavior:
            cfg.motion && !matchMedia('(prefers-reduced-motion:reduce)').matches
              ? 'smooth'
              : 'instant',
        })
    }
  }, [pos, mark, pages, test, cfg.hint, seq, full, cfg.layout, layout, compact])
  function wake() {
    fade(false)
    clearTimeout(timeout.current)
    if (full && !session.current)
      timeout.current = setTimeout(() => fade(true), 4000)
  }
  effect(() => {
    wake()
    return () => clearTimeout(timeout.current)
  }, [full, run])
  effect(() => {
    const exit = () => {
      if (!document.fullscreenElement) expand(false)
    }
    document.addEventListener('fullscreenchange', exit)
    return () => {
      document.removeEventListener('fullscreenchange', exit)
      connection.current++
      clearTimeout(drag.current?.timer)
    }
  }, [])
  effect(() => {
    const area = scroller.current
    area?.querySelectorAll('.measure').forEach((el) => {
      const b = data.measures.findIndex((x) => x.id === el.id) + 1
      el.classList.toggle(
        'selectedBar',
        !!selecting &&
          b >= Math.min(...selecting) &&
          b <= Math.max(...selecting),
      )
    })
  }, [selecting, pages, exercise])
  function point(e) {
    // A measure also owns the empty space between the two staves.
    const hit = Array.from(scroller.current.querySelectorAll('.measure')).find(
      (el) => {
        const r = el.getBoundingClientRect()
        return (
          e.clientX >= r.left &&
          e.clientX <= r.right &&
          e.clientY >= r.top - 5 &&
          e.clientY <= r.bottom + 5
        )
      },
    )
    return hit ? data.measures.findIndex((m) => m.id === hit.id) + 1 : 0
  }
  effect(() => {
    const root = scroller.current
    if (!root) return
    const preventScroll = (e) => {
      if (drag.current?.active && e.cancelable) e.preventDefault()
    }
    root.addEventListener('touchmove', preventScroll, { passive: false })
    return () => root.removeEventListener('touchmove', preventScroll)
  }, [exercise])
  function down(e) {
    if (run || !data.pages || !e.isPrimary) return
    const b = point(e)
    if (!b) return
    release()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const d = (drag.current = { x: e.clientX, y: e.clientY, b })
    d.timer = setTimeout(() => {
      d.active = true
      setSelection([b, b])
    }, 330)
  }
  function sweep(e) {
    const d = drag.current
    if (!d) return
    if (d.active) {
      const b = point(e)
      if (b) setSelection([d.b, b])
    } else if (Math.hypot(d.x - e.clientX, d.y - e.clientY) > 9)
      clearTimeout(d.timer)
  }
  function release() {
    clearTimeout(drag.current?.timer)
    drag.current = null
  }

  function fullscreen() {
    if (!full) document.documentElement.requestFullscreen?.().catch(() => {})
    else if (document.fullscreenElement) document.exitFullscreen()
    expand(!full)
  }
  function halt(save = true, completed = false, quiet = false) {
    const s = session.current
    if (!s) return
    session.current = null
    playing('')
    pulse(null)
    clearInterval(s.timer)
    clearTimeout(s.chord)
    clearTimeout(s.next)
    if (s.demo) silence()
    if (s.demo) {
      animate([])
      blockPlayback(false)
      cursor.current = s.first
      move(s.first)
      say('')
      return
    }
    if (s.rec?.state === 'recording') s.rec.stop()
    if (!save || !s.events.some((e) => !e.off && e.m)) return
    const clean =
      !s.skips &&
      completed &&
      s.first === 0 &&
      s.matched.size === seq.length &&
      !s.wrong &&
      !s.stats.pending &&
      !s.unresolved &&
      !s.interrupted &&
      (!fixed || (s.stats.timed > 0 && s.stats.within / s.stats.timed >= 0.8))
    const report = {
      coach:
        coach?.tag &&
        (coach.hand !== range.hand ||
          coach.from !== range.from ||
          coach.to !== range.to ||
          coach.mode !== range.mode ||
          JSON.stringify(coach.task) !== JSON.stringify(task || undefined))
          ? undefined
          : coach,
      completed,
      interrupted: !!s.interrupted,
      unresolved: s.unresolved || 0,
      skipped: s.errors.some((e) => e.reason === '跳过'),
      reaction: s.reaction,
      parts: new Set(seq.flatMap((g) => g.notes.map((n) => n.hand))).size,
      barStarts: seq.reduce((map, g, i) => {
        map[g.bar] ??= i
        return map
      }, {}),
      handsByBar: seq.reduce((map, g) => {
        const hands = (map[g.bar] ??= [])
        for (const n of g.notes) if (!hands.includes(n.hand)) hands.push(n.hand)
        return map
      }, {}),
      version: buildInfo.version,
      build: buildInfo.build,
      edition,
      task,
      taskClean: clean,
      fullCount: whole.length,
      fullFrom: range.from,
      fullTo: range.to,
      stage,
      from: task?.type === 'slice' ? seq[0].bar : range.from,
      to: task?.type === 'slice' ? seq.at(-1).bar : range.to,
      hand: range.hand,
      tempo,
      skill,
      course: topic?.title || lesson?.[0],
      stats: s.stats,
      cleanLoops:
        !s.skips &&
        !s.unresolved &&
        !s.interrupted &&
        s.prevErrors === s.errors.length &&
        s.prevPending === s.stats.pending
          ? s.cleanLoops
          : 0,
      pedal: s.events.filter((e) => e.pedal != null).map((e) => e.pedal),
      coverage: s.matched.size,
      date: s.date,
      recordStart: s.recordStart,
      id: work.id,
      title: work.title,
      chapter: range.chapter,
      mode: range.mode,
      source: s.source,
      seconds: Math.max(0, Math.round((performance.now() - s.start) / 1000)),
      observations: s.observations,
      events: s.events,
      errors: s.errors,
      wrong: s.wrong,
      hits: s.hits,
      total: seq.length,
      pass:
        clean &&
        (!task ||
          (lesson?.[5] === '找键' && task.type === 'keys' && stage === 2)) &&
        (lesson?.[5] !== '找键' ||
          (task?.type === 'keys' && stage === 2) ||
          stage === 4) &&
        (!independent(lesson) || stage === 4) &&
        ((range.chapter >= 0 &&
          lesson?.[1] === range.from &&
          lesson?.[2] === range.to &&
          lesson?.[3] === range.hand) ||
          (topic &&
            topic.opts.bar === range.from &&
            topic.opts.end === range.to &&
            topic.opts.hand === range.hand &&
            (skill !== 1 || (fixed && s.stats.within >= s.stats.timed * 0.8)) &&
            (skill !== 8 ||
              screen ||
              cfg.type !== 3 ||
              s.events.some(
                (e, i) =>
                  e.pedal >= 64 &&
                  s.events.slice(i + 1).some((x) => x.pedal < 64),
              )))),
      audio: !!s.rec,
    }
    record(
      { ...report, pass: !!report.pass },
      quiet,
      report.pass ? seq.flatMap((g) => g.notes) : null,
      heard,
    )
  }
  effect(
    () => () => {
      halt(false)
    },
    [],
  )
  useBus('status', (v) => {
    if (!v && !screen && session.current && !session.current.demo) {
      session.current.interrupted = true
      halt()
      say('输入已中断，请重新连接。')
    }
  })
  effect(() => {
    function pause() {
      if (document.hidden && session.current) {
        session.current.interrupted = true
        halt()
      }
    }
    document.addEventListener('visibilitychange', pause)
    return () => document.removeEventListener('visibilitychange', pause)
  })
  function navigate(b) {
    show('')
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
        (n) => n.bar >= r.from && n.bar <= r.to && inPart(n, r.hand),
      )
    )
      return say('所选小节没有该声部的可练音符。')
    if (changes.mode)
      stageSet(
        changes.mode === '固定速度' ? 3 : changes.mode === '考核' ? 4 : 0,
      )
    if (
      changes.chapter != null ||
      changes.hand ||
      changes.from != null ||
      changes.to != null
    ) {
      assign(null)
      goStep(0)
      hear(false)
      if (!changes.mode && changes.chapter != null) {
        r.mode = lessonMode(work.lessons[r.chapter])
        stageSet(r.mode === '考核' ? 4 : 0)
      }
    }
    setRange(r)
    assist(false)
    setSelection(null)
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
      const clean =
        !s.skips &&
        !s.unresolved &&
        s.wrong === s.prevWrong &&
        s.stats.pending === s.prevPending &&
        s.errors.length === s.prevErrors &&
        (s.laps || !s.first)
      s.cleanLoops = clean ? s.cleanLoops + 1 : 0
      s.trail = []
      s.laps++
      s.prevWrong = s.wrong
      s.prevPending = s.stats.pending
      s.prevErrors = s.errors.length
      if (s.cleanLoops >= 2 && !test)
        say('连续 ' + s.cleanLoops + ' 轮无错 · 可以尝试提高一档速度')
      if (fixed) {
        s.restart()
        s.bins = []
      }
      seek(0)
      return
    }
    halt(true, true)
    cursor.current = 0
    seek(0)
  }
  function judge(s, events) {
    let i = cursor.current
    const keys = [...new Set(events.filter(confirmed).map((e) => e.m))]
    if (
      (test || range.mode === '自适应') &&
      keys.length &&
      events.every(confirmed)
    ) {
      s.microphone = events[0].source === 'mic'
      const j = follow(seq, i, keys, s, work.id, events[0].t)
      for (; i < j; i++) {
        // A gap in the microphone stream is not proof that a player skipped a key.
        if (events[0].source === 'mic') {
          s.observations.push(
            observation(seq[i], breakdown(seq[i], []), '待确认', i, s.laps),
          )
          s.stats.pending++
          continue
        }
        s.observations.push(
          observation(seq[i], breakdown(seq[i], []), '遗漏音符', i, s.laps),
        )
        if (seq[i].keys.length > 1) s.stats.chords++
        s.errors.push({
          index: i,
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
    const mic = !screen && cfg.type !== 3
    const result = practiceVerdict(
      g,
      events,
      groupWindow(seq, i, work.id, tempo, cfg.tolerance, s.period),
      mic,
    )
    const parts = breakdown(g, events)
    if (mic) log.match(g, events, result, range.hand, range.mode, i)
    s.lastDetected = events
      .filter((e) => !e.off)
      .map((e) => name(e.m) + (confirmed(e) ? '' : ' ?'))
      .join('、')
    s.observations.push(
      observation(g, parts, result, i, s.laps, events[0]?.delta),
    )
    if (!test) {
      if (parts.confirmed.length) color(parts.confirmed, 'correct')
      if (parts.extra.length)
        color(parts.extra, result === '待确认' ? 'uncertain' : 'mistake')
      if (g.keys.length > 1 && parts.missing.length && stage < 2)
        color(parts.missing, 'uncertain')
      if (parts.pending.length) color(parts.pending, 'uncertain')
    }
    if (events.length) events[0].q = g.q
    const summary =
      (g.keys.length > 1
        ? '已确认 ' + parts.confirmed.length + '/' + g.keys.length + ' · '
        : '') +
      [
        ['已确认', g.keys.length > 1 ? [] : parts.confirmed],
        ['尚未确认', parts.missing],
        [result === '待确认' ? '待确认' : '多余', parts.extra],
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
      e.feedbackState = test
        ? '隐藏'
        : !confirmed(e) || (result === '待确认' && !g.keys.includes(e.m))
          ? '待确认'
          : g.keys.includes(e.m)
            ? '已确认'
            : '错音'
      e.dispatched = performance.timeOrigin + performance.now()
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
        index: i,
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
          index: i,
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
      s.uncertain = 0
      s.hits++
      s.matched.add(i)
      s.streak = 0
      assist(false)
      paint('')
      say(test || stage === 5 ? '' : cfg.feedback ? '已匹配 ' + labels(g) : '')
    } else if (result === '待确认') {
      if (!test) {
        if (++s.uncertain >= 3) assist(true)
        paint('waiting')
        say(
          g.keys.length > 1 && stage < 2
            ? (keys.length ? '听到 ' + keys.map(name).join('、') + ' · ' : '') +
                summary
            : '未确认琴音',
        )
      }
    } else {
      s.wrong++
      s.streak = s.miss === i ? s.streak + 1 : 1
      s.miss = i
      if (!test && s.streak >= 3) assist(true)
      s.errors.push({
        index: i,
        bar: g.bar,
        reason: result,
        text:
          '目标 ' + labels(g) + '，输入 ' + (keys.map(name).join(' + ') || '—'),
      })
      if (!test && cfg.feedback) {
        if (g.keys.length === 1 && s.streak >= 2 && stage !== 5)
          color(parts.missing, 'goal')
        paint('wrong')
        say(
          (s.streak >= 2 && range.mode === '自适应' ? '重新定位中 · ' : '') +
            result +
            ' · ' +
            (stage === 5 ? '请对照乐谱再试' : summary) +
            (cfg.hint && stage !== 5 ? ' · 目标 ' + labels(g) : '') +
            (s.streak >= 2 && tip && cfg.fingers
              ? ' · 试用' + finger.hand + ' ' + tip + ' 指'
              : ''),
        )
      }
    }
    if (fixed || result === '正确') advance(s, i)
  }
  useBus('clear', () => {
    sounding([])
    light({})
    const s = session.current
    if (s) {
      clearTimeout(s.chord)
      s.pending = []
      s.trail = []
      s.bins = []
      paint('')
    }
  })
  useBus('processed', (through) => {
    const s = session.current
    if (!s || s.demo || !Number.isFinite(through)) return
    s.through = through
    if (s.pending.length && through >= s.closeAt) s.flush?.()
  })
  useBus('meter', (data) => {
    if (
      data.settled &&
      !data.events.some((e) => !e.off) &&
      session.current &&
      !session.current.demo
    ) {
      session.current.unresolved = (session.current.unresolved || 0) + 1
      if (test || !cfg.feedback) return
      if (++session.current.uncertain >= 3) assist(true)
      paint('')
      say('未确认琴音')
    }
  })
  useBus('preview', (ns) => {
    if (session.current && !session.current.demo && !test && cfg.feedback) {
      paint('waiting')
      color(
        ns.map((n) => n.m),
        'uncertain',
      )
      say('琴音确认中')
    }
  })
  useBus('input', (event) => {
    const s = session.current
    if ((event.source === 'screen') !== screen || s?.demo) return
    if (event.m && !screen && !blocked) {
      if (event.off) sounding((a) => a.filter((m) => m !== event.m))
      else if (confirmed(event)) sounding((a) => [...new Set([...a, event.m])])
      else if (!test) color([event.m], 'uncertain')
    }
    if (!s || !s.at || blocked) return
    if (event.id && !event.off) {
      s.consumed ??= new Set()
      if (s.consumed.has(event.id)) return
      s.consumed.add(event.id)
    }
    if (event.source === 'mic' && event.t < s.listening) return
    const e = { ...event, bar: seq[cursor.current]?.bar, received: Date.now() }
    s.events.push(e)
    if (e.off || e.pedal != null) return
    if (confirmed(e) && !fixed)
      s.reaction ??= Math.round(performance.now() - s.start)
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
    const chordSpan = () =>
      Math.min(
        seq[cursor.current]?.keys.length === 1
          ? e.source === 'mic'
            ? 48
            : 32
          : Infinity,
        groupWindow(
          seq,
          cursor.current,
          work.id,
          tempo,
          cfg.tolerance,
          s.period,
        ),
      )
    let windowMs = chordSpan()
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
      // The previous batch may have advanced from a single note to a chord.
      windowMs = chordSpan()
    }
    s.pending.push(e)
    if (!test && confirmed(e) && seq[cursor.current].keys.includes(e.m)) {
      color([e.m], 'correct')
      const g = seq[cursor.current]
      if (g.keys.length > 1 && stage < 2 && cfg.feedback) {
        const part = breakdown(g, s.pending)
        color(part.missing, 'uncertain')
        say('已确认 ' + part.confirmed.length + '/' + g.keys.length + ' 个音')
      }
    }
    const flush = () => {
      if (session.current !== s || !s.pending.length) return
      const batch = s.pending
      s.pending = []
      judge(s, batch)
      requestAnimationFrame(() => {
        for (const n of batch)
          n.feedback = performance.timeOrigin + performance.now()
      })
    }
    clearTimeout(s.chord)
    if (e.source === 'mic') {
      // A busy main thread cannot split an octave before its second event
      // arrives. Only the worker's processed audio time can close this batch.
      s.closeAt = s.pending[0].t + windowMs / 1000
      s.flush = flush
    } else
      s.chord = setTimeout(
        flush,
        seq[cursor.current]?.keys.length === 1
          ? 28
          : Math.max(8, windowMs - 1000 * (e.t - s.pending[0].t)),
      )
  })
  async function start(demo, barOnly = false, plain = false) {
    cancelVoice()
    if (session.current) {
      halt()
      return
    }
    if (!target) return
    if (!screen && !status && !demo) {
      const id = ++connection.current
      playing('准备')
      say(
        cfg.calibrated
          ? '正在连接钢琴…'
          : '基础识别 · 未完整校准，准确度可能受影响',
      )
      const ok = await link()
      if (connection.current !== id) return
      playing('')
      if (!ok) return
    }
    const ac = context(),
      first = cursor.current
    const meter =
        work.meter ||
        (['arabesque', 'turca'].includes(work.id)
          ? 2
          : ['minuet', 'minor', 'leaf'].includes(work.id) ||
              work.id.startsWith('elise')
            ? 3
            : 4),
      unit = work.id.startsWith('elise') ? 0.5 : 1
    const s = {
      demo,
      guidance: guide.current,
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
      observations: [],
      events: [],
      matched: new Set(),
      hits: 0,
      prevWrong: 0,
      prevPending: 0,
      prevErrors: 0,
      cleanLoops: 0,
      laps: 0,
      wrong: 0,
      errors: [],
      uncertain: 0,
      streak: 0,
      history: [],
      bins: [],
      pending: [],
      period: 60 / tempo,
      source: screen ? '屏幕钢琴' : cfg.type === 3 ? 'MIDI' : '麦克风',
    }
    session.current = s
    guide.current = false
    playing(demo ? '聆听' : '跟弹')
    assist(false)
    paint('')
    say('')
    try {
      await ac.resume()
      if (demo) {
        blockPlayback(true)
        say('载入钢琴采样…')
        await loadPiano(
          seq
            .flatMap((g) => g.notes)
            .map((n) => (plain ? { ...n, vel: 0.68 } : n)),
        )
      }
      if (session.current !== s) return
      if (!demo && !screen && recording) {
        s.rec = recorder()
        if (!s.rec) throw Error('当前设备无法录音')
        s.rec.ondataavailable = (e) => {
          if (s.events.some((n) => n.m && !n.off))
            set(s.date, e.data).catch(() => say('录音存储失败'))
        }
        s.recordStart = Date.now()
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
      const count = !demo && fixed ? meter : 0
      function beatOffset() {
        if (exercise) return 0
        const { bar, q } = seq[offset]
        const downbeat = data.measures[bar - 1]?.q ?? q
        return (
          (work.id === 'farmer' && bar === 1
            ? 3.5
            : unit === 0.5 && [1, 10].includes(bar)
              ? 2
              : 0) +
          (q - downbeat) / unit
        )
      }
      let visual = -1
      s.at = (i) =>
        origin +
        ((count + (fixed && !demo ? beatOffset() % 1 : 0)) * unit +
          seq[i].q -
          seq[offset].q) *
          s.period
      const endAt =
        barOnly === 'note'
          ? first
          : barOnly
            ? seq.findLastIndex((g) => g.bar === seq[first].bar)
            : seq.length - 1
      const last = seq[endAt],
        duration = Math.max(...last.notes.map((n) => n.d)) * s.period
      say(
        demo
          ? '正在播放'
          : count
            ? '预备 ' + meter + ' 拍'
            : screen
              ? test
                ? '请独立弹奏。'
                : hints
                  ? '按亮起的琴键弹奏'
                  : exercise
                    ? '试着找到这个音'
                    : '对照乐谱弹奏'
              : status?.changed
                ? '设备或采样率变化，请重新校准'
                : !cfg.calibrated
                  ? '基础识别 · 建议先校准'
                  : '正在聆听',
      )
      s.timer = setInterval(() => {
        const now = ac.currentTime
        if (
          (metro || fixed || beat < count) &&
          origin + beat * unit * s.period < now + 0.08
        ) {
          if ((metro || beat < count) && (screen || cfg.type === 3 || demo))
            gesture(
              (beat + Math.floor(beatOffset())) % meter === 0
                ? 'strong'
                : 'weak',
              cfg.tick,
              origin + beat * unit * s.period,
            )
          beat++
        }
        if (metro || fixed) {
          const current = Math.floor((now - origin) / (unit * s.period))
          if (current >= 0 && current !== visual) {
            visual = current
            pulse(((current + Math.floor(beatOffset())) % meter) + 1)
          }
        }
        if (demo) {
          while (index <= endAt && s.at(index) < now + 0.12) {
            for (const n of seq[index].notes)
              sound(
                plain ? { ...n, vel: 0.68 } : n,
                s.at(index),
                Math.max(n.d, (n.hold ?? n.q) - n.q) * s.period,
              )
            index++
          }
          while (
            cursor.current + 1 <= endAt &&
            s.at(cursor.current + 1) <= now
          ) {
            cursor.current++
            move(cursor.current)
          }
          const sounding = []
          for (let j = index - 1; j >= offset && s.at(j) > now - 14; j--)
            if (s.at(j) <= now)
              for (const n of seq[j].notes)
                if (s.at(j) + n.d * s.period > now) sounding.push(n.m)
          if (s.playing !== sounding.join()) {
            s.playing = sounding.join()
            animate(sounding)
          }
          if (now > s.at(endAt) + duration) {
            if (loop && !barOnly && !s.guidance) {
              origin = now + 0.06
              beat = 0
              index = first
              cursor.current = first
              move(first)
            } else {
              halt(false)
              if (!barOnly && first === 0) hear(true)
              if (s.guidance) {
                hear(true)
                show('本课目标')
              }
              cursor.current = first
              move(first)
            }
          }
        } else if (fixed) {
          const i = cursor.current
          if (
            (screen || cfg.type === 3 ? now : (s.through ?? -Infinity)) >=
            s.at(i) +
              Math.min(0.42, seq[i + 1] ? (s.at(i + 1) - s.at(i)) / 2 : 0.4) +
              (screen || cfg.type === 3 ? 0.02 : 0.045) +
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
  function choose(nextTask, i = 0, options = {}) {
    halt(true, false, true)
    const hand = options.hand || (nextTask ? range.hand : lesson[3])
    if (
      !data.notes.some(
        (n) => n.bar >= lesson[1] && n.bar <= lesson[2] && inPart(n, hand),
      )
    )
      return
    setRange({
      chapter: range.chapter,
      from: lesson[1],
      to: lesson[2],
      hand,
      mode: i === 4 ? '考核' : i === 3 ? '固定速度' : '等待跟弹',
    })
    repeat(!!options.loop)
    if (options.speed) bpm(Math.round((work.tempo * options.speed) / 100))
    assign(nextTask)
    stageSet(i)
    goStep(
      i === 4
        ? 6
        : i === 3
          ? 4
          : i === 1 || i === 2 || i === 5
            ? 5
            : nextTask?.type === 'keys'
              ? 1
              : nextTask?.type === 'drill'
                ? 2
                : 3,
    )
    cursor.current = 0
    move(0)
    assist(false)
    show('')
    light({})
    paint('')
    say('')
    hear(false)
    if (nextTask && nextTask.type !== 'slice') view('乐谱与琴键')
    flip(data.measures[lesson[1] - 1].page || 1)
  }
  function explain(plain) {
    show('')
    navigate(range.from)
    guide.current = true
    start(true, false, plain)
  }
  const hints = !test && stage < 2 && cfg.hint && run !== '聆听'
  const visuals = ['乐谱与琴键', '专注乐谱', '专注琴键']
  const stages = [
    '完整提示',
    '只提示当前音',
    '隐藏高亮',
    '固定节拍',
    '自己弹',
    '只看乐谱',
  ]
  const next = seq[pos + 1]
  function level(i) {
    halt(true, false, true)
    setRange({
      ...range,
      mode: i === 3 ? '固定速度' : i === 4 ? '考核' : '等待跟弹',
    })
    stageSet(i)
    paint('')
    light({})
    show('')
    say('')
  }
  return (
    <div
      className={
        'studio ' +
        (compact ? 'compact ' : '') +
        (layout === '专注琴键'
          ? 'wideKeys '
          : layout === '专注乐谱'
            ? 'noKeys '
            : '') +
        (full ? 'full ' : '') +
        (hide ? 'hide' : '')
      }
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
              {topic?.title || lesson?.[0] || '全曲练习'} ·{' '}
              {work.id === 'turca' ? '展开谱 ' : ''}第 {target?.bar} /{' '}
              {data.count} 小节
            </small>
          </div>
        </div>
        <div className="row">
          <button
            className="inputChoice"
            title={screen ? '屏幕钢琴' : signal}
            onClick={() => {
              halt(true, false, true)
              show('选择钢琴')
            }}
          >
            <Icon i={screen ? 'keys' : cfg.type === 3 ? 'midi' : 'mic'} />
            {screen
              ? '屏幕钢琴'
              : status
                ? signal === '正常监听' || signal === 'MIDI 监听中'
                  ? '已连接'
                  : signal === '输入音量过低'
                    ? '音量低'
                    : signal === '环境噪音过大'
                      ? '噪音高'
                      : '已连接'
                : '实体钢琴'}
          </button>
          <I
            i="book"
            title="教学与范围"
            onClick={() => {
              halt(true, false, true)
              show('教学与范围')
            }}
          />
          <I i="full" title="全屏" onClick={fullscreen} />
        </div>
      </header>
      {selecting && (
        <div className="rangebar">
          第 {Math.min(...selecting)} – {Math.max(...selecting)} 小节
          <button
            onClick={() => {
              configure({
                from: Math.min(...selecting),
                to: Math.max(...selecting),
                chapter: -1,
              })
              repeat(true)
            }}
          >
            循环所选
          </button>
          <button onClick={() => setSelection(null)}>取消</button>
        </div>
      )}
      {exercise ? (
        <div className="sheet studyStrip" ref={scroller}>
          <small>
            独立练习 ·{' '}
            {task.kind || (task.type === 'split' ? '逐音拆分' : '寻找琴键')}　
            {pos + 1} / {seq.length}
          </small>
          <h2>{test ? '独立尝试' : target.keys.map(name).join(' + ')}</h2>
          {!test && (
            <p>
              {task.type === 'keys'
                ? '在钢琴上找到这个音，按一次就好。'
                : task.type === 'split'
                  ? '单独弹出每个音，再回到谱上一起弹。'
                  : '听清新的起音。每次重新按键前让键面回升。'}
            </p>
          )}
          {!run && (
            <button
              className="outlined"
              onClick={() =>
                lesson ? choose(null) : configure({ from: range.from })
              }
            >
              {lesson ? '回到本课' : '回到乐谱'}
            </button>
          )}
        </div>
      ) : (
        <div
          className={'sheet ' + (!session.current ? 'reading108' : '')}
          ref={scroller}
          onPointerDown={down}
          onPointerMove={sweep}
          onPointerUp={release}
          onPointerCancel={release}
          onContextMenu={(e) => e.preventDefault()}
        >
          {data.pages ? (
            <>
              <div className="highlight" />{' '}
              {pages.map(({ p, markup }) => (
                <div
                  key={p}
                  className="page"
                  dangerouslySetInnerHTML={markup}
                />
              ))}
            </>
          ) : (
            <div className="panel">
              <h2>MIDI 事件匹配 · 自动转换音名</h2>
              <small>{work.notice}</small>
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
      )}
      {help && !test && range.mode === '等待跟弹' && (
        <div className="rangebar">
          <button
            onClick={() => {
              assist(false)
              paint('')
              light({})
              say('请再弹一次。')
            }}
          >
            重试
          </button>
          <button onClick={() => show('识别帮助')}>识别帮助</button>
        </div>
      )}
      <div className="status">
        {(lesson || topic) && !run && (
          <button onClick={() => show('本课目标')}>
            <Icon i="book" size={16} />
            本课目标
          </button>
        )}
        {beatFlash && (
          <strong key={beatFlash} className="beat">
            {beatFlash} /{' '}
            {work.meter ||
              (['arabesque', 'turca'].includes(work.id)
                ? 2
                : ['minuet', 'minor', 'leaf'].includes(work.id) ||
                    work.id.startsWith('elise')
                  ? 3
                  : 4)}
          </strong>
        )}
        {!exercise && data.pages > 1 && (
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
        <span>
          {(!screen && error) ||
            notice ||
            (!heard && lesson && !run && !test
              ? '先听一听这一段。'
              : coach?.assessment && !run
                ? '先听一听，再开始跟弹。'
                : test
                  ? '自己弹，结束后查看报告。'
                  : '')}
        </span>
        {hints && (
          <b>
            {target.keys.length > 1
              ? '同时弹奏 '
              : next?.keys.length === 1 && next.keys[0] === target.keys[0]
                ? '重复音 · '
                : '接着弹 '}
            {target.keys.map(name).join('、')}
            {cfg.fingers && tip ? '　' + finger.hand + ' ' + tip + ' 指' : ''}
          </b>
        )}
        <button
          className="displayChoice"
          aria-label="切换视图"
          onClick={() => view(visuals[(visuals.indexOf(layout) + 1) % 3])}
        >
          {layout}
        </button>
      </div>
      {layout !== '专注乐谱' && (
        <Keys
          play={screen}
          paused={run === '聆听' || !!panel || blocked}
          typing={cfg.typing}
          requestPlay={() => {
            halt(true, false, true)
            show('选择钢琴')
          }}
          labels={
            cfg.names !== false &&
            !test &&
            stage !== 5 &&
            !(task?.type === 'keys' && stage === 2)
          }
          size={size}
          change={zoom}
          targets={hints ? target.keys : []}
          next={hints && !stage && cfg.preview !== false ? next?.keys : []}
          hands={Object.fromEntries(target.notes.map((n) => [n.m, n.hand]))}
          range={seq.slice(pos, pos + 10).flatMap((g) => g.keys)}
          lit={run === '聆听' ? demoKeys : live}
          feedback={test || run === '聆听' ? {} : flash}
          volume={cfg.master === 0 ? 0 : cfg.volume}
        />
      )}
      <footer>
        <div className="core">
          <button disabled={!!run} onClick={() => start(true)}>
            <Icon i="listen" />
            听一听
          </button>
          <button
            className="primary"
            disabled={run === '准备'}
            onClick={() => start(false)}
          >
            <Icon i={run ? 'pause' : 'play'} />
            {run === '准备'
              ? '连接中…'
              : run
                ? '暂停' + run
                : test
                  ? '开始演奏'
                  : '开始跟弹'}
          </button>
          <button
            className={test ? 'on' : ''}
            onClick={() => level(test ? 0 : 4)}
          >
            {test ? '跟着弹' : '自己弹'}
          </button>
        </div>
        <div className="aux">
          <button
            onClick={() => {
              halt(true, false, true)
              show('速度')
            }}
          >
            {tempo} BPM
          </button>
          <span className="hands">
            <Icon
              i={{ 右手: 'right', 双手: 'keys' }[range.hand] || 'left'}
              size={17}
            />
            <select
              aria-label="练习声部"
              value={range.hand}
              onChange={(e) => configure({ hand: e.target.value, chapter: -1 })}
            >
              {[
                '双手',
                '左手',
                '右手',
                ...(['旋律声部', '内声部', '低声部'].includes(range.hand)
                  ? [range.hand]
                  : []),
              ].map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </span>
          <button
            onClick={() => {
              halt(true, false, true)
              show('更多设置')
            }}
          >
            <Icon i="settings" />
            更多
          </button>
        </div>
      </footer>
      {panel && (
        <Modal title={panel} close={() => show('')}>
          {panel === '选择钢琴' ? (
            <>
              <button
                className={screen ? 'on' : ''}
                onClick={() => source(true)}
              >
                屏幕钢琴
              </button>
              <button
                className={!screen ? 'on' : ''}
                onClick={() => source(false)}
              >
                实体钢琴
              </button>
              <p>
                想直接按键发声，请选屏幕钢琴。实体模式只监听你的钢琴，屏幕显示指引。
              </p>
              {!screen && (
                <button
                  onClick={() => {
                    if (status) show('输入诊断')
                    else {
                      show('')
                      link()
                    }
                  }}
                >
                  {status ? '输入诊断' : '连接设备'}
                </button>
              )}
            </>
          ) : panel === '识别帮助' ? (
            <div
              onClickCapture={(e) => {
                if (e.target.closest('button')) show('')
              }}
            >
              <p>
                {session.current?.lastDetected
                  ? '听到 ' + session.current.lastDetected
                  : '暂无本段检测结果'}
              </p>
              {session.current?.lastDetected && (
                <button
                  onClick={() =>
                    say('最近检测 · ' + session.current.lastDetected)
                  }
                >
                  查看检测结果
                </button>
              )}
              {!screen && (
                <button
                  onClick={() => {
                    source(true)
                    assist(false)
                  }}
                >
                  切换屏幕钢琴
                </button>
              )}
              {!screen && cfg.type !== 3 && (
                <button
                  onClick={() => {
                    halt(true, false, true)
                    recalibrate(target.keys[0], true)
                  }}
                >
                  连接 MIDI
                </button>
              )}
              <button
                onClick={() => {
                  halt(true, false, true)
                  start(true, 'note')
                }}
              >
                听这个音
              </button>
              {lesson && !exercise && target.keys.length > 1 && (
                <button
                  onClick={() =>
                    choose({ type: 'split', start: whole.indexOf(target) })
                  }
                >
                  拆开练每个音
                </button>
              )}
              {!screen && (
                <button
                  onClick={() => {
                    halt(true, false, true)
                    recalibrate(target.keys[0])
                  }}
                >
                  重新校准
                </button>
              )}
              <button
                onClick={() => {
                  halt(true, false, true)
                  navigate(range.from)
                  assist(false)
                }}
              >
                重新练习本段
              </button>
              {!fixed && session.current && !session.current.demo && (
                <button
                  onClick={() => {
                    const s = session.current,
                      i = cursor.current
                    clearTimeout(s.chord)
                    s.pending = []
                    s.trail = []
                    s.skips = (s.skips || 0) + 1
                    s.errors.push({
                      bar: target.bar,
                      reason: '跳过',
                      text: labels(target),
                    })
                    s.observations.push(
                      observation(
                        target,
                        breakdown(target, []),
                        '跳过',
                        i,
                        s.laps,
                      ),
                    )
                    assist(false)
                    advance(s, i)
                  }}
                >
                  跳过此组
                </button>
              )}
              <details>
                <summary>查看实际检测结果</summary>
                {session.current?.events
                  .filter((e) => e.m && !e.off)
                  .slice(-6)
                  .map((e) => (
                    <p key={e.id}>
                      {name(e.m)} · {e.feedbackState || '等待判定'} ·{' '}
                      {e.verdict} · {Math.round(100 * e.confidence)}%
                    </p>
                  ))}
              </details>

              <button
                onClick={() => {
                  halt(true, false, true)
                  start(true, true)
                }}
              >
                听一遍本段
              </button>
              <button
                onClick={() => {
                  configure({ from: target.bar, to: target.bar, chapter: -1 })
                  repeat(true)
                }}
              >
                单独练习本小节
              </button>
            </div>
          ) : panel === '更多设置' ? (
            <>
              {!test && target && (
                <button onClick={() => show('识别帮助')}>识别帮助</button>
              )}
              <button onClick={() => show('输入诊断')}>识别诊断</button>
              <h3>练习阶段</h3>
              {stages.map((l, i) => (
                <button
                  key={l}
                  className={stage === i ? 'on' : ''}
                  onClick={() => level(i)}
                >
                  {l}
                </button>
              ))}
              {['bach', 'moonlight', 'dream'].includes(work.id) && (
                <>
                  <h3>分声部练习</h3>
                  <p>单独聆听或跟弹谱中标记的声部。</p>
                  {(['moonlight', 'dream'].includes(work.id)
                    ? ['旋律声部', '内声部', '低声部']
                    : ['内声部', '低声部']
                  ).map((hand) => (
                    <button
                      key={hand}
                      onClick={() => configure({ hand, chapter: -1 })}
                    >
                      {hand}
                    </button>
                  ))}
                </>
              )}
              <h3>小节与节拍</h3>
              <I
                i="prev"
                title="上一小节"
                onClick={() => navigate(Math.max(range.from, target.bar - 1))}
              />
              <I
                i="next"
                title="下一小节"
                onClick={() =>
                  navigate(target.bar >= range.to ? range.from : target.bar + 1)
                }
              />
              <I
                i="loop"
                title="循环"
                active={loop}
                onClick={() => {
                  halt()
                  repeat(!loop)
                }}
              />
              <I
                i="metro"
                title="节拍器"
                active={metro}
                onClick={() => {
                  halt()
                  tick(!metro)
                  say(
                    !metro && !screen && cfg.type !== 3
                      ? '麦克风跟弹使用无声视觉节拍，MIDI 可听强弱拍。'
                      : '',
                  )
                }}
              />
              <select
                aria-label="模式"
                value={range.mode}
                onChange={(e) => configure({ mode: e.target.value })}
              >
                {modes.map((m) => (
                  <option key={m} value={m}>
                    {{
                      自适应: '自由速度跟弹',
                      固定速度: '节拍跟弹',
                      考核: '独立演奏',
                    }[m] || m}
                  </option>
                ))}
              </select>

              <button onClick={() => show('教学与范围')}>
                选择小节、章节与录音
              </button>
              <h3>阅读与键盘</h3>
              <label>
                音域
                <select
                  aria-label="音域"
                  value={size}
                  onChange={(e) => zoom(e.target.value)}
                >
                  {['智能', '自选', '88 键'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              {size === '自选' && (
                <p>
                  拖动缩略键盘的框，或用两侧箭头调整起点。自选时不自动移动。
                </p>
              )}
              {visuals.map((x) => (
                <button
                  key={x}
                  className={layout === x ? 'on' : ''}
                  onClick={() => {
                    view(x)
                    show('')
                  }}
                >
                  {x}
                </button>
              ))}
              <button
                onClick={() => {
                  shrink(!compact)
                  show('')
                }}
              >
                {compact ? '标准琴键' : '缩小琴键'}
              </button>
              <button
                onClick={() => {
                  show('')
                  settings()
                }}
              >
                专业辅助与音名设置
              </button>
            </>
          ) : panel === '本课目标' && seq.length && (topic || lesson) ? (
            lesson?.[5] && !topic ? (
              <Journey
                {...{ work, lesson, seq: whole, cfg, heard, task, choose }}
                initial={chapterStep}
                onStep={goStep}
                listen={explain}
                hide={() => show('')}
              />
            ) : (
              <Coach
                {...{ work, lesson, topic, seq, cfg, heard }}
                hide={() => show('')}
                listen={() => {
                  show('')
                  navigate(range.from)
                  guide.current = true
                  start(true)
                }}
              />
            )
          ) : panel === '输入诊断' ? (
            <Diagnostics {...{ cfg, status, link, error }} />
          ) : panel === '速度' ? (
            <>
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
              {[50, 65, 80, 90, 100].map((v) => (
                <button
                  key={v}
                  className={
                    tempo === Math.round((work.tempo * v) / 100) ? 'on' : ''
                  }
                  onClick={() => bpm(Math.round((work.tempo * v) / 100))}
                >
                  {v}%
                </button>
              ))}
              {slow && (
                <>
                  <p>
                    先听本小节，连续两次无错后再提速。衔接时加入前后各一小节。
                  </p>
                  <Voice
                    cfg={cfg}
                    text="先听本小节。以一半的速度练习，连续两次弹对后再提速。"
                  />
                  <button
                    onClick={() =>
                      configure({
                        from: Math.max(1, bar - 1),
                        to: Math.min(data.count, bar + 1),
                      })
                    }
                  >
                    衔接前后小节
                  </button>
                  <button onClick={() => bpm(original || work.tempo)}>
                    恢复原速
                  </button>
                  {returnTo != null &&
                    work.lessons[returnTo] &&
                    range.chapter !== returnTo && (
                      <button
                        onClick={() => {
                          const [, from, to, hand] = work.lessons[returnTo]
                          configure({ from, to, hand, chapter: returnTo })
                          repeat(false)
                          bpm(original || work.tempo)
                          show('本课目标')
                        }}
                      >
                        回到原来的课程
                      </button>
                    )}
                </>
              )}
            </>
          ) : (
            <>
              {(topic || lesson) && (
                <button onClick={() => show('本课目标')}>学习指导</button>
              )}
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
              {!screen && cfg.type !== 3 && (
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
