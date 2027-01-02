import { Room, Recital, StorageSize, KeySettings } from './Room'
import { Player, practiceTake } from './Takes'
const Reader = React.lazy(() => import('./Reader'))
import { Coach, NextStep } from './Coach'
import { recommend } from './adaptive'
import { About, buildInfo, newer } from './About'
import { foundations } from './foundations'
import { Notebook, NoteAnalysis } from './PracticeBook'
import RecognitionLab from './RecognitionLab'
import { edition, restore } from './learning'
import { Review } from './Journey'
import React, {
  useState as state,
  useEffect as effect,
  useRef as ref,
} from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { get, set, del, keys, localKey, trial, trialPath } from './storage'
import { Icon, Piano, Cover } from './art'
import {
  bus,
  connect,
  disconnect,
  name,
  blockPlayback,
  tune,
  currentPhase,
  toggleLight,
} from './audio'
import { works, importWork, score } from './score'
import { Welcome, Hall } from './Hall'
import { Voice, gesture, cancelVoice } from './soundscape'
import Diagnostics, { Keyboard } from './Diagnostics'
import { confirmed } from './match'
import { makePlan, zones, calibration, summarize } from './calibration'
import Keys from './Keys'
import './keys.css'
import { study } from './repertoire'
import { PhraseReturn } from './PhraseReturn'
import Studio from './studio'
import '@fontsource/cormorant-garamond/latin-600.css'
import './style.css'
import './design.css'
import './journey.css'
import './tutor.css'
import AudioPanel from './AudioPanel'
import './ivory.css'
import './room.css'
import './collection.css'
import { quickRun } from './calibration'
import { Wave, Environment } from './Environment'
import { useMusic, Concert, time, MusicSettings } from './Music'
import './concert.css'
import { Home, Detail, Library, lessonOptions, passed } from './Library'
import { Courses, technique } from './Teaching'
import { configureAudio } from './audio'
export function useBus(event, fn) {
  const callback = ref(fn)
  callback.current = fn
  effect(() => {
    const sub = (e) => callback.current(e.detail)
    bus.addEventListener(event, sub)
    return () => bus.removeEventListener(event, sub)
  }, [event])
}
export function I({ i, onClick, title, active }) {
  return (
    <button
      className={'icon ' + (active ? 'on' : '')}
      aria-label={title}
      title={title}
      onClick={onClick}
    >
      <Icon i={i} />
    </button>
  )
}
const types = ['三角钢琴', '立式钢琴', '数码钢琴', '数码钢琴']
const defaults = {
  type: 0,
  ui: true,
  names: true,
  preview: true,
  typing: false,
  uiVol: 0.2,
  voice: false,
  voiceVol: 0.8,
  layout: '连续滚动',
  a: 440,
  zoom: 1,
  spacing: 10,
  speed: 75,
  volume: 0.85,
  master: 1,
  tick: 0.45,
  tolerance: 145,
  hint: true,
  auto: true,
  latency: 0,
  feedback: true,
  motion: true,
  fingers: true,
  review: true,
}
function useLocal(key, initial) {
  const [val, change] = state(
    () => JSON.parse(localStorage.getItem(localKey(key))) ?? initial,
  )
  return [
    val,
    (v) => {
      localStorage.setItem(localKey(key), JSON.stringify(v))
      change(v)
    },
  ]
}
function Decoration() {
  return (
    <svg className="wave" viewBox="0 0 1440 370" preserveAspectRatio="none">
      {Array.from({ length: 5 }, (_, i) => (
        <path
          key={i}
          d={
            'M-100 ' +
            (24 + i * 19) +
            ' C 210 ' +
            (40 + i * 27) +
            ' 240 ' +
            (420 + i * 13) +
            ' 740 ' +
            (340 + i * 18) +
            ' S 1240 ' +
            (62 + i * 27) +
            ' 1550 ' +
            (140 + i * 16)
          }
          fill="none"
          stroke="#b29459"
          strokeWidth="1.1"
        />
      ))}
    </svg>
  )
}
function Setup({
  cfg,
  save,
  status,
  error,
  link,
  fail,
  cancel,
  virtual,
  spot,
}) {
  const [step, go] = state(0),
    [type, choose] = state(spot?.midi ? 3 : cfg.type),
    [device, pick] = state(cfg.device || ''),
    [level, meter] = state(null),
    [noise, baseline] = state(null),
    [idx, advance] = state(0),
    [msg, say] = state(''),
    [busy, wait] = state(false)
  const skipped = ref(new Set()),
    fails = ref(0),
    [help, assist] = state(false),
    [signal, timing] = state(0),
    [light, compat] = state(!!cfg.light),
    [stamp, refresh] = state(0),
    [retry, recheck] = state(null)
  const failed = (text) => {
    say(text)
    if (++fails.current >= 3) assist(true)
  }
  const [survey, measure] = state({ state: 'idle' }),
    attempt = ref(0),
    wasLive = ref(false)
  const room = step === 1 && type !== 3
  const interrupted = (reason) => {
    baseline(null)
    timing(0)
    measure({ state: 'error', reason })
    wait(false)
  }
  useBus('survey', (data) => {
    if (!room) return
    measure(data)
    if (data.state === 'complete') {
      baseline(data.noise)
      timing(1)
    } else if (data.state === 'error') {
      disconnect()
      interrupted(data.reason)
    } else
      timing(
        Math.min(0.985, (data.n || 0) / (2 * (data.rate || status?.rate || 1))),
      )
  })
  const recording =
    room && ['init', 'connected', 'collect', 'analysis'].includes(survey.state)
  effect(() => {
    if (!recording) return
    const timer = setTimeout(() => {
      ++attempt.current
      disconnect()
      interrupted('8 秒内未收到连续音频。请检查麦克风或切换输入设备。')
    }, 8000)
    return () => clearTimeout(timer)
  }, [recording])
  effect(() => {
    if (room) window.scrollTo(0, 0)
  }, [room])
  const results = ref([]),
    group = ref([]),
    pedal = ref(false),
    last = ref(0)
  const midi = type === 3
  const [deep, setDeep] = state(false),
    [zone, setZone] = state(0),
    [phase, phaseChange] = state(currentPhase),
    [plan, prepare] = state(makePlan(false, 0)),
    [savedScan, restore] = state({})
  const repeat = ref(null),
    accepted = ref(-1),
    settle = ref(),
    rejectUntil = ref(-1)
  const clearCheck = () => {
    clearTimeout(settle.current)
    group.current = []
    repeat.current = null
    accepted.current = -1
    rejectUntil.current = -1
  }
  effect(() => () => clearCheck(), [])

  const scanKey = localKey('scan:' + type + ':' + status?.device)
  useBus('phase', phaseChange)
  useBus('clear', () => {
    clearCheck()
    meter(null)
  })
  function begin(resume = false, only = null) {
    const existing =
      deep && resume ? JSON.parse(localStorage.getItem(scanKey) || '{}') : {}
    if (deep && !resume) localStorage.removeItem(scanKey)
    restore(existing)
    skipped.current.clear()
    fails.current = 0
    assist(false)
    recheck(null)
    prepare(makePlan(deep, zone, existing))
    results.current = []
    clearCheck()
    last.current = -1
    if (only !== null) {
      for (let i = 0; i < 5; i++) if (i !== only) skipped.current.add(i)
      recheck(5)
    }
    advance(only ?? 0)
    go(2)
    say('')
  }
  async function start(id = device) {
    const token = ++attempt.current
    wasLive.current = false
    measure({ state: 'permission' })
    wait(true)
    baseline(null)

    timing(0)
    say('')
    meter(null)
    pick(id)
    const ok = await link({ type, device: id, a: cfg.a, light, measure: !midi })
    if (token !== attempt.current) return
    if (!ok && !midi) interrupted('设备连接中断，请检查麦克风后重试。')
    wait(false)
  }
  const [devices, setDevices] = state([])
  useBus('status', (v) => {
    if (v?.rate) {
      wasLive.current = true
      setDevices(v.list)
      measure((prev) => (prev.state === 'init' ? { state: 'connected' } : prev))
    }
    if (!v) {
      if (wasLive.current && step > 0 && !midi)
        interrupted('音频输入中断，请检查麦克风后重新检测。')
      wasLive.current = false
      last.current = 0
      group.current = []
      go(Math.min(step, 1))
      advance(0)
      results.current = []
      pedal.current = false
    }
  })
  useBus('meter', (d) => {
    meter(d)
    if (
      step === 2 &&
      // An unpitched decay transient is not a failed attempt on the next key.
      d.settled &&
      d.t - last.current > 1 &&
      d.rms > Math.max(0.00012, noise * 1.6) &&
      !d.events.length &&
      idx < plan.length &&
      !group.current.length
    )
      failed(
        d.rms < Math.max(0.0003, noise * 3)
          ? '琴声较轻，请靠近钢琴或稍微提高弹奏力度。'
          : '暂未确认，请再弹一次。',
      )
  })
  useBus('input', (e) => {
    if (e.pedal != null) {
      pedal.current = e.pedal >= 64
      return
    }
    if (e.off || step !== 2 || idx >= plan.length || e.t < rejectUntil.current)
      return
    const target = plan[idx].slice(1)
    if (e.t - last.current < (idx >= 15 ? 0.17 : 0.32)) return
    const invalidate = () => {
      clearCheck()
      rejectUntil.current = e.t + 0.14
    }
    if (
      !midi &&
      level?.rms > 0 &&
      level.rms < Math.max(0.00021, noise * 1.7) &&
      e.strength < noise * 4
    ) {
      invalidate()
      failed('琴声较轻，请靠近钢琴或稍微提高弹奏力度。')
      return
    }
    if (!confirmed(e) || e.confidence < 0.65) {
      invalidate()
      failed('暂未确认，请再弹一次。')
      return
    }
    if (
      idx !== 14 &&
      accepted.current !== idx &&
      e.t - group.current[0]?.t > 0.22
    )
      group.current = []
    if (idx !== 14 && group.current.some((v) => v.m === e.m)) return
    if (!target.includes(e.m)) {
      failed(
        !midi &&
          (level?.rms < Math.max(0.0003, noise * 3) ||
            e.confidence < 0.85 ||
            e.onsetConfidence < 0.6)
          ? level?.rms < Math.max(0.0003, noise * 3)
            ? '琴声较轻，请靠近钢琴或稍微提高弹奏力度。'
            : '暂未确认，请再弹一次。'
          : '听到 ' + name(e.m) + '，请核对琴键后重弹。',
      )
      invalidate()
      return
    }
    if (accepted.current === idx) return
    if (!midi && Math.abs(e.cents) > 38) {
      failed('偏移较大，请检查调音或调整设置中的基准音。')
      return
    }
    if (deep && idx === 8) {
      const first = repeat.current
      if (!first || e.t - first.t > 0.36) {
        repeat.current = e
        say('请在 360 毫秒内再次击键')
        return
      }
      if (e.t - first.t < 0.075) return
      group.current = [first]
      repeat.current = null
    }
    if (deep && idx === 14) {
      group.current = quickRun(group.current, { ...e, rms: level?.rms }, target)
      if (group.current.length !== target.length) {
        say(
          group.current.length
            ? '接着弹 ' + name(target[group.current.length])
            : '按顺序连弹三个音，每个音间隔不超过 320 毫秒。',
        )
        return
      }
    } else group.current.push({ ...e, rms: level?.rms })
    if (target.some((m) => !group.current.find((v) => v.m === m))) {
      clearTimeout(settle.current)
      settle.current = setTimeout(() => {
        group.current = []
        failed('还有音未确认，请同时弹下标出的琴键。')
      }, 265)
      say('已听到 ' + group.current.map((n) => name(n.m)).join(' · '))
      return
    }
    if (
      deep &&
      [6, 7].includes(idx) &&
      (!results.current[idx - 1]?.length ||
        e.strength < results.current[idx - 1][0].strength * 1.12)
    ) {
      invalidate()
      say('强弱差异不足，请稍用力重弹。')
      return
    }
    if (deep && [11, 12].includes(idx) && midi && !pedal.current) {
      invalidate()
      say('没有收到 CC64 踏板按下信号。')
      return
    }
    clearTimeout(settle.current)
    accepted.current = idx
    // Seal a complete attack before later notes can mutate the live bucket.
    const batch = group.current.slice()
    refresh((v) => v + 1)
    settle.current = setTimeout(
      () => {
        if (
          accepted.current !== idx ||
          !target.every((m) => batch.some((n) => n.m === m && confirmed(n)))
        )
          return
        if (deep && idx >= 15) {
          const scan = JSON.parse(localStorage.getItem(scanKey) || '{}')
          scan[e.m] = batch[0]
          localStorage.setItem(scanKey, JSON.stringify(scan))
        }
        last.current = e.t
        results.current[idx] = [...(results.current[idx] || []), ...batch]
        const again =
          idx < 5 &&
          target.some(
            (m) =>
              new Set(
                results.current[idx].filter((v) => v.m === m).map((v) => v.t),
              ).size < 2,
          )
        group.current = []
        accepted.current = -1
        fails.current = 0
        assist(false)
        say(again ? '已听到，请松键后再弹一次。' : '')
        if (!again) {
          skipped.current.delete(idx)
          advance(retry == null ? idx + 1 : retry)
          recheck(null)
        }
        refresh((v) => v + 1)
      },
      midi ? 60 : 110,
    )
  })
  const ready = status && (midi ? !status.rate : status.rate && noise != null)
  const checks = summarize(plan, results.current, skipped.current, idx)
  const complete = checks.length >= 5 && checks.every((x) => x.state === '通过')
  const notes = [
    ...Object.values(savedScan),
    ...results.current.flat().filter(Boolean),
  ]
  const stepNotes = plan[idx]?.slice(1) || []
  function redo(i, returnTo = idx) {
    clearCheck()
    skipped.current.delete(i)
    results.current[i] = []
    assist(false)
    fails.current = 0
    say('')
    recheck(returnTo)
    advance(i)
    refresh((v) => v + 1)
  }
  const brief =
    deep && idx === 14
      ? '请从 C4 开始，依次快速弹 C4、D4、E4。'
      : deep && idx === 13
        ? '请同时弹 C3、C4、E4、G4。'
        : [
            '请在实体钢琴上弹 C3。',
            '请弹 C4，它在两个黑键的左侧。',
            '请弹 C5。',
            '请同时弹 C4、G4。',
            '请同时弹 C4、E4、G4。',
          ][idx] || '请按琴键图在你的钢琴上弹奏。'
  const profile = calibration(notes, noise, midi, cfg.a)
  if (!midi && !results.current[1]?.length) {
    profile.offset = null
    profile.a = cfg.a
  }
  function finish() {
    if (!status || idx !== plan.length) return
    if (!complete && cfg.profiles?.[type + ':' + status.device]?.calibrated) {
      // Save a spot check separately. Keep the previously verified profile.
      save({
        ...cfg,
        lastSpotCheck: {
          device: status.device,
          type,
          checks,
          notes,
          noise,
          measured: Date.now(),
        },
      })
      return
    }
    localStorage.setItem(localKey('screen'), 'false')
    const deviceProfile = {
      type,
      device: status.device,
      noise,
      calibrated: complete,
      basic: !complete,
      checks,
      light,
      results: notes,
      settings: status.settings,
      ...profile,
      precision: deep,
      calibratedAt: Date.now(),
      thresholds: [0.55, 0.55, 0.65],
      engine: '5.0',
      room: midi ? null : { ...survey, device: status.device },
    }
    const next = {
      ...cfg,
      ...deviceProfile,
      profiles: {
        ...cfg.profiles,
        [type + ':' + status.device]: { ...deviceProfile, label: status.label },
      },
    }
    if (deep) localStorage.removeItem(scanKey)
    tune(next.a)
    save(next)
  }
  return (
    <main className={room ? 'setup listeningRoom' : 'setup'}>
      <div className="steps">
        {['选择钢琴', midi ? '输入检测' : '环境检测', '音高校准'].map(
          (x, i) => (
            <React.Fragment key={x}>
              {i > 0 && <em />}
              <span className={step >= i ? 'current' : ''}>
                <b>{step > i ? <Icon i="check" size={15} /> : i + 1}</b>
                {x}
              </span>
            </React.Fragment>
          ),
        )}
      </div>
      {step === 0 ? (
        <section className="intro">
          <h1>选择你的钢琴</h1>
          <p>
            {
              [
                '将麦克风朝向开启的琴盖，避开踏板机械声。',
                '把设备放在谱架中央，麦克风朝向琴弦。',
                '打开扬声器，保持中等音量，拔下耳机。',
                '用数据线连接钢琴，直接读取琴键与踏板信号。',
              ][type]
            }
          </p>
          <div className="choices">
            {types.map((title, i) => (
              <button
                key={i}
                aria-pressed={i === type}
                className={'choice ' + (i === type ? 'selected' : '')}
                onClick={() => {
                  choose(i)
                  pick(i === cfg.type ? cfg.device || '' : '')
                }}
              >
                <b className="radio">
                  {type === i && <Icon i="check" size={16} />}
                </b>
                <Piano type={i} />
                <strong>{title}</strong>
                <small>
                  <Icon i={i === 3 ? 'midi' : 'mic'} size={17} />
                  {['麦克风拾音', '麦克风拾音', '扬声器拾音', 'MIDI 连接'][i]}
                </small>
              </button>
            ))}
          </div>
          <div className="stepAction">
            <button
              className="primary forward"
              onClick={() => {
                disconnect()
                fail('')
                go(1)
              }}
            >
              继续 <Icon i="arrow" />
            </button>
            <div className="privacy">
              <Icon i="lock" size={16} />
              音频仅在本机处理，不会上传
            </div>
            <button className="outlined" onClick={virtual}>
              <Icon i="keys" />
              用屏幕钢琴学第一句
            </button>
            <button onClick={cancel}>稍后连接钢琴</button>
          </div>
        </section>
      ) : (
        <section className={room ? 'intro ambient' : 'intro'}>
          {room ? (
            <Environment
              {...{
                status,
                survey,
                error,
                level,
                signal,
                manual: deep || spot?.zone != null,
                devices,
                busy,
                start,
                device,
                begin,
              }}
            />
          ) : (
            <>
              <h1>
                {step === 1
                  ? midi
                    ? '连接 MIDI 设备'
                    : ''
                  : plan[idx]?.[0] ||
                    (complete ? '完整校准完成' : '部分音区尚未验证')}
              </h1>
              <p>
                {step === 1
                  ? midi
                    ? '连接数码钢琴并打开电源，授权读取音符和踏板数据。'
                    : '麦克风用于识别琴音。授权后请安静两秒，测量环境底噪。'
                  : idx === plan.length
                    ? complete
                      ? '本次校准已取得全部有效样本。'
                      : '保存后可使用基础识别，跳过的项目仍需验证。'
                    : brief}
              </p>
            </>
          )}
          <div className="panel detect">
            {step === 1 ? (
              midi && (
                <>
                  {!status ? (
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={() => start()}
                    >
                      <Icon i="midi" />
                      {busy ? '等待授权…' : '连接 MIDI'}
                    </button>
                  ) : (
                    <>
                      <select
                        aria-label="输入设备"
                        value={status.device}
                        onChange={(e) => start(e.target.value)}
                      >
                        {status.list.map(([id, l]) => (
                          <option key={id} value={id}>
                            {l || id}
                          </option>
                        ))}
                      </select>
                      <p>已连接 · {status.label}</p>
                    </>
                  )}
                  {error && <p className="error">{error}</p>}
                </>
              )
            ) : (
              <>
                {idx < plan.length && (
                  <>
                    <Keys
                      guide
                      targets={stepNotes}
                      feedback={Object.fromEntries(
                        group.current.map((e) => [e.m, 'correct']),
                      )}
                    />
                    <div className="path">
                      {checks.slice(0, 5).map((x, i) => (
                        <span
                          key={i}
                          className={
                            x.state === '通过' ? 'ok' : i === idx ? 'now' : ''
                          }
                        >
                          {x.state === '通过' ? (
                            <Icon i="check" size={14} />
                          ) : (
                            i + 1
                          )}
                        </span>
                      ))}
                    </div>
                    {idx < 5 && <small>独立起音 {checks[idx].count} / 2</small>}
                  </>
                )}
                <h2 key={stamp}>
                  {plan[idx]
                    ?.slice(1)
                    .map(name)
                    .join(idx === 14 ? ' → ' : '　+　') || types[type]}
                </h2>
                <progress
                  aria-label="通过组数"
                  value={checks.filter((x) => x.state === '通过').length}
                  max={plan.length}
                />
                <p>
                  {checks.filter((x) => x.state === '通过').length} /{' '}
                  {plan.length} 组通过　
                  {midi ? 'MIDI 输入' : status?.label}
                </p>
                {deep && [11, 12].includes(idx) && !midi && (
                  <p>麦克风只能检测声音，无法确认踏板状态。</p>
                )}
              </>
            )}
            {step === 1 && (midi || ready) && (
              <>
                {ready && !deep && spot?.zone != null && !midi && (
                  <button
                    className="outlined"
                    onClick={() => begin(false, spot.zone)}
                  >
                    只重测{makePlan(false)[spot.zone][0]}
                  </button>
                )}
                <div className="cal-tabs">
                  {['快速校准', '精密校准'].map((l, i) => (
                    <button
                      key={l}
                      className={+deep === i ? 'on' : ''}
                      onClick={() => setDeep(!!i)}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                {deep ? (
                  <>
                    <p>
                      力度、重复音、四音和弦、快速连弹、踏板与 88
                      键扫描。扫描进度保存在本机。
                    </p>
                    <label>
                      起始音区
                      <select
                        value={zone}
                        onChange={(e) => setZone(+e.target.value)}
                      >
                        {zones.map(([label], i) => (
                          <option key={i} value={i}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                    {ready && localStorage.getItem(scanKey) && (
                      <button onClick={() => begin(true)}>
                        保留已扫描琴键并继续
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <p>低、中、高音区与双音、三和弦，共五组。</p>
                    {ready && (
                      <details>
                        <summary>单独检测某一组</summary>
                        {makePlan(false).map(([l], i) => (
                          <button key={l} onClick={() => begin(false, i)}>
                            {l}
                          </button>
                        ))}
                        <p>
                          只验证所选项目。请在报告中补测其余项目，或返回琴房保留原配置。
                        </p>
                      </details>
                    )}
                  </>
                )}
              </>
            )}
            {step === 2 && idx < plan.length && (
              <>
                <small>正在校准 · {phase}</small>
                {!midi && <Wave level={level} />}
              </>
            )}
            {step === 2 && idx === plan.length && (
              <>
                <Keyboard
                  active={[...new Set(notes.map((e) => e.m))]}
                  pending={[]}
                />
                <div className="checks">
                  {checks.slice(0, 5).map((x, i) => (
                    <button key={i} onClick={() => redo(i)}>
                      {x.label}
                      <b>
                        {x.state} · {x.count} 次
                      </b>
                    </button>
                  ))}
                </div>
                <details>
                  <summary>查看详细报告</summary>
                  <small>
                    {midi
                      ? 'MIDI 无需测量环境'
                      : '底噪 ' +
                        db(noise) +
                        ' · ' +
                        (profile.contrast >= 12 ? '信号可用' : '建议重新检测')}
                  </small>
                  <p>
                    {midi
                      ? 'MIDI 直接输入'
                      : '基准音 ' +
                        profile.a +
                        ' Hz　相对原基准 ' +
                        (profile.offset == null
                          ? '未测量'
                          : profile.offset.toFixed(1) + ' cent')}
                  </p>
                  {profile.ranges.map((r) => (
                    <p key={r.label}>
                      {r.label}　{r.count} 音　平均置信度{' '}
                      {(100 * r.mean).toFixed(1)}%
                    </p>
                  ))}
                  {!midi && profile.contrast != null && (
                    <p>
                      信号与底噪相差 {profile.contrast.toFixed(1)} dB ·{' '}
                      {profile.contrast < 12
                        ? '请靠近琴弦重新校准'
                        : '当前摆放有可用信号'}
                    </p>
                  )}
                  {deep &&
                    checks.slice(5).map((x) => (
                      <p key={x.label + x.count}>
                        {x.label} · {x.state}
                      </p>
                    ))}
                </details>
              </>
            )}
            {msg && (
              <p aria-live="polite" key={stamp}>
                {msg}
              </p>
            )}
            {step === 2 && idx < plan.length && (
              <Voice cfg={cfg} text={brief} />
            )}
            {idx < plan.length && (
              <details
                open={help}
                onToggle={(e) => assist(e.currentTarget.open)}
              >
                <summary>设备帮助</summary>
                <p>
                  检查麦克风开孔，关闭环境音乐，把平板移近钢琴。输入太弱时稍加力度，出现低频杂音时远离风扇。
                </p>
                {step === 2 && (
                  <button onClick={() => redo(idx, retry)}>重测本组</button>
                )}
                {!midi && (
                  <button
                    onClick={() => {
                      compat(!light)
                      if (status) toggleLight(!light)
                    }}
                  >
                    {light ? '切换标准模式' : '切换轻量兼容模式'}
                  </button>
                )}
              </details>
            )}
          </div>
          <div className="row">
            <button
              onClick={() => {
                disconnect()
                ++attempt.current
                wait(false)
                measure({ state: 'idle' })
                fail('')
                go(0)
                say('')
                group.current = []
                last.current = 0
              }}
            >
              重新选择
            </button>
            {room ? (
              <>
                <button
                  onClick={() => {
                    disconnect()
                    virtual()
                  }}
                >
                  使用屏幕钢琴
                </button>
                <button
                  onClick={() => {
                    disconnect()
                    cancel()
                  }}
                >
                  稍后校准
                </button>
              </>
            ) : step === 1 ? (
              <button
                className="primary"
                disabled={!ready}
                onClick={() => begin()}
              >
                开始校准 <Icon i="arrow" />
              </button>
            ) : idx === plan.length ? (
              <>
                <button
                  onClick={() => {
                    const i = checks.findIndex((x) => x.state !== '通过')
                    redo(i < 0 ? 0 : i)
                  }}
                >
                  {complete ? '重新检测音区' : '重新检测异常音区'}
                </button>
                <button
                  className="primary"
                  disabled={!midi && complete && !(profile.contrast >= 12)}
                  onClick={finish}
                >
                  {complete
                    ? '开始练习'
                    : cfg.profiles?.[type + ':' + status?.device]?.calibrated
                      ? '保存单测，保留原配置'
                      : '保存基础配置'}
                </button>
              </>
            ) : (
              !deep && (
                <button
                  onClick={() => {
                    clearCheck()
                    skipped.current.add(idx)
                    results.current[idx] = []
                    advance(retry ?? idx + 1)
                    recheck(null)
                    say('')
                    fails.current = 0
                    assist(false)
                  }}
                >
                  跳过本组
                </button>
              )
            )}
          </div>
        </section>
      )}
    </main>
  )
}
function db(v) {
  return v ? (20 * Math.log10(v)).toFixed(1) + ' dBFS' : '—'
}
export function Modal({ title, close, children }) {
  return (
    <div
      className="shade"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <article role="dialog" aria-label={title}>
        <div className="line">
          <h2>{title}</h2>
          <I i="close" title="关闭" onClick={close} />
        </div>
        {children}
      </article>
    </div>
  )
}
function Preferences({
  music,
  manage,
  stop,
  studio,
  cfg,
  update,
  restart,
  history,
  diagnose,
  lab,
  prefs,
  change,
}) {
  return (
    <>
      <button className="on" onClick={diagnose}>
        <Icon i="mic" />
        钢琴识别诊断
      </button>
      <button onClick={lab}>音符识别测试</button>
      <p>V{buildInfo.version}　实体钢琴练习 · 七阶段课程 · 实机验证中</p>
      {cfg.lastSpotCheck && (
        <details>
          <summary>上次单项检测</summary>
          <p>{new Date(cfg.lastSpotCheck.measured).toLocaleString('zh-CN')}</p>
          {cfg.lastSpotCheck.checks.map((c) => (
            <p key={c.label}>
              {c.label} · {c.state}　{c.count} 次
            </p>
          ))}
        </details>
      )}
      {cfg.profiles && (
        <label>
          已校准设备
          <select
            value={cfg.type + ':' + cfg.device}
            onChange={(e) => {
              disconnect()
              update({ ...cfg, ...cfg.profiles[e.target.value] })
            }}
          >
            {Object.entries(cfg.profiles).map(([id, x]) => (
              <option key={id} value={id}>
                {types[x.type]} · {x.label}
              </option>
            ))}
          </select>
        </label>
      )}
      <h3>外观 · 象牙乐谱</h3>
      <label>
        阅读方式
        <select
          value={cfg.layout}
          onChange={(e) => update({ ...cfg, layout: e.target.value })}
        >
          {['连续滚动', '分页乐谱', '单行专注', '双行练习'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {[
        ['zoom', '谱面缩放', 0.7, 1.7, 0.1],
        ['spacing', '谱表间距', 4, 24, 1],
        ['speed', '默认速度 %', 25, 125, 5],
        ['a', '基准音 Hz', 420, 460, 0.1],
        ['latency', '额外延迟补偿 ms', 0, 350, 5],
        ['tolerance', '和弦容差 ms', 65, 280, 5],
      ].map(([k, label, min, max, step]) => (
        <React.Fragment key={k}>
          {k === 'speed' && <AudioPanel {...{ cfg, update, studio, stop }} />}
          {k === 'speed' && <MusicSettings m={music} />}
          {k === 'a' && <h3>钢琴设备</h3>}
          {k === 'speed' && <h3>学习与练习速度</h3>}
          <label>
            {label}　{cfg[k]}
            <input
              type="range"
              {...{ min, max, step }}
              value={cfg[k]}
              onChange={(e) => update({ ...cfg, [k]: +e.target.value })}
            />
          </label>
        </React.Fragment>
      ))}
      <h3>功能与教学提示</h3>
      {Object.entries({
        names: '显示琴键音名',
        preview: '预览下一组琴键',
        typing: '电脑键盘演奏（A W S E D F T G Y H U J K O L P ;）',
        ui: '界面音效',
        voice: '启用中文语音按钮（系统语音）',
        light: '轻量模式（降低刷新率，关闭延迟和弦复核）',
        auto: '自动翻页',
        fingers: '建议指法',
        hint: '目标音提示',
        feedback: '错误提示',
        motion: '界面动画',
        review: '自动汇总重复错误',
      }).map(([k, l]) => (
        <label key={k}>
          {l}
          <input
            type="checkbox"
            checked={!!cfg[k]}
            onChange={() => update({ ...cfg, [k]: !cfg[k] })}
          />
        </label>
      ))}
      {
        <button className="primary" onClick={restart}>
          钢琴连接与校准
        </button>
      }
      <h3>数据与隐私</h3>
      <p>
        麦克风仅在授权后使用。可在浏览器的网站设置中撤销权限。学习记录和可选录音保存在此浏览器中，清除站点数据会移除它们。
      </p>
      <button
        onClick={() => {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(
            new Blob([JSON.stringify({ buildInfo, history, cfg, prefs })], {
              type: 'application/json',
            }),
          )
          a.download = 'pianora.json'
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 2000)
        }}
      >
        导出练习数据
      </button>
      <p>
        钢琴采样 · Salamander Grand Piano V3 · Alexander Holm ·{' '}
        <a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>
        　排谱 · Verovio
      </p>
      <button
        onClick={() => {
          if (confirm('仅清除助教的水平选择、跳过项与复习安排？保留演奏记录。'))
            change({})
        }}
      >
        重置助教偏好
      </button>
      <h3>自由琴房</h3>
      <KeySettings cfg={cfg} save={update} />
      <StorageSize />
      {!studio && (
        <div className="rTools">
          {['我的乐谱', '演奏录音', '专业节拍器'].map((t) => (
            <button key={t} onClick={() => manage(t)}>
              {t}
            </button>
          ))}
        </div>
      )}
      <About studio={studio} />
    </>
  )
}
function Analysis({ report: r }) {
  const attacks = r.events.filter((e) => e.m && !e.off)
  const durations = r.events
    .filter((e) => e.off && Number.isFinite(e.duration))
    .map((e) => e.duration * 1000)
  const span = (vs) =>
    vs.length
      ? Math.round(Math.min(...vs)) + ' – ' + Math.round(Math.max(...vs))
      : '未采集'
  const correct = attacks.filter(
    (e) => e.verdict === '正确' && Number.isFinite(e.q),
  )
  const speeds = correct
    .slice(1)
    .flatMap((n, i) =>
      n.q > correct[i].q && n.t > correct[i].t
        ? [(60 * (n.q - correct[i].q)) / (n.t - correct[i].t)]
        : [],
    )
  return (
    <details>
      <summary>专业分析</summary>
      <p>相邻正确音组速度范围　{span(speeds)} BPM</p>
      <p>
        固定节拍起音偏差　
        {span(
          attacks
            .filter((n) => Number.isFinite(n.delta))
            .map((n) => n.delta * 1000),
        )}{' '}
        ms
      </p>
      <p>
        {r.source === '麦克风'
          ? '声音持续时间（无法判断按键时长）'
          : '按键时长'}
        　{span(durations)} ms
      </p>
      <p>
        {r.source === 'MIDI'
          ? '按键力度　' +
            span(attacks.map((n) => n.velocity).filter(Number.isFinite)) +
            '　踏板 CC64　' +
            span(r.pedal || [])
          : '实体力度、踏板深度与实际指法不可评价。'}
      </p>
    </details>
  )
}
function App() {
  const [stored, save] = useLocal('config', defaults),
    cfg = {
      ...defaults,
      ...stored,
      musicVol: stored.musicVol ?? stored.volume ?? defaults.volume,
    },
    [level, setLevel] = useLocal('level', 0),
    [prefs, change] = useLocal('coach', {}),
    [history, updateHistory] = state([]),
    [savedLast, resume] = useLocal('last', null)
  const last = restore(
    savedLast,
    works.find((w) => w.id === savedLast?.id),
  )
  if (
    stored.calibrated &&
    (stored.ranges?.some((x) => !(x.count > 0)) ||
      stored.checks?.some((x) => x.state !== '通过' || !(x.count >= x.need)))
  ) {
    cfg.basic = true
    cfg.calibrated = false
  }
  const [view, nav] = useLocal(
      'view',
      cfg.calibrated || cfg.basic ? '琴房' : '欢迎',
    ),
    [selected, selectWork] = useLocal('selection', 'star'),
    [origin, setOrigin] = useLocal('origin', '琴房'),
    [offline, offlineSet] = state(!navigator.onLine),
    [upgrade, suggest] = state(false),
    [serial, bump] = state(0),
    [modal, show] = state(''),
    [status, setStatus] = state(null),
    [error, fail] = state(''),
    [roomTab, roomPage] = state(''),
    [pdf, readPdf] = state(),
    [extra, add] = state([]),
    [session, enter] = state(),
    [report, inspect] = state(null),
    [url, play] = state('')
  const file = ref(),
    music = useMusic(cfg, go, view)
  effect(() => {
    configureAudio(cfg)
  }, [stored])
  effect(() => {
    function check() {
      offlineSet(!navigator.onLine)
      if (navigator.onLine)
        fetch(trial ? trialPath + 'version.json' : './version.json', {
          cache: 'no-store',
        })
          .then((x) => x.json())
          .then((x) => suggest(newer(x)))
          .catch(() => {})
    }
    check()
    window.addEventListener('online', check)
    window.addEventListener('offline', check)
    window.addEventListener('focus', check)
    return () => {
      window.removeEventListener('online', check)
      window.removeEventListener('offline', check)
      window.removeEventListener('focus', check)
    }
  }, [])
  const calibrationReturn = ref(null)
  function leaveCalibration() {
    const current = calibrationReturn.current
    calibrationReturn.current = null
    if (current) {
      enter({ ...current.session, ...current.position })
      go('练习')
    } else go('琴房')
  }
  const libraryY = ref(0)
  React.useLayoutEffect(() => {
    if (view === '曲目图书馆')
      window.scrollTo({ top: libraryY.current, behavior: 'instant' })
  }, [view])
  function go(v) {
    roomPage('')
    if (v === '自由练习') music.stop()
    if (
      v === '设备配置' ||
      v === '练习' ||
      v === '自由演奏' ||
      v === '屏幕演奏'
    )
      music.stop()
    if (view !== v) {
      disconnect()
      cancelVoice()
      fail('')
      if (view === '曲目图书馆') libraryY.current = window.scrollY
      if (v !== '曲目图书馆') window.scrollTo({ top: 0, behavior: 'instant' })
    }
    close()
    nav(v)
  }
  function detail(w) {
    const enter = () => {
      selectWork(w.id)
      go('曲目详情')
    }
    if (
      !document.startViewTransition ||
      !cfg.motion ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return enter()
    const card = document.querySelector('.album[data-work="' + w.id + '"]')
    if (!card) return enter()
    card.classList.add('opening')
    const transition = document.startViewTransition(() => flushSync(enter))
    transition.finished.finally(() => card.classList.remove('opening'))
  }
  function learn(w) {
    const done = passed(w, history),
      i = w.lessons.findIndex((_, i) => !done.has(i))
    open(w, lessonOptions(w, Math.max(0, i)))
  }

  function log(rows) {
    updateHistory(rows)
    set('reports', rows).catch(() => {
      fail('设备空间不足，练习记录无法保存。')
    })
  }
  effect(() => {
    get('reports').then((rows) => {
      if (rows) updateHistory(rows)
    })
  }, [])
  useBus('status', setStatus)
  useBus('failure', fail)
  effect(() => {
    keys()
      .then((ids) =>
        Promise.all(
          ids.filter((k) => String(k).startsWith('work:')).map((k) => get(k)),
        ),
      )
      .then((items) => {
        add(items.filter(Boolean))
        if (
          view === '练习' &&
          last &&
          !recent &&
          !items.some((w) => w?.id === last.id)
        ) {
          nav('自由练习')
          fail('没有找到上次使用的本地乐谱，请重新导入。')
        }
      })
      .catch(() => fail('本地乐谱读取失败，请检查浏览器储存权限。'))
  }, [])
  async function link(config = cfg) {
    fail('')
    try {
      if (music.playing || music.loading) {
        music.stop()
        await new Promise((r) => setTimeout(r, 380))
      }
      return await connect(config)
    } catch (e) {
      disconnect()
      fail(
        e.name === 'NotAllowedError'
          ? '未获得权限。请在浏览器地址栏的网站设置中允许麦克风或 MIDI，刷新后重试。'
          : e.name === 'NotFoundError'
            ? '找不到输入设备，请检查系统设置或重新选择钢琴。'
            : e.message,
      )
    }
  }
  const setup = view === '设备配置',
    studio = view === '练习' && !!session,
    all = [...works, study, ...foundations, ...extra],
    recent = all.find((w) => w.id === last?.id)
  effect(() => {
    if (view === '练习' && !session && (recent || !last)) {
      if (recent) enter({ work: recent, ...last })
      else nav('琴房')
    }
    if (view === '聆听' && !music.w) nav('曲目图书馆')
  }, [recent, view])
  function open(work, options = {}) {
    if (work.pdf) {
      readPdf(work)
      show('PDF 阅读 · 不支持跟弹')
      return
    }
    if (!studio) setOrigin(view === '设备配置' ? '琴房' : view)
    if (studio) disconnect()
    bump((n) => n + 1)
    enter({ work, ...options })
    resume({
      edition,
      ...options,
      id: work.id,
      bar: options.bar || 1,
      hand: options.hand || '双手',
      mode: options.mode || '等待跟弹',
      chapter: options.chapter ?? -1,
    })
    go('练习')
  }
  async function upload(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      show('正在解析乐谱…')
      const item = await importWork(f)
      if (!item.pdf) await score(item, innerWidth, cfg)
      else {
        const pdf = await import('pdfjs-dist/build/pdf.mjs')
        pdf.GlobalWorkerOptions.workerSrc = (
          await import('pdfjs-dist/build/pdf.worker.min.mjs?url')
        ).default
        const task = pdf.getDocument({
          data: await f.arrayBuffer(),
          isEvalSupported: false,
        })
        try {
          await task.promise
        } finally {
          await task.destroy()
        }
      }
      await set('work:' + item.id, item)
      add([...extra, item])
      close()
      if (item.xml && /请核对|可能|估算|起始速度/.test(item.notice)) {
        readPdf(item)
        show('导入说明')
      } else open(item)
    } catch (e) {
      fail(e.message || '无法解析文件')
      if (cfg.ui) gesture('fail', cfg.uiVol)
      show('导入失败')
    }
  }
  function record(r, quiet = false, reference, heard) {
    log([r, ...history])
    if (quiet) return
    inspect({ ...r, live: !!reference, reference, heard })
    if (r.pass && cfg.ui && !status?.rate) gesture('done', cfg.uiVol)
    show('演奏报告')
  }
  function close() {
    if (['钢琴识别诊断', '音符识别测试'].includes(modal)) disconnect()
    URL.revokeObjectURL(url)
    readPdf(null)
    play('')
    show('')
  }
  const options = {
    琴房: 'home',
    曲目图书馆: 'library',
    专业课程: 'book',
    自由练习: 'mic',
    演奏档案: 'history',
  }
  const [today, refreshDay] = state(Date.now)
  effect(() => {
    const refresh = () => refreshDay(Date.now())
    if (studio) return
    const timer = setInterval(refresh, 60000)
    window.addEventListener('focus', refresh)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', refresh)
    }
  }, [studio])
  const plan = React.useMemo(
    () => recommend(history, all, prefs, today, cfg.review),
    [history, prefs, extra, today, cfg.review],
  )
  const trialEntry = trial && (
    <section className="recognitionTrial">
      <div>
        <strong>
          V{buildInfo.version} · {buildInfo.name}候选版
        </strong>
        <small>试用记录单独保存，识别结果仍需实机验证。</small>
      </div>
      <button
        className="outlined"
        onClick={() => {
          localStorage.setItem(localKey('screen'), 'false')
          open(
            works.find((w) => w.id === 'turca'),
            {
              from: 52,
              bar: 52,
              end: 53,
              hand: '右手',
              savedTempo: 81,
              mode: '等待跟弹',
              chapter: -1,
            },
          )
        }}
      >
        试弹《土耳其进行曲》右手八度
        <Icon i="arrow" size={16} />
      </button>
    </section>
  )
  const props = {
    trialEntry,
    prefs,
    change,
    plan,
    showReport: (r) => {
      inspect(r)
      show('演奏报告')
    },
    cfg,
    history,
    all,
    last,
    recent,
    music,
    go,
    open,
    detail,
    learn,
    level,
    setLevel,
  }
  const chosen = works.find((x) => x.id === selected) || works[0]
  const mini =
    music.w &&
    !setup &&
    !studio &&
    !['聆听', '欢迎', '自由演奏', '屏幕演奏', '自由练习'].includes(view)
  const importButton = (
    <button className="outlined" onClick={() => show('导入乐谱')}>
      <Icon i="file" />
      导入乐谱
    </button>
  )
  const settings = () => show('设置')
  const picked = all.find((w) => w.id === report?.id)
  return (
    <div
      className={(cfg.motion ? '' : 'still ') + (mini ? 'withMini' : '')}
      onClickCapture={(e) => {
        const b = e.target.closest('button,summary')
        if (
          !cfg.ui ||
          !b ||
          b.disabled ||
          status?.rate ||
          (music.playing && !b.classList.contains('heart') && !b.dataset.fx) ||
          music.loading ||
          b.closest('.klavier') ||
          b.closest('.voice') ||
          b.closest('.audioPanel') ||
          /启用麦克风|开始跟弹|连接设备/.test(b.textContent)
        )
          return
        const what = b.getAttribute('aria-label') || b.textContent
        gesture(
          b.dataset.fx ||
            (b.tagName === 'SUMMARY'
              ? b.parentElement.open
                ? 'close'
                : 'open'
              : null) ||
            (what === '关闭'
              ? 'close'
              : /设置|更多|菜单/.test(what)
                ? 'open'
                : b.classList.contains('primary')
                  ? 'primary'
                  : what === '返回'
                    ? 'back'
                    : what.includes('页')
                      ? 'page'
                      : what === '取消收藏'
                        ? 'unheart'
                        : what === '收藏'
                          ? 'heart'
                          : 'tap'),
          cfg.uiVol,
          undefined,
          music.playing ? 0.23 : 1,
        )
      }}
    >
      {offline && (
        <div className="message">
          网络已断开，未缓存的乐谱与采样暂时无法载入。
        </div>
      )}
      {upgrade && !studio && (
        <button className="message" onClick={() => location.reload()}>
          发现新版，轻触重新加载
        </button>
      )}
      {view === '欢迎' ? (
        <Welcome
          trialEntry={trialEntry}
          go={go}
          settings={settings}
          voice={
            <Voice
              short
              cfg={cfg}
              text="欢迎来到琴序。你可以连接钢琴开始学习，也可以直接进入图书馆，聆听钢琴音乐。"
            />
          }
        />
      ) : studio ? (
        <Studio
          key={serial}
          {...{
            ...session,
            recalibrate: (m, midi = false) => {
              calibrationReturn.current = {
                session,
                position: last?.id === session.work.id ? last : {},
                zone: m <= 48 ? 0 : m < 72 ? 1 : 2,
                midi,
              }
              go('设备配置')
            },
            cfg,
            status,
            link,
            error,
            record,
            resume,
            settings,
            blocked: !!modal,
          }}
          back={() => go(origin)}
        />
      ) : (
        <>
          <header className="masthead">
            <button className="brand" onClick={() => go('琴房')}>
              <img src="./mark.svg" />
              琴序 <span>Pianora</span>
              {trial && <small className="trialTag">候选版</small>}
            </button>
            <div className="row">
              {!setup && (
                <button className="device" onClick={() => go('设备配置')}>
                  <Icon i={cfg.type === 3 ? 'midi' : 'mic'} />
                  {status
                    ? '已连接'
                    : cfg.calibrated
                      ? '已校准 · 未连接'
                      : cfg.basic
                        ? '基础配置'
                        : '连接钢琴'}
                </button>
              )}
              <I i="help" title="使用帮助" onClick={() => show('使用帮助')} />
              <I i="settings" title="设置" onClick={settings} />
              {!setup && (
                <I
                  i="history"
                  title="学习档案"
                  onClick={() => go('演奏档案')}
                />
              )}
            </div>
          </header>
          {setup ? (
            <>
              <Decoration />
              <Setup
                {...{ cfg, status, error, link, fail }}
                spot={calibrationReturn.current}
                virtual={() => {
                  localStorage.setItem(localKey('screen'), 'true')
                  if (calibrationReturn.current) leaveCalibration()
                  else open(works[0], lessonOptions(works[0], 2))
                }}
                cancel={leaveCalibration}
                save={(v) => {
                  save(v)
                  leaveCalibration()
                  if (v.ui) gesture('calibrate', v.uiVol)
                }}
              />
            </>
          ) : (
            <>
              {view === '聆听' ? (
                <Concert
                  cfg={cfg}
                  music={music}
                  go={go}
                  volume={cfg.musicVol}
                  setVolume={(musicVol) => save({ ...cfg, musicVol })}
                />
              ) : (
                <main key={view} className="home">
                  {error && <p className="error">{error}</p>}
                  {view === '琴房' ? (
                    <Home {...props} importButton={importButton} />
                  ) : view === '钢琴助教' ? (
                    <Coach {...props} />
                  ) : view === '曲目图书馆' ? (
                    <Library {...props} />
                  ) : view === '曲目详情' ? (
                    <Detail {...props} work={chosen} />
                  ) : view === '专业课程' ? (
                    <Courses {...props} />
                  ) : view === '自由练习' ? (
                    <Room
                      key={roomTab}
                      {...{
                        ...props,
                        tab: roomTab,
                        importButton,
                        extra,
                        add,
                        status,
                        save,
                        link,
                      }}
                    />
                  ) : view === '屏幕演奏' ? (
                    <Recital {...{ go, cfg, save, link, status }} />
                  ) : view === '自由演奏' ? (
                    <>
                      <button onClick={() => go('自由练习')}>
                        <Icon i="back" />
                        返回
                      </button>
                      <h1>自由演奏</h1>
                      <button
                        className="primary"
                        onClick={() => (status ? disconnect() : link())}
                      >
                        {status ? '断开设备' : '连接设备'}
                      </button>
                      <Free status={status} />
                    </>
                  ) : view === '演奏档案' ? (
                    <>
                      <div className="kicker">Practice Journal</div>
                      <div className="line">
                        <h1>演奏档案</h1>
                        <button
                          className="outlined"
                          onClick={() => go('钢琴助教')}
                        >
                          <Icon i="book" />
                          个人能力档案
                        </button>
                      </div>
                      {!history.length ? (
                        <>
                          <p>第一份演奏报告会保存在这里。</p>
                          <button
                            className="primary"
                            onClick={() => go('自由练习')}
                          >
                            开始练习
                          </button>
                        </>
                      ) : (
                        <>
                          <h3>
                            累计{' '}
                            {time(history.reduce((a, r) => a + r.seconds, 0))}
                            　·　练习 {
                              new Set(history.map((r) => r.id)).size
                            }{' '}
                            首
                          </h3>
                          <Notebook
                            history={history}
                            all={all}
                            open={open}
                            review={cfg.review}
                          />
                          {history.find((r) => r.pass) && (
                            <p>
                              最近完成　{history.find((r) => r.pass).title} ·{' '}
                              {history.find((r) => r.pass).course || '章节练习'}
                            </p>
                          )}
                          {[
                            ...new Set(
                              history.flatMap((r) =>
                                r.errors.map((e) => e.reason),
                              ),
                            ),
                          ].map((t) => (
                            <small key={t}>
                              {t}　
                              {
                                history
                                  .flatMap((r) => r.errors)
                                  .filter((e) => e.reason === t).length
                              }{' '}
                              次
                            </small>
                          ))}
                          {history.map((r) => (
                            <button
                              className="entry"
                              key={r.date}
                              onClick={() => {
                                inspect(r)
                                show('演奏报告')
                              }}
                            >
                              <div>
                                <small>
                                  {new Date(r.date).toLocaleString('zh-CN')} ·{' '}
                                  {r.source}
                                </small>
                                <h3>
                                  {r.title}　{r.course || r.mode}
                                </h3>
                                <p>
                                  {r.seconds} 秒 · 匹配 {r.hits} 组 · 错误{' '}
                                  {r.wrong} 次
                                </p>
                              </div>
                              <Icon i="arrow" />
                            </button>
                          ))}
                        </>
                      )}
                    </>
                  ) : (
                    <p>正在恢复上次练习…</p>
                  )}
                </main>
              )}
              {mini && (
                <Concert
                  cfg={cfg}
                  mini
                  music={music}
                  go={go}
                  volume={cfg.musicVol}
                  setVolume={(musicVol) => save({ ...cfg, musicVol })}
                />
              )}
              <nav>
                {Object.entries(options).map(([v, i]) => (
                  <button
                    key={v}
                    className={view === v ? 'on' : ''}
                    onClick={() => go(v)}
                  >
                    <Icon i={v === '自由练习' ? 'keys' : i} />
                    {v === '自由练习' ? '自由琴房' : v}
                  </button>
                ))}
              </nav>
            </>
          )}
        </>
      )}
      <input
        ref={file}
        hidden
        type="file"
        accept=".mxl,.xml,.musicxml,.mid,.midi,.pdf"
        onChange={upload}
      />
      {modal && (
        <Modal title={modal} close={close}>
          {modal === '设置' ? (
            <Preferences
              music={music}
              manage={(t) => {
                go('自由练习')
                roomPage(t)
              }}
              prefs={prefs}
              change={change}
              stop={music.stop}
              studio={studio}
              lab={() => {
                music.stop()
                show('音符识别测试')
              }}
              diagnose={() => {
                music.stop()
                show('钢琴识别诊断')
              }}
              {...{ cfg, history }}
              update={(v) => {
                if (cfg.a !== v.a || cfg.light !== v.light) disconnect()
                save(v)
              }}
              restart={() => {
                disconnect()
                go('设备配置')
                close()
              }}
            />
          ) : modal === '音符识别测试' ? (
            <RecognitionLab
              {...{ cfg, status, link, error }}
              calibrate={() => go('设备配置')}
            />
          ) : modal === '钢琴识别诊断' ? (
            <Diagnostics {...{ cfg, status, link, error }} />
          ) : modal === '使用帮助' ? (
            <>
              <p>
                <a
                  href={trial ? trialPath + 'report.html' : './report.html'}
                  target="_blank"
                  rel="noreferrer"
                >
                  查看识别测试报告
                </a>
              </p>
              <p>
                聆听不需要麦克风。跟弹前在设备页校准，或直接开始使用基础识别。在乐谱上长按并拖动可选小节范围。点顶部的钢琴按钮切换输入，点书本查看课程与录音。点“更多”选择练习阶段、节拍器和循环。
              </p>
              <h3>原声钢琴与扬声器</h3>
              <p>
                将设备放在谱架上，麦克风朝向钢琴。数码钢琴请打开扬声器，关闭耳机输出。保持环境安静，在提示后分别弹奏指定琴音。
              </p>
              <h3>MIDI 连接</h3>
              <p>
                使用数据线连接数码钢琴并授权浏览器读取 MIDI。在不支持 Web MIDI
                的 iPad 浏览器中请选择扬声器拾音。
              </p>
              <p>
                检测能力尚在验证。复杂和弦、高音和密集音型建议使用
                MIDI。聆听期间暂停判定，避免收录软件自身的声音。
              </p>
            </>
          ) : modal === '导入乐谱' ? (
            <>
              <p>
                MusicXML / MXL 支持排谱和跟弹。MIDI
                按音轨与节拍匹配，仅显示音名。PDF
                仅供阅读。导入的乐谱保存在本机。
              </p>
              <div className="file108">
                <Icon i="file" />
              </div>
              <button className="primary" onClick={() => file.current.click()}>
                选择本地文件
              </button>
            </>
          ) : modal === '演奏报告' ? (
            <>
              <h3>
                {report.title} · {report.mode}
              </h3>
              <p>
                {report.course}　
                {report.from &&
                  '第 ' +
                    report.from +
                    ' – ' +
                    report.to +
                    ' 小节 · ' +
                    report.hand +
                    ' · ' +
                    report.tempo +
                    ' BPM'}
                　{report.seconds} 秒　{report.source}　
                {report.pass
                  ? report.stage === 4
                    ? '独奏通过'
                    : '跟弹通过'
                  : ''}
              </p>
              <p>
                已匹配 {report.hits} / {report.total} 组　音组错误{' '}
                {report.wrong} 次
                {report.stats?.timed > 0 &&
                  '　节奏偏差 ' +
                    (report.stats.timed - report.stats.within) +
                    ' 次'}
                {report.skipped && '　包含跳过音组'}
              </p>
              <p>
                已判定音组准确率{' '}
                {report.hits + report.wrong
                  ? Math.round(
                      (100 * report.hits) / (report.hits + report.wrong),
                    ) + '%'
                  : '—'}
                （匹配组数 ÷ 匹配与错误组数之和，待确认不计）
              </p>
              <Review r={report} w={picked} history={history} open={open} />
              {report.pass && (
                <div className="success">
                  <Icon i="check" />
                  本次匹配成功　
                  <Voice
                    cfg={cfg}
                    text={
                      '这次已经弹对了' +
                      report.course +
                      '。休息一下，再把这一句和下一句连起来。'
                    }
                  />
                </div>
              )}
              {report.skill === 8 && (
                <p>
                  {report.source === 'MIDI'
                    ? 'CC64 踏板事件 ' +
                      report.pedal.length +
                      ' 次，完成任务需要先踩下再松开。'
                    : '只记录音高，踏板动作请自行确认。'}
                </p>
              )}
              {report.stats && (
                <>
                  <p>
                    完成度 {Math.round((report.coverage / report.total) * 100)}
                    %　待确认 {report.stats.pending} 组　长停顿{' '}
                    {report.stats.pauses} 次
                  </p>
                  {report.stats.chords > 0 && (
                    <p>
                      和弦完整匹配 {report.stats.complete} /{' '}
                      {report.stats.chords}
                    </p>
                  )}
                  {report.stats.timed > 0 && (
                    <p>
                      匹配音组中节奏在容差内 {report.stats.within} /{' '}
                      {report.stats.timed}
                    </p>
                  )}
                </>
              )}
              {report.pass && report.live && picked && report.chapter >= 0 && (
                <PhraseReturn work={picked} cfg={cfg} report={report} />
              )}
              {report.mode === '考核' &&
                !report.pass &&
                !report.interrupted &&
                !report.unresolved &&
                !report.stats?.pending && (
                  <p>
                    这次尚未独立完成。可先用当前音提示练习困难小节，再关掉提示复测。
                  </p>
                )}
              <NextStep report={report} {...props} />
              <button className="coachLink" onClick={() => go('钢琴助教')}>
                查看能力手账
                <Icon i="arrow" />
              </button>
              <NoteAnalysis report={report} />
              {report.events && <Analysis report={report} />}
              {report.pass && report.stage < 4 && (
                <p>
                  已完整匹配。下一次可尝试
                  {
                    ['只提示当前音', '只看乐谱', '固定节拍', '自己弹'][
                      report.stage
                    ]
                  }
                  。
                </p>
              )}
              {report.pass && picked && !report.task && report.stage !== 4 && (
                <button
                  onClick={() =>
                    open(picked, {
                      bar: report.fullFrom ?? report.from,
                      from: report.fullFrom ?? report.from,
                      end: report.fullTo ?? report.to,
                      chapter: report.edition === edition ? report.chapter : -1,
                      task: report.task,
                      hand: report.hand,
                      mode: '考核',
                    })
                  }
                >
                  关掉提示，自己弹
                </button>
              )}
              {report.errors.map((e, i) => (
                <p key={i}>
                  第 {e.bar} 小节 · {e.reason}　{e.text}。
                  {e.reason === '八度错误'
                    ? '先找中央 C，再核对上下音区。'
                    : /和弦|遗漏/.test(e.reason)
                      ? '先分手找齐缺音，再同时落下。'
                      : /停顿|起音/.test(e.reason)
                        ? '用半速节拍练习，连到下一拍。'
                        : '先用单手慢练，再合奏。'}
                </p>
              ))}
              {picked &&
                report.edition === edition &&
                report.pass &&
                report.chapter >= 0 &&
                picked.lessons[report.chapter + 1] && (
                  <button
                    className="primary"
                    onClick={() =>
                      open(picked, lessonOptions(picked, report.chapter + 1))
                    }
                  >
                    下一课
                  </button>
                )}
              {picked && report.from && (
                <button
                  onClick={() =>
                    open(picked, {
                      bar: report.fullFrom ?? report.from,
                      from: report.fullFrom ?? report.from,
                      end: report.fullTo ?? report.to,
                      hand: report.hand,
                      chapter: report.edition === edition ? report.chapter : -1,
                      task: report.task,
                      savedStage: report.stage,
                      skill: report.skill,
                      guided: report.edition === edition && !!report.course,
                      mode: report.mode,
                    })
                  }
                >
                  再练一次
                </button>
              )}
              {report.cleanLoops >= 2 && (
                <p>已连续两轮无错，可以调高一个速度档。</p>
              )}
              {picked &&
                [...new Set(report.errors.map((e) => e.bar))].map((b) => (
                  <button
                    key={b}
                    className="entry"
                    onClick={() =>
                      open(picked, {
                        bar: b,
                        end: b,
                        slow: true,
                        original: report.tempo,
                      })
                    }
                  >
                    半速循环 · 第 {b} 小节
                    <Icon i="loop" />
                  </button>
                ))}
              {report.audio && (
                <button
                  onClick={async () => {
                    const blob = await get(report.date)
                    if (blob) {
                      music.stop()
                      play(URL.createObjectURL(blob))
                    }
                  }}
                >
                  载入录音
                </button>
              )}
              {(url ||
                (report.source !== '麦克风' && report.events?.length > 0)) && (
                <Player
                  key={report.date}
                  work={picked}
                  url={url}
                  item={practiceTake(report)}
                />
              )}
              <details>
                <summary>查看演奏事件</summary>
                <pre>{JSON.stringify(report.events, null, 2)}</pre>
              </details>
              <button
                onClick={async () => {
                  if (confirm('删除本次记录及录音？')) {
                    await del(report.date)
                    log(history.filter((r) => r.date !== report.date))
                    close()
                  }
                }}
              >
                删除记录及录音
              </button>
            </>
          ) : modal === '导入说明' && pdf ? (
            <>
              <p>
                {pdf.title} · {pdf.notice}
              </p>
              <button
                className="primary"
                onClick={() => {
                  close()
                  open(pdf)
                }}
              >
                打开乐谱
              </button>
            </>
          ) : pdf ? (
            <React.Suspense fallback="载入阅读器…">
              <Reader work={pdf} />
            </React.Suspense>
          ) : modal === '正在解析乐谱…' ? (
            <progress aria-label="正在解析" />
          ) : (
            <p>{error}</p>
          )}
        </Modal>
      )}
    </div>
  )
}
function Free({ status }) {
  const [span, range] = state([]),
    [seconds, elapsed] = state(0)
  effect(() => {
    if (!status) return
    const start = performance.now()
    range([])
    elapsed(0)
    const id = setInterval(
      () => elapsed(Math.floor((performance.now() - start) / 1000)),
      500,
    )
    return () => clearInterval(id)
  }, [status])
  const [notes, update] = state([]),
    [vol, meter] = state()
  useBus('clear', () => {
    meter(null)
    update([])
  })
  useBus('meter', (v) => meter(v.rms))
  useBus('input', (n) => {
    if (n.m && !n.off && confirmed(n))
      range((s) => [Math.min(s[0] ?? 108, n.m), Math.max(s[1] ?? 21, n.m)])
    if (n.m && !n.off) update((list) => [n, ...list].slice(0, 12))
  })
  return (
    <div className="panel">
      <h2>{status?.label || '请连接输入设备'}</h2>
      <p>
        {time(seconds)}　{span.map(name).join(' – ')}　{db(vol)}
      </p>
      <Keyboard
        active={notes
          .filter((x) => confirmed(x) && notes[0].t - x.t < 0.14)
          .map((x) => x.m)}
        pending={[]}
      />
      {notes.map((n, i) => (
        <p key={i}>
          {name(n.m)}　
          {!confirmed(n) ? '待确认' : Math.round(n.confidence * 100) + '%'}　
          {n.source}
        </p>
      ))}
    </div>
  )
}
createRoot(document.getElementById('root')).render(<App />)
