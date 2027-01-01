import React, {
  useState as state,
  useEffect as effect,
  useRef as ref,
} from 'react'
import { createRoot } from 'react-dom/client'
import { get, set, del, keys, localKey } from './storage'
import { Icon, Piano, Cover } from './art'
import {
  bus,
  connect,
  disconnect,
  name,
  setNoise,
  blockPlayback,
  tune,
  currentPhase,
} from './audio'
import { works, importWork } from './score'
import Diagnostics from './Diagnostics'
import { confirmed } from './match'
import { makePlan, zones, calibration } from './calibration'
import Studio from './studio'
import '@fontsource/cormorant-garamond/latin-600.css'
import './style.css'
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
  a: 440,
  zoom: 1,
  spacing: 10,
  speed: 75,
  volume: 0.7,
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
function Setup({ cfg, save, status, error, link, fail, cancel }) {
  const [step, go] = state(0),
    [type, choose] = state(cfg.type),
    [device, pick] = state(cfg.device || ''),
    [level, meter] = state(null),
    [noise, baseline] = state(null),
    [idx, advance] = state(0),
    [msg, say] = state(''),
    [busy, wait] = state(false)
  const samples = ref([]),
    results = ref([]),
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
  function begin(resume = false) {
    const existing =
      deep && resume ? JSON.parse(localStorage.getItem(scanKey) || '{}') : {}
    if (deep && !resume) localStorage.removeItem(scanKey)
    restore(existing)
    prepare(makePlan(deep, zone, existing))
    results.current = []
    clearCheck()
    last.current = -1
    advance(0)
    go(2)
    say('')
  }
  async function start(id = device) {
    wait(true)
    baseline(null)
    samples.current = []
    meter(null)
    pick(id)
    await link({ type, device: id, a: cfg.a, light: cfg.light })
    wait(false)
  }
  useBus('status', (v) => {
    if (!v) {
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
    if (step !== 1 || noise != null) return
    samples.current.push(d.rms)
    if (samples.current.length >= 60) {
      const n = samples.current.sort((a, b) => a - b)[44]
      if (n === 0 || n > 0.025) {
        say('未收到有效安静输入，请检查麦克风位置或降低环境噪声。')
        samples.current = []
        return
      }
      baseline(n)
      setNoise(n)
      say('')
    }
  })
  useBus('input', (e) => {
    if (e.pedal != null) {
      pedal.current = e.pedal >= 64
      return
    }
    if (e.off || step !== 2 || idx >= plan.length || e.t < rejectUntil.current)
      return
    const target = plan[idx].slice(1)
    if (e.t - last.current < (idx >= 13 ? 0.17 : 0.32)) return
    const invalidate = () => {
      clearCheck()
      rejectUntil.current = e.t + 0.14
    }
    if (!confirmed(e) || e.confidence < 0.65) {
      invalidate()
      say('音高待确认，请靠近琴弦后重试。')
      return
    }
    if (e.t - group.current[0]?.t > 0.22) group.current = []
    if (!target.includes(e.m)) {
      say('听到 ' + name(e.m) + '，请核对琴键后重弹。')
      invalidate()
      return
    }
    if (accepted.current === idx) return
    if (!midi && Math.abs(e.cents) > 38) {
      say('偏移较大，请检查调音或调整设置中的基准音。')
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
    group.current.push({ ...e, rms: level?.rms })
    if (target.some((m) => !group.current.find((v) => v.m === m))) {
      say('已听到 ' + group.current.map((n) => name(n.m)).join(' · '))
      return
    }
    if (
      deep &&
      [6, 7].includes(idx) &&
      e.strength < results.current[idx - 1][0].strength * 1.12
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
    accepted.current = idx
    settle.current = setTimeout(() => {
      if (deep && idx >= 13) {
        const scan = JSON.parse(localStorage.getItem(scanKey) || '{}')
        scan[e.m] = group.current[0]
        localStorage.setItem(scanKey, JSON.stringify(scan))
      }
      last.current = e.t
      results.current[idx] = group.current
      group.current = []
      say('')
      advance(idx + 1)
    }, 110)
  })
  const ready = status && (midi ? !status.rate : status.rate && noise != null)
  const notes = [...Object.values(savedScan), ...results.current.flat()]
  const profile = calibration(notes, noise, midi, cfg.a)
  function finish() {
    if (!status || idx !== plan.length) return
    const deviceProfile = {
      type,
      device: status.device,
      noise,
      calibrated: true,
      results: notes,
      settings: status.settings,
      ...profile,
      precision: deep,
      calibratedAt: Date.now(),
      thresholds: [0.55, 0.55, 0.65],
      engine: '2.0',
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
    <main className="setup">
      <div className="steps">
        {['选择钢琴', '输入检测', '音高校准'].map((x, i) => (
          <React.Fragment key={x}>
            {i > 0 && <em />}
            <span className={step >= i ? 'current' : ''}>
              <b>{step > i ? <Icon i="check" size={15} /> : i + 1}</b>
              {x}
            </span>
          </React.Fragment>
        ))}
      </div>
      {step === 0 ? (
        <section className="intro">
          <h1>选择你的钢琴</h1>
          <p>我们将根据钢琴类型，为你匹配合适的声音识别方式</p>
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
          <button
            className="primary forward"
            onClick={() => {
              disconnect()
              fail('')
              go(1)
            }}
          >
            下一步 <Icon i="arrow" />
          </button>
          <div className="privacy">
            <Icon i="lock" size={16} />
            音频仅在本机处理，不会上传
          </div>
          {cancel && <button onClick={cancel}>保留原配置并返回</button>}
        </section>
      ) : (
        <section className="intro">
          <h1>
            {step === 1
              ? midi
                ? '连接 MIDI 设备'
                : '检测麦克风'
              : plan[idx]?.[0] || '校准完成'}
          </h1>
          <p>
            {step === 1
              ? midi
                ? '连接数码钢琴并打开电源，授权读取音符和踏板数据。'
                : '麦克风用于识别琴音。授权后请安静两秒，测量环境底噪。'
              : idx === plan.length
                ? '已收到全部校准音，请保存此设备配置。'
                : '请弹奏下方琴音，等待确认后再弹下一组。'}
          </p>
          <div className="panel detect">
            {step === 1 ? (
              <>
                {!status ? (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => start()}
                  >
                    <Icon i={midi ? 'midi' : 'mic'} />
                    {busy ? '等待授权…' : midi ? '连接 MIDI' : '允许使用麦克风'}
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
                    {midi ? (
                      <p>已连接 · {status.label}</p>
                    ) : (
                      <>
                        <meter
                          min="0"
                          max="1"
                          value={Math.min(1, (level?.rms || 0) * 12)}
                        />
                        <p>
                          输入 {db(level?.rms)}　环境{' '}
                          {noise != null ? db(noise) : '测量中'}　{status.rate}{' '}
                          Hz
                        </p>
                      </>
                    )}
                  </>
                )}
                {error && <p className="error">{error}</p>}
              </>
            ) : (
              <>
                <h2>
                  {plan[idx]?.slice(1).map(name).join('　+　') || types[type]}
                </h2>
                <progress value={idx} max={plan.length} />
                <p>
                  {idx} / {plan.length}　
                  {midi ? 'MIDI 输入' : level?.active.map(name).join(' · ')}
                </p>
                {deep && [11, 12].includes(idx) && !midi && (
                  <p>麦克风只能检测声音，无法确认踏板状态。</p>
                )}
              </>
            )}
            {step === 1 && (
              <>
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
                    <p>力度、重复音、踏板与 88 键扫描。扫描进度保存在本机。</p>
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
                  <p>低、中、高音区与双音、三和弦，共五组。</p>
                )}
              </>
            )}
            {step === 2 && idx < plan.length && (
              <small>
                正在校准 · {phase}　{midi ? '' : db(level?.rms)}
              </small>
            )}
            {step === 2 && idx === plan.length && (
              <>
                <h3>校准报告</h3>
                <p>
                  {midi
                    ? 'MIDI 直接输入'
                    : '基准音 ' +
                      profile.a +
                      ' Hz　相对原基准 ' +
                      profile.offset.toFixed(1) +
                      ' cent'}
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
              </>
            )}
            {msg && <p>{msg}</p>}
          </div>
          <div className="row">
            <button
              onClick={() => {
                disconnect()
                go(0)
                say('')
                group.current = []
                last.current = 0
              }}
            >
              重新选择
            </button>
            {step === 1 ? (
              <button
                className="primary"
                disabled={!ready}
                onClick={() => begin()}
              >
                开始校准 <Icon i="arrow" />
              </button>
            ) : idx === plan.length ? (
              <>
                <button onClick={() => begin()}>重新校准</button>
                <button
                  className="primary"
                  disabled={!midi && profile.contrast < 12}
                  onClick={finish}
                >
                  进入琴房
                </button>
              </>
            ) : (
              <button
                onClick={() => {
                  begin()
                }}
              >
                从头校准
              </button>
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
function Preferences({ cfg, update, restart, history, diagnose }) {
  return (
    <>
      <button className="on" onClick={diagnose}>
        <Icon i="mic" />
        钢琴识别诊断
      </button>
      <p>V1.0.1　精准识音 · 实机验证中</p>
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
      <h3>象牙乐谱</h3>
      {[
        ['zoom', '谱面缩放', 0.7, 1.7, 0.1],
        ['spacing', '谱表间距', 4, 24, 1],
        ['volume', '示范音量', 0, 1, 0.05],
        ['tick', '节拍器音量', 0, 1, 0.05],
        ['speed', '默认速度 %', 25, 125, 5],
        ['a', '基准音 Hz', 420, 460, 0.1],
        ['latency', '额外延迟补偿 ms', 0, 350, 5],
        ['tolerance', '和弦容差 ms', 65, 280, 5],
      ].map(([k, label, min, max, step]) => (
        <label key={k}>
          {label}　{cfg[k]}
          <input
            type="range"
            {...{ min, max, step }}
            value={cfg[k]}
            onChange={(e) => update({ ...cfg, [k]: +e.target.value })}
          />
        </label>
      ))}
      {Object.entries({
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
      {cfg.calibrated && (
        <button className="primary" onClick={restart}>
          重新选择设备与校准
        </button>
      )}
      <p>
        麦克风仅在授权后使用。可在浏览器的网站设置中撤销权限。学习记录和可选录音保存在此浏览器中，清除站点数据会移除它们。
      </p>
      <button
        onClick={() => {
          const a = document.createElement('a')
          a.href = URL.createObjectURL(
            new Blob([JSON.stringify({ history, cfg })], {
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
    </>
  )
}
function App() {
  const [cfg, save] = useLocal('config', defaults),
    [history, updateHistory] = state([]),
    [last, resume] = useLocal('last', null)
  const [view, nav] = state(cfg.calibrated ? '琴房' : '设备配置'),
    [modal, show] = state(''),
    [status, setStatus] = state(null),
    [error, fail] = state(''),
    [extra, add] = state([]),
    [session, enter] = state(),
    [report, inspect] = state(null),
    [url, play] = state('')
  const file = ref()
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
      .then(add)
  }, [])
  async function link(config = cfg) {
    fail('')
    try {
      await connect(config)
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
    studio = view === '练习',
    all = [...works, ...extra],
    recent = all.find((w) => w.id === last?.id)
  function open(work, options = {}) {
    if (work.pdf) {
      play(URL.createObjectURL(work.pdf))
      show('PDF 阅读 · 不支持跟弹')
      return
    }
    enter({ work, ...options })
    nav('练习')
    show('')
  }
  async function upload(e) {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      const item = await importWork(f)
      await set('work:' + item.id, item)
      add([...extra, item])
      open(item)
    } catch (e) {
      fail(e.message)
      show('导入失败')
    }
  }
  function record(r) {
    log([r, ...history])
    inspect(r)
    show('演奏报告')
  }
  function close() {
    URL.revokeObjectURL(url)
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
  return (
    <div className={cfg.motion ? '' : 'still'}>
      {setup && <Decoration />}
      {!studio && (
        <header>
          <div className="brand">
            <img src="./mark.svg" />
            琴序 <span>Pianora</span>
          </div>
          <div className="row">
            {!setup && (
              <button onClick={() => (status ? disconnect() : link())}>
                <Icon i={cfg.type === 3 ? 'midi' : 'mic'} />
                {status ? '断开设备' : '连接设备'}
              </button>
            )}
            <button onClick={() => show('使用帮助')}>
              <Icon i="help" />
              使用帮助
            </button>
            <i />
            <I title="设置" i="settings" onClick={() => show('设置')} />
          </div>
        </header>
      )}
      {setup ? (
        <Setup
          {...{ cfg, status, error, link, fail }}
          cancel={
            cfg.calibrated
              ? () => {
                  disconnect()
                  nav('琴房')
                }
              : null
          }
          save={(v) => {
            save(v)
            nav('琴房')
          }}
        />
      ) : studio ? (
        <Studio
          {...{ ...session, cfg, status, link, error, record, resume }}
          back={() => nav('琴房')}
          settings={() => show('设置')}
        />
      ) : (
        <>
          <main className="home">
            <div className="line">
              <h1>{view}</h1>
              <button onClick={() => show('导入乐谱')}>
                <Icon i="file" />
                导入乐谱
              </button>
            </div>
            {error && <p className="error">{error}</p>}
            {view === '琴房' && (
              <section className="panel line welcome">
                <div>
                  <h2>
                    {recent ? '继续练习 · ' + recent.title : '开始第一次练习'}
                  </h2>
                  <p>
                    {recent
                      ? '第 ' + last.bar + ' 小节 · ' + last.mode
                      : '从听辨旋律开始，跟随乐谱练习重复音。'}
                  </p>
                </div>
                <button
                  className="primary"
                  onClick={() => open(recent || works[0], recent ? last : {})}
                >
                  {recent ? '继续练习' : '小星星'}
                  <Icon i="arrow" />
                </button>
              </section>
            )}
            {view === '自由练习' ? (
              <Free status={status} />
            ) : view === '演奏档案' ? (
              <>
                {!history.length && <p>还没有保存的演奏。</p>}
                {[
                  ...new Set(
                    history.map((r) => new Date(r.date).toLocaleDateString()),
                  ),
                ].map((day) => {
                  let list = history.filter(
                    (r) => new Date(r.date).toLocaleDateString() === day,
                  )
                  return (
                    <section key={day}>
                      <h3>
                        {day}　共 {list.reduce((a, r) => a + r.seconds, 0)} 秒
                      </h3>
                      {list.map((r) => (
                        <button
                          key={r.date}
                          className="entry"
                          onClick={() => {
                            inspect(r)
                            show('演奏报告')
                          }}
                        >
                          {r.title}　{r.mode}　{r.seconds} 秒 <Icon i="arrow" />
                        </button>
                      ))}
                    </section>
                  )
                })}
              </>
            ) : (
              all.map((w) => {
                const done = new Set(
                  history
                    .filter((r) => r.id === w.id && r.pass)
                    .map((r) => r.chapter),
                )
                const weak = history
                  .filter((r) => r.id === w.id)
                  .flatMap((r) => r.errors.map((e) => e.bar))
                return (
                  <section className="work" key={w.id}>
                    <div className="line">
                      <Cover id={w.id} />
                      <div className="worktitle">
                        <small>{w.sub || w.level}</small>
                        <h2>{w.title}</h2>
                        <p>
                          {w.by}　{w.level}　
                          {w.lessons.length
                            ? w.lessons.length +
                              ' 课 · 已通过 ' +
                              done.size +
                              ' 课'
                            : w.pdf
                              ? 'PDF 阅读'
                              : w.midi
                                ? 'MIDI 事件匹配'
                                : 'MusicXML'}
                        </p>
                      </div>
                      <button onClick={() => open(w)}>
                        {w.pdf ? '阅读' : '打开'} <Icon i="arrow" />
                      </button>
                    </div>
                    {view === '专业课程' && (
                      <>
                        <p>{w.source}</p>
                        <p>{w.intro}</p>
                        {w.lessons.map(([l, a, b, h], i) => (
                          <button
                            className="entry"
                            key={l}
                            onClick={() =>
                              open(w, { chapter: i, bar: a, hand: h, end: b })
                            }
                          >
                            {done.has(i) && <Icon i="check" />}
                            {l}　{a} – {b} 小节　{h}
                            <Icon i="arrow" />
                          </button>
                        ))}
                      </>
                    )}
                    {cfg.review &&
                      [...new Set(weak)]
                        .filter((b) => weak.filter((v) => v === b).length >= 2)
                        .map((b) => (
                          <button
                            key={b}
                            onClick={() =>
                              open(w, { bar: b, end: b, slow: true })
                            }
                          >
                            专项复习 · 第 {b} 小节
                          </button>
                        ))}
                  </section>
                )
              })
            )}
          </main>
          <nav>
            {Object.entries(options).map(([v, i]) => (
              <button
                key={v}
                className={view === v ? 'on' : ''}
                onClick={() => nav(v)}
              >
                <Icon i={i} />
                {v}
              </button>
            ))}
          </nav>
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
              diagnose={() => show('钢琴识别诊断')}
              {...{ cfg, history }}
              update={(v) => {
                if (cfg.a !== v.a || cfg.light !== v.light) disconnect()
                save(v)
              }}
              restart={() => {
                disconnect()
                nav('设备配置')
                close()
              }}
            />
          ) : modal === '钢琴识别诊断' ? (
            <Diagnostics {...{ cfg, status, link, error }} />
          ) : modal === '使用帮助' ? (
            <>
              <p>
                <a href="./report.html" target="_blank" rel="noreferrer">
                  查看识别测试报告
                </a>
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
                MIDI。示范期间暂停判定，避免收录软件自身的声音。
              </p>
            </>
          ) : modal === '导入乐谱' ? (
            <>
              <p>
                MusicXML / MXL 支持排谱和跟弹。MIDI
                以每四拍一组匹配事件，仅显示音名。PDF 仅供阅读。
              </p>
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
                {report.seconds} 秒　{report.source}　
                {report.pass ? '本课通过' : ''}
              </p>
              <p>
                已匹配 {report.hits} / {report.total} 组　错误 {report.wrong} 次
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
              {report.errors.map((e, i) => (
                <p key={i}>
                  第 {e.bar} 小节 · {e.reason}　{e.text}。建议分手慢练这一小节。
                </p>
              ))}
              {report.audio && (
                <button
                  onClick={async () => {
                    const blob = await get(report.date)
                    if (blob) play(URL.createObjectURL(blob))
                  }}
                >
                  载入录音
                </button>
              )}
              {url && <Replay url={url} report={report} />}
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
          ) : url ? (
            <iframe src={url} />
          ) : (
            <p>{error}</p>
          )}
        </Modal>
      )}
    </div>
  )
}
function Replay({ url, report }) {
  effect(() => () => blockPlayback(false), [])
  const [bar, position] = state(null)
  return (
    <div>
      <audio
        controls
        onPlay={() => blockPlayback(true)}
        onPause={() => blockPlayback(false)}
        src={url}
        onTimeUpdate={(e) => {
          const time = report.date + e.target.currentTime * 1000
          position(
            report.events.findLast((n) => (n.capture || n.received) <= time)
              ?.bar,
          )
        }}
      />
      <p>{bar ? '回放位置 · 第 ' + bar + ' 小节' : '准备回放'}</p>
    </div>
  )
}
function Free({ status }) {
  const [notes, update] = state([]),
    [vol, meter] = state()
  useBus('clear', () => {
    meter(null)
    update([])
  })
  useBus('meter', (v) => meter(v.rms))
  useBus('input', (n) => {
    if (n.m && !n.off) update((list) => [n, ...list].slice(0, 12))
  })
  return (
    <div className="panel">
      <h2>{status?.label || '请连接输入设备'}</h2>
      <p>{db(vol)}</p>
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
