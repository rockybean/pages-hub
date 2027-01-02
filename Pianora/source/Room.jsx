import React, { useEffect, useState, useRef } from 'react'
import { hz, name } from './pitch'
import { bus, disconnect } from './audio'
import { Icon } from './art'
import { get, set, del, localKey } from './storage'
import Keys from './Keys'
import { works } from './score'
import { Pulse } from './Pulse'
import { Recorder, Archive } from './Takes'

export function StorageSize() {
  const [size, show] = useState('正在查询…')
  useEffect(() => {
    navigator.storage?.estimate
      ? navigator.storage
          .estimate()
          .then((s) =>
            show(
              '本站已用 ' +
                (s.usage / 1048576).toFixed(2) +
                ' MB · 可用配额 ' +
                (s.quota / 1048576).toFixed(0) +
                ' MB',
            ),
          )
          .catch(() => show('未取得存储用量'))
      : show('浏览器未提供存储用量')
  }, [])
  return <small>{size}（含同域其他页面）</small>
}
export function KeySettings({ cfg, save }) {
  return (
    <div className="rTools">
      <label>
        三角钢琴音色
        <select
          value={cfg.tone || '音乐会'}
          onChange={(e) => save({ ...cfg, tone: e.target.value })}
        >
          {['音乐会', '温暖', '柔和'].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      <label>
        显示范围
        <select
          value={cfg.span || '智能'}
          onChange={(e) => save({ ...cfg, span: e.target.value })}
        >
          {['智能', '两组', '三组', '四组', '88 键'].map((v) => (
            <option value={v} key={v}>
              {v.includes('组') ? v[0] + '个八度' : v}
            </option>
          ))}
        </select>
      </label>
      <label>
        琴键音名
        <input
          type="checkbox"
          checked={cfg.names !== false}
          onChange={(e) => save({ ...cfg, names: e.target.checked })}
        />
      </label>
      <label>
        触键力度
        <input
          aria-label="触键力度"
          type="range"
          min="10"
          max="100"
          value={(cfg.velocity ?? 0.68) * 100}
          onChange={(e) => save({ ...cfg, velocity: e.target.value / 100 })}
        />
      </label>
    </div>
  )
}
function useSignal(status) {
  const [note, show] = useState(null),
    [lit, light] = useState([])
  useEffect(() => {
    show(null)
    light([])
    let previous = [],
      timer,
      mtime = 0
    function input({ detail: e }) {
      if (e.source === 'screen' || !e.m) return
      if (e.off) {
        light((a) => a.filter((n) => n !== e.m))
        return
      }
      if (e.state === 'confirmed') light((a) => [...new Set([...a, e.m])])
      if (e.source !== 'mic') return
      const now = performance.now()
      if (
        e.state !== 'confirmed' ||
        !Number.isFinite(e.cents) ||
        previous.at(-1)?.m !== e.m
      )
        previous = []
      if (e.state === 'confirmed') previous = [...previous.slice(-3), e]
      const stable =
        previous.length > 1 &&
        previous.every((n) => Math.abs(n.cents - e.cents) < 6)
      show({ ...e, stable })
      clearTimeout(timer)
      timer = setTimeout(() => show(null), 3600)
    }
    function meter({ detail: d }) {
      if (performance.now() - mtime > 65) {
        light(d.active)
        mtime = performance.now()
      }
    }
    bus.addEventListener('input', input)
    bus.addEventListener('meter', meter)
    return () => {
      bus.removeEventListener('input', input)
      bus.removeEventListener('meter', meter)
      clearTimeout(timer)
    }
  }, [status])
  return { note, lit }
}
function Tuner({ status, link, cfg }) {
  const { note, lit } = useSignal(status),
    ok =
      note?.state === 'confirmed' &&
      Number.isFinite(note.cents) &&
      lit.length <= 1
  const cents = ok ? note.cents : 0
  return (
    <div className="dial108">
      <h2>音高检测</h2>
      <svg viewBox="0 0 320 168">
        <path d="M29 129A135 135 0 0 1 291 129" fill="none" stroke="#b29a70" />
        {Array.from({ length: 21 }, (_, i) => (
          <path
            key={i}
            transform={'rotate(' + (i - 10) * 7 + ' 160 162)'}
            d={'M160 30V' + (i % 5 ? 38 : 48)}
            stroke={i === 10 ? '#365b4c' : '#a28e6d'}
            strokeWidth={i % 5 ? 1 : 2}
          />
        ))}
        <path
          style={{
            transform:
              'rotate(' + Math.max(-70, Math.min(70, cents * 1.4)) + 'deg)',
            transformOrigin: '160px 162px',
            transition: 'transform .18s',
          }}
          d="M157 162L160 37 163 162Z"
          fill={ok ? '#365b4c' : '#d8cfbc'}
        />
        <circle cx="160" cy="162" r="6" fill="#b29a70" />
        <text x="27" y="153">
          偏低
        </text>
        <text x="257" y="153">
          偏高
        </text>
      </svg>
      <div className="pulseNum">{ok ? name(note.m) : '—'}</div>
      <p>
        {ok
          ? (note.m < 48 ? '低音' : note.m > 72 ? '高音' : '中音') +
            '区 · ' +
            (Math.abs(cents) < 5 ? '接近基准' : cents < 0 ? '偏低' : '偏高') +
            ' · ' +
            (note.stable ? '连续起音稳定' : '再弹一次检查稳定性')
          : status
            ? '尚未确认，请单独弹一个音'
            : '请启用麦克风'}
      </p>
      <button
        className="primary"
        onClick={() =>
          status
            ? disconnect()
            : link({ ...cfg, type: cfg.type === 3 ? 1 : cfg.type })
        }
      >
        {status ? '停止检测' : '启用麦克风'}
      </button>
      <details>
        <summary>专业读数</summary>A4 = {cfg.a} Hz　
        {ok
          ? (hz(note.m, cfg.a) * 2 ** (cents / 1200)).toFixed(2) +
            ' Hz · ' +
            cents.toFixed(1) +
            ' 音分'
          : '等待可靠起音'}
      </details>
      <p>
        读数来自最近一次起音。琴弦泛音和调律会影响估计，不能代替专业调律设备与调律师。
      </p>
    </div>
  )
}
export function Recital({ go, cfg, save, link, status }) {
  const [source, choose] = useState('screen'),
    [busy, lock] = useState(false),
    [focus, expand] = useState(false),
    [hide, fold] = useState(false),
    [metro, met] = useState(false),
    root = useRef()
  const { lit } = useSignal(status)
  const ready =
    source === 'screen' ||
    (source === 'mic' ? !!status?.rate : status?.engine === 'Web MIDI')
  useEffect(() => {
    const sync = () => {
      if (!document.fullscreenElement) {
        expand(false)
        fold(false)
      }
    }
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const back = () => {
    if (document.fullscreenElement) document.exitFullscreen()
    go('自由练习')
  }
  return (
    <div ref={root} className={'recital room108 ' + (focus ? 'immersed' : '')}>
      <div className="rTools">
        {!hide && (
          <>
            <button onClick={back}>
              <Icon i="back" />
              自由练习
            </button>
            <select
              aria-label="输入方式"
              disabled={busy}
              value={source}
              onChange={(e) => {
                disconnect()
                choose(e.target.value)
              }}
            >
              <option value="screen">屏幕钢琴</option>
              <option value="mic">麦克风</option>
              <option value="midi">MIDI</option>
            </select>
            {source !== 'screen' && (
              <button
                disabled={busy}
                onClick={() =>
                  ready
                    ? disconnect()
                    : link({
                        ...cfg,
                        type:
                          source === 'midi' ? 3 : cfg.type === 3 ? 1 : cfg.type,
                        device:
                          (source === 'midi') !== (cfg.type === 3)
                            ? undefined
                            : cfg.device,
                      })
                }
              >
                {ready ? '断开设备' : '连接设备'}
              </button>
            )}
            <button onClick={() => met(!metro)} className={metro ? 'on' : ''}>
              <Icon i="metro" />
              节拍器
            </button>
            <button
              onClick={() => {
                if (focus) {
                  if (document.fullscreenElement) document.exitFullscreen()
                  expand(false)
                } else {
                  expand(true)
                  root.current.requestFullscreen?.().catch(() => {})
                }
              }}
            >
              <Icon i="full" />
              {focus ? '退出沉浸' : '沉浸演奏'}
            </button>
          </>
        )}
        {focus && (
          <button onClick={() => fold(!hide)}>
            {hide ? '显示控制' : '隐藏控制'}
          </button>
        )}
      </div>
      {!hide && source === 'screen' && <KeySettings {...{ cfg, save }} />}
      {metro && <Pulse {...{ cfg, save }} compact />}
      <div hidden={hide && !busy}>
        <Recorder {...{ source, ready, cfg, lock }} />
      </div>
      {source !== 'screen' && (
        <p>
          {status?.label || '尚未连接'}　{lit.map(name).join('　')}
        </p>
      )}
      <Keys
        key={source}
        play={source === 'screen'}
        guide={source !== 'screen'}
        lit={lit}
        labels={cfg.names}
        typing={cfg.typing}
        tone={cfg.tone}
        velocity={cfg.velocity}
        volume={cfg.master === 0 ? 0 : cfg.volume}
        size={cfg.span}
        change={(span) => save({ ...cfg, span })}
      />
      {!focus && (
        <p>
          拖动上方小键盘切换音区。屏幕与 MIDI
          录制音符事件，麦克风录制原声。离开或切到后台会结束录音。
        </p>
      )}
    </div>
  )
}
export function Room(props) {
  const { go, extra, add, open, importButton, recent, last, music } = props
  const [tab, switchTo] = useState(props.tab || ''),
    [message, note] = useState('')
  function pick(v) {
    disconnect()
    music.stop()
    switchTo(v)
    window.scrollTo(0, 0)
  }
  async function edit(w, remove) {
    try {
      if (remove) {
        if (!confirm('删除此乐谱？历史练习报告会保留。')) return
        await del('work:' + w.id)
        localStorage.removeItem(localKey('pdf:' + w.id))
      } else await set('work:' + w.id, w)
      add(extra.flatMap((o) => (o.id === w.id ? (remove ? [] : [w]) : [o])))
    } catch (e) {
      note(e.message)
    }
  }
  return (
    <div className="room108">
      <div className="line">
        <h1>
          {tab ? (
            <button onClick={() => pick('')}>
              <Icon i="back" />
              自由琴房
            </button>
          ) : (
            '自由琴房'
          )}
        </h1>
        {(!tab || tab === '我的乐谱') && importButton}
      </div>
      {!tab && (
        <>
          <div className="instruments">
            {[
              ['屏幕钢琴 · 自由弹奏', 'keys'],
              ['我的乐谱', 'book'],
              ['演奏录音', 'history'],
              ['专业节拍器', 'metro'],
              ['音高检测', 'mic'],
            ].map(([t, i], j) => (
              <button key={t} onClick={() => (j ? pick(t) : go('屏幕演奏'))}>
                <Icon i={i} />
                {t}
              </button>
            ))}
          </div>
          <button className="entry" onClick={() => go('自由演奏')}>
            <Icon i="mic" />
            无乐谱自由演奏分析
            <Icon i="arrow" />
          </button>
          {recent && (
            <button className="entry" onClick={() => open(recent, last)}>
              最近练习　{recent.title} · 第 {last.bar} 小节
              <Icon i="arrow" />
            </button>
          )}
        </>
      )}
      {tab === '专业节拍器' ? (
        <Pulse {...props} />
      ) : tab === '音高检测' ? (
        <Tuner {...props} />
      ) : tab === '演奏录音' ? (
        <Archive {...props} />
      ) : (
        <>
          <h3>{tab || '按谱练习'}</h3>
          {tab && (
            <>
              <StorageSize />
              {!extra.length && (
                <p>尚未导入乐谱。支持 MusicXML、MXL、MIDI 与 PDF。</p>
              )}
            </>
          )}
          {message}
          {[...extra, ...(tab ? [] : works)].map((w) => (
            <div className="clip108" key={w.id}>
              <div className="rTools">
                <strong className="clipTitle">{w.title}</strong>
                {w.midi && (
                  <select
                    aria-label="音轨"
                    value={w.track ?? -1}
                    onChange={(e) => edit({ ...w, track: +e.target.value })}
                  >
                    <option value="-1">全部音轨</option>
                    {w.midi.tracks.map((t, i) =>
                      t.notes.length ? (
                        <option key={i} value={i}>
                          {i + 1} · {t.name || '钢琴'}
                        </option>
                      ) : null,
                    )}
                  </select>
                )}
                {w.pdf && (
                  <button
                    aria-label="收藏"
                    className={w.star ? 'on' : ''}
                    onClick={() => edit({ ...w, star: !w.star })}
                  >
                    <Icon i="heart" />
                  </button>
                )}
                {extra.includes(w) && (
                  <button onClick={() => edit(w, true)}>删除乐谱</button>
                )}
                <button className="outlined" onClick={() => open(w)}>
                  {w.pdf ? '阅读' : '打开'}
                </button>
              </div>
              {w.notice && <small>{w.notice}</small>}
            </div>
          ))}
        </>
      )}
    </div>
  )
}
