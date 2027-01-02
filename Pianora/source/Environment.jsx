import React from 'react'
import { Icon } from './art'
const db = (n) => (n > 0 ? (20 * Math.log10(n)).toFixed(1) + ' dBFS' : '—')
export function Wave({ level }) {
  const a = level?.wave
  return (
    <svg className="signal110" aria-label="麦克风输入波形" viewBox="0 0 192 24">
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        points={a
          ?.map((x, i) => [i * 4 + 2, 12 - 11 * Math.tanh(x * 28)].join(','))
          .join(' ')}
      />
    </svg>
  )
}
export function Environment({
  status,
  survey,
  error,
  level,
  signal,
  devices,
  busy,
  start,
  device,
  begin,
  manual,
}) {
  const { state, n, rate, spread, noise, quality, bands } = survey
  const done = state === 'complete' && status,
    failed = error || state === 'error'
  const [inspecting, inspect] = React.useState(false)
  const proceed = React.useRef()
  proceed.current = begin
  React.useEffect(() => {
    if (!done || failed || inspecting || manual) return
    const timer = setTimeout(() => {
      if (!document.hidden && !document.querySelector('.detect details[open]'))
        proceed.current(true)
    }, 3200)
    return () => clearTimeout(timer)
  }, [!!done, !!failed, inspecting, manual])
  const title = failed
    ? '检查麦克风'
    : done
      ? '环境检测完成'
      : {
          idle: '连接你的钢琴',
          permission: '等待麦克风授权',
          init: '正在初始化声音输入',
          connected: '麦克风已连接',
          collect: '正在检测周围声音',
          analysis: '正在分析底噪',
        }[state] || '等待输入'
  const live = !failed && !done && state === 'collect'
  const gain = status?.settings?.autoGainControl
  return (
    <>
      <div
        className={'roomMic ' + (done ? 'heard' : '')}
        style={{
          '--voice': live ? Math.min(1, Math.sqrt(level?.rms || 0) * 5) : 0,
        }}
      >
        <i />
        <i />
        <svg
          viewBox="0 0 100 100"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <circle cx="50" cy="50" r="48" strokeWidth=".8" />
          <rect x="36" y="19" width="28" height="45" rx="14" />
          {Array.from({ length: 5 }, (_, i) => (
            <path key={i} d={'M37 ' + (30 + 5 * i) + 'h7m12 0h7'} />
          ))}
          <path d="M28 43v7a22 22 0 0 0 44 0v-7M50 72v10m-11 0h22" />
        </svg>
        {done && (
          <b>
            <Icon i="check" size={22} />
          </b>
        )}
      </div>
      {live && <Wave level={level} />}
      <h1 role="status">{title}</h1>
      <p>
        {failed
          ? error || survey.reason
          : done
            ? quality
            : live
              ? '请保持自然安静 · 还需 ' +
                Math.ceil((2 * rate - n) / rate) +
                ' 秒'
              : busy
                ? '正在准备本地识音，请稍候。'
                : '麦克风仅用于本机识音。请自然安静两秒，无需绝对静音。'}
      </p>
      {!failed && (live || done || state === 'analysis') && (
        <progress
          className="roomMeter"
          max="1"
          value={done ? 1 : signal}
          aria-label="底噪采集进度"
        />
      )}
      <div className="roomNext">
        {!done && ((!busy && !status) || failed) && (
          <button
            className="primary"
            onClick={() => start(failed ? '' : device)}
          >
            <Icon i="mic" />
            {failed ? '重新检测' : '启用麦克风'}
          </button>
        )}
        {done && (
          <>
            <button className="primary" onClick={() => begin(true)}>
              继续音高校准 <Icon i="arrow" />
            </button>
            <button onClick={() => start(status.device)}>重新检测</button>
          </>
        )}
      </div>
      {(status || devices.length > 0) && (
        <details
          className="roomInfo"
          onToggle={(e) => inspect(e.currentTarget.open)}
        >
          <summary>详细检测信息</summary>
          <dl className="roomData">
            {Object.entries({
              输入音量: db(level?.rms),
              环境底噪: db(noise),
              采样率: status ? status.rate + ' Hz' : '—',
              有效时长: n && rate ? (n / rate).toFixed(2) + ' 秒' : '—',
              输入稳定性: done
                ? (spread < 6 ? '平稳' : '有波动') +
                  ' · ' +
                  spread.toFixed(1) +
                  ' dB'
                : '—',
              自动增益: gain == null ? '设备未报告' : gain ? '开启' : '关闭',
              音频设备: status?.label || '未连接',
              ...(done
                ? {
                    '低频 / 中低频': bands.slice(0, 2).map(db).join(' / '),
                    '中高频 / 高频': bands.slice(2).map(db).join(' / '),
                  }
                : {}),
            }).map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          {devices.length > 0 && (
            <label>
              更换输入设备{' '}
              <select
                aria-label="输入设备"
                value={status?.device || ''}
                onChange={(e) => start(e.target.value)}
              >
                {!status && <option value="">请选择</option>}
                {devices.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name || '默认麦克风'}
                  </option>
                ))}
              </select>
            </label>
          )}
        </details>
      )}
    </>
  )
}
