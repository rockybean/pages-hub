import { log, engineName } from './engine/diagnosticLog.js'
import { channel as route, configureAudio, voiceGain } from './mixer.js'
import { name, nearest } from './pitch.js'
export { configureAudio, name }
export const monitoring = () => !!worker
let waiting,
  watchdog,
  ctx,
  stream,
  worker,
  node,
  midi,
  port,
  inputs = new Map(),
  epoch = 0
export const bus = new EventTarget()
const ids = new Map()
let serial = 0
export function emit(type, detail) {
  if (type === 'clear') ids.clear()
  if (type === 'input') {
    const k =
      detail.source +
      ':' +
      (detail.channel ?? 0) +
      ':' +
      detail.m +
      ':' +
      detail.t
    const id =
      detail.id || ids.get(k) || Date.now().toString(36) + '-' + ++serial
    if (detail.off) ids.delete(k)
    else if (
      detail.m != null &&
      (!detail.state || detail.state === 'confirmed')
    )
      ids.set(k, id)
    if (ids.size > 512) ids.delete(ids.keys().next().value)
    detail = {
      name: detail.m == null ? undefined : name(detail.m),
      end: null,
      duration: null,
      ...detail,
      id,
      state: detail.off ? 'ended' : detail.state || 'confirmed',
    }
  }
  bus.dispatchEvent(new CustomEvent(type, { detail }))
}
// Safari can keep the low-volume recording route after getUserMedia.
// Release it only after stopping our capture tracks. No system volume writes.
let sessionWarning = ''
export function sessionInfo() {
  return sessionWarning || navigator.audioSession?.type || '浏览器自动管理'
}
function audioRoute(type) {
  try {
    const session = navigator.audioSession
    if (session && session.type !== type) session.type = type
    sessionWarning = ''
  } catch {
    sessionWarning = '音频路由切换受限，请检查系统输出设备'
  }
}
export function context() {
  if (!ctx || ctx.state === 'closed') {
    if (!stream) audioRoute('playback')
    ctx = new AudioContext({ latencyHint: 'interactive' })
    ctx.onstatechange = () => {
      if (ctx.state !== 'running') disconnect('设备连接中断')
    }
  }
  if (ctx.state === 'suspended' || ctx.state === 'interrupted')
    ctx.resume().catch(() => {})
  return ctx
}
let muteUntil = 0,
  phase = '未连接'
export const currentPhase = () => phase
function setPhase(text) {
  phase = text
  emit('phase', text)
}
const inhibitors = new Set()
export function blockPlayback(value, owner = 'studio') {
  if (value) inhibitors.add(owner)
  else if (!inhibitors.delete(owner)) return
  if (!worker) return
  const active = inhibitors.size > 0
  muteUntil = active ? Infinity : ctx.currentTime + 0.32
  worker.postMessage({ reset: true, until: muteUntil })
  emit('clear')
  setPhase(active ? '播放期间暂停监听' : '等待新输入')
}
export function tune(a) {
  worker?.postMessage({ tune: a })
}
export function disconnect(reason = '未连接') {
  waiting?.(false)
  waiting = null
  setPhase(reason)
  emit('clear')
  muteUntil = 0
  clearInterval(watchdog)
  epoch++
  stream?.getTracks().forEach((t) => t.stop())
  if (ctx) audioRoute('playback')
  node?.disconnect()
  worker?.terminate()
  if (port) port.onmidimessage = null
  if (midi) midi.onstatechange = null
  port = stream = worker = node = null
  inputs.clear()
  emit('status', null)
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    disconnect()
    silence()
  }
})
export const setNoise = (noise) => worker?.postMessage({ noise })
export async function connect(conf) {
  disconnect()
  const id = epoch
  setPhase('等待设备授权')
  if (conf.type === 3) {
    if (!navigator.requestMIDIAccess)
      throw Error(
        '当前浏览器不支持 Web MIDI。请使用支持 MIDI 的浏览器，或返回选择扬声器模式。',
      )
    const access = await navigator.requestMIDIAccess()
    if (id !== epoch) return false
    midi = access
    const list = [...midi.inputs.values()].filter(
      (p) => p.state === 'connected',
    )
    port = conf.device ? list.find((p) => p.id === conf.device) : list[0]
    if (!port) throw Error('未找到 MIDI 输入。请检查连接并重试，或改用麦克风。')
    const selected = port
    await selected.open()
    if (id !== epoch || selected !== port) {
      if (port !== selected) selected.close?.()
      return false
    }
    midi.onstatechange = () => {
      if (port?.state === 'disconnected') disconnect('设备连接中断')
    }
    port.onmidimessage = ({ data, timeStamp }) => {
      const [cmd, m, v] = data,
        c = cmd & 240,
        t = timeStamp / 1000,
        key = (cmd % 16) * 128 + m
      if (c === 176 && m === 64)
        return emit('input', { source: 'midi', pedal: v, t })
      if (m < 21 || m > 108) return
      if (c === 144 && v) {
        const previous = inputs.get(key)
        if (previous)
          emit('input', {
            ...previous,
            end: t,
            duration: t - previous.t,
            off: true,
          })
        const note = {
          m,
          source: 'midi',
          channel: cmd % 16,
          confidence: 1,
          onsetConfidence: 1,
          t,
          strength: v / 127,
          velocity: v,
          end: null,
          duration: null,
        }
        inputs.set(key, note)
        emit('input', note)
      } else if ((c === 128 || c === 144) && inputs.has(key)) {
        const o = inputs.get(key)
        inputs.delete(key)
        emit('input', { ...o, end: t, duration: t - o.t, off: true })
      }
    }
    setPhase('MIDI 监听中')
    emit('status', {
      engine: 'Web MIDI',
      label: port.name || 'MIDI',
      device: port.id,
      list: list.map((p) => [p.id, p.name]),
    })
  } else {
    if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode)
      throw Error(
        '请使用支持 AudioWorklet 的浏览器，通过 HTTPS 或 localhost 打开。',
      )
    const ac = context()
    await ac.resume()
    if (id !== epoch) return false
    audioRoute('auto')
    const s = await navigator.mediaDevices.getUserMedia({
      audio: {
        autoGainControl: false,
        noiseSuppression: false,
        echoCancellation: false,
        ...(conf.device ? { deviceId: { exact: conf.device } } : {}),
      },
    })
    if (id !== epoch) {
      s.getTracks().forEach((t) => t.stop())
      if (!stream) audioRoute('playback')
      return false
    }
    if (conf.measure) emit('survey', { state: 'init' })
    stream = s
    const track = s.getAudioTracks()[0],
      settings = track.getSettings()
    track.onended = track.onmute = () => {
      if (id === epoch) disconnect('设备连接中断')
    }
    if (!ac.loaded) {
      await ac.audioWorklet.addModule('./capture.js')
      ac.loaded = true
    }
    const list = (await navigator.mediaDevices.enumerateDevices())
      .filter((d) => d.kind === 'audioinput')
      .map((d) => [d.deviceId, d.label])
    if (id !== epoch) return false
    const firstBlock = new Promise((resolve) => {
      waiting = resolve
    })
    setPhase('识别引擎加载中')
    worker = new Worker(new URL('./worker.js', import.meta.url), {
      type: 'module',
    })
    worker.onerror = () => {
      if (id !== epoch) return
      disconnect()
      emit('failure', '音频分析线程启动失败，请刷新重试。')
    }
    const changed =
      !!conf.room &&
      (conf.room.device !== settings.deviceId ||
        conf.room.rate !== ac.sampleRate)
    worker.postMessage({
      rate: ac.sampleRate,
      a: conf.a,
      light: conf.light,
      gate: [2.6, 3.1, 3.6][conf.type],
      noise: changed ? undefined : conf.noise,
      measure: conf.measure,
      room: changed ? null : conf.room,
    })
    node = new AudioWorkletNode(ac, 'capture')
    let relayLate = 0,
      uiLate = 0,
      quietSince = null
    // Transfer the consumer end once. Audio blocks then bypass React and
    // score layout on the main thread. Older engines can fall back to relay.
    try {
      worker.postMessage({ capture: node.port }, [node.port])
    } catch {
      node.port.onmessage = ({ data }) => {
        if (id !== epoch || inhibitors.size || data.t < muteUntil) return
        if (ac.currentTime - data.t > 0.25) relayLate++
        worker.postMessage(data, [data.block.buffer])
      }
    }
    node.onprocessorerror = () => {
      if (id === epoch) disconnect('设备连接中断')
    }
    const source = ac.createMediaStreamSource(s)
    node.connect(ac.destination)
    let ready = false
    let lastInput = performance.now()
    watchdog = setInterval(() => {
      if (id !== epoch) return
      if (ac.currentTime < muteUntil) {
        lastInput = performance.now()
        return
      }
      worker.postMessage({ clockSync: ac.currentTime })
      if (performance.now() - lastInput > (ready ? 3000 : 12000)) {
        disconnect('设备连接中断')
        emit('failure', '输入数据中断，请检查音频设备并重连。')
      }
    }, 125)
    worker.onmessage = ({ data }) => {
      if (data.initialized) {
        if (id === epoch) {
          if (inhibitors.size)
            worker.postMessage({ reset: true, until: Infinity })
          source.connect(node)
        }
        return
      }
      if (id !== epoch || inhibitors.size || data.t < muteUntil) return
      if (data.survey) {
        emit('survey', data.survey)
        return
      }
      if (ac.currentTime - data.t > 0.32) uiLate++
      lastInput = performance.now()
      Object.assign(data.perf, {
        relayLate,
        uiLate,
        deliveryMs: Math.max(0, ac.currentTime - data.t) * 1000,
      })
      if (data.reset) emit('clear')
      const low = data.rms < Math.max(0.00024, data.noise * 2.5)
      quietSince = low ? (quietSince ?? data.t) : null
      const text =
        data.noise > 0.018
          ? '环境噪音过大'
          : quietSince != null && data.t - quietSince > 2
            ? '输入音量过低'
            : '正常监听'
      if (phase !== text) setPhase(text)
      if (!ready) {
        ready = true
        log.connect(track.label || '麦克风', ac.sampleRate, settings)
        waiting?.(true)
        waiting = null
        emit('status', {
          engine: engineName + (conf.light ? ' · 轻量模式' : ''),
          label: track.label || '麦克风',
          list,
          settings,
          rate: ac.sampleRate,
          changed,
          device: settings.deviceId,
        })
      }
      data.latency = data.events
        .filter((e) => !e.off)
        .map((e) => 1000 * (ac.currentTime - e.t))
        .at(0)
      log.observe(data, text)
      emit('meter', data)
      if (data.preview.length) emit('preview', data.preview)
      for (const e of data.events)
        emit('input', {
          ...e,
          audit: !e.off ? e.audit : undefined,
          done: data.done,
          capture:
            performance.timeOrigin +
            performance.now() -
            (ac.currentTime - e.t) * 1000,
        })
      // Advance the grouping clock only AFTER every event in this batch.
      emit('processed', data.watermark)
    }
    return firstBlock
  }
  return true
}
export function recorder() {
  return stream && window.MediaRecorder ? new MediaRecorder(stream) : null
}
const buffers = new Map(),
  loading = new Map(),
  voices = new Map()

const key = (n) =>
  nearest(n.m) + 'v' + (n.vel < 0.47 ? 4 : n.vel > 0.81 ? 14 : 8)
export async function loadPiano(notes, progress, activate = true) {
  const ac = context()
  // Predecode even if autoplay policies defer resume until touchend.
  if (activate) await ac.resume()
  const ids = [...new Set(notes.map(key))]
  let ready = 0
  progress?.(0, ids.length)
  await Promise.all(
    ids.map(async (id) => {
      const [m, velocity] = id.split('v').map(Number)
      if (!buffers.has(id)) {
        if (!loading.has(id))
          loading.set(
            id,
            (async () => {
              const file = encodeURIComponent(
                name(m).replace('E♭', 'Ds').replace('♯', 's'),
              )
              const res = await fetch(
                './audio/' + file + 'v' + velocity + '.mp3',
                {
                  cache: 'force-cache',
                },
              )
              if (!res.ok) throw Error('钢琴采样加载失败')
              buffers.set(id, await ac.decodeAudioData(await res.arrayBuffer()))
            })().finally(() => loading.delete(id)),
          )
        await loading.get(id)
      }
      progress?.(++ready, ids.length)
    }),
  )
}
export function silence() {
  voices.forEach((gain, v) => {
    try {
      const now = v.context.currentTime
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now)
      else gain.cancelScheduledValues(now)
      gain.linearRampToValueAtTime(0, now + 0.012)
      v.stop(now + 0.015)
    } catch {}
  })
  voices.clear()
}
export function sound(n, when, duration, trim = 1, channel, offset = 0) {
  const ac = context(),
    src = ac.createBufferSource(),
    gain = ac.createGain(),
    filter = ac.createBiquadFilter()
  const vel = n.vel ?? 0.65
  src.buffer = buffers.get(key(n))
  src.playbackRate.value = 2 ** ((n.m - nearest(n.m)) / 12)
  filter.frequency.value =
    n.tone === '柔和'
      ? Math.max(2100, 1650 + vel * 1800, 5000 * 2 ** ((n.m - 108) / 12))
      : n.tone === '温暖'
        ? 4200 + vel * 1600
        : 2500 + vel * 10500
  gain.gain.value = trim * voiceGain(n, channel === 'music')
  gain.gain.setTargetAtTime(0, when + duration, 0.085)
  src
    .connect(filter)
    .connect(gain)
    .connect(route(ac, channel || 'piano'))
  src.start(
    when,
    Math.min(src.buffer.duration, offset * src.playbackRate.value),
  )
  src.stop(when + duration + 0.55)
  voices.set(src, gain.gain)
  src.onended = () => voices.delete(src)
  return () => {
    if (!voices.has(src)) return
    if (when > ac.currentTime) {
      src.stop()
      voices.delete(src)
      return
    }
    const release = Math.max(when + 0.045, ac.currentTime)
    gain.gain.cancelScheduledValues(release)
    gain.gain.setTargetAtTime(0, release, 0.055)
    src.stop(release + 0.34)
  }
}
export function click(time, volume, accent) {
  const ac = context(),
    src = ac.createBufferSource()
  const buf = ac.createBuffer(
    1,
    Math.ceil(ac.sampleRate * 0.045),
    ac.sampleRate,
  )
  const x = buf.getChannelData(0)
  for (let i = 0; i < x.length; i++)
    x[i] =
      Math.sin((i / ac.sampleRate) * (accent ? 9300 : 6600)) *
      Math.exp((-i / ac.sampleRate) * 145) *
      0.36
  src.buffer = buf
  src.connect(route(ac, 'tick'))
  src.start(time)
}
export const toggleLight = (light) => worker?.postMessage({ light })
export function strike(m, fail, vel = 0.68, tone) {
  const n = { m, vel, tone }
  const ac = context()
  let stop,
    lift = false,
    cancelled = false
  const begin = () => {
    if (cancelled) return
    fail('')
    stop = sound(n, ac.currentTime, 24)
    if (lift) stop()
  }
  if (buffers.has(key(n))) begin()
  else
    loadPiano([n], null, false)
      .then(begin)
      .catch(() => fail('采样加载失败，请检查网络后再试。'))
  return (cancel = false) => {
    cancelled = cancel
    lift = true
    stop?.()
  }
}
