export const name = (m) =>
  ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][m % 12] +
  (Math.floor(m / 12) - 1)
let ctx,
  stream,
  worker,
  node,
  midi,
  port,
  inputs = new Map(),
  epoch = 0
export const bus = new EventTarget()
export function emit(type, detail) {
  bus.dispatchEvent(new CustomEvent(type, { detail }))
}
export function context() {
  if (!ctx) {
    ctx = new AudioContext()
    ctx.onstatechange = () => {
      if (ctx.state !== 'running') disconnect()
    }
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}
export function disconnect() {
  epoch++
  stream?.getTracks().forEach((t) => t.stop())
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
  if (conf.type === 3) {
    if (!navigator.requestMIDIAccess)
      throw Error(
        '当前浏览器不支持 Web MIDI。请使用支持 MIDI 的浏览器，或返回选择扬声器模式。',
      )
    midi = await navigator.requestMIDIAccess()
    if (id !== epoch) return
    const list = [...midi.inputs.values()].filter(
      (p) => p.state === 'connected',
    )
    port = conf.device ? list.find((p) => p.id === conf.device) : list[0]
    if (!port) throw Error('未找到 MIDI 输入。请检查连接并重试，或改用麦克风。')
    await port.open()
    midi.onstatechange = () => {
      if (port?.state === 'disconnected') disconnect()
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
        const note = {
          m,
          source: 'midi',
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
    emit('status', {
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
      return
    }
    stream = s
    const track = s.getAudioTracks()[0],
      settings = track.getSettings()
    track.onended = track.onmute = () => {
      if (id === epoch) disconnect()
    }
    if (!ac.loaded) {
      await ac.audioWorklet.addModule('./capture.js')
      ac.loaded = true
    }
    const list = (await navigator.mediaDevices.enumerateDevices())
      .filter((d) => d.kind === 'audioinput')
      .map((d) => [d.deviceId, d.label])
    if (id !== epoch) return
    worker = new Worker(new URL('./worker.js', import.meta.url), {
      type: 'module',
    })
    worker.onerror = () => {
      disconnect()
      emit('failure', '音频分析线程启动失败，请刷新重试。')
    }
    worker.postMessage({
      rate: ac.sampleRate,
      a: conf.a,
      gate: [2.6, 3.1, 3.6][conf.type],
      noise: conf.noise,
    })
    node = new AudioWorkletNode(ac, 'capture')
    node.port.onmessage = ({ data }) =>
      worker?.postMessage(data, [data.block.buffer])
    ac.createMediaStreamSource(s).connect(node)
    node.connect(ac.destination)
    let ready = false
    worker.onmessage = ({ data }) => {
      if (!ready) {
        ready = true
        emit('status', {
          label: track.label || '麦克风',
          list,
          settings,
          rate: ac.sampleRate,
          device: settings.deviceId,
        })
      }
      emit('meter', data)
      for (const e of data.events)
        emit('input', {
          ...e,
          done: data.done,
          capture:
            performance.timeOrigin +
            performance.now() -
            (ac.currentTime - e.t) * 1000,
        })
    }
  }
}
export function recorder() {
  return stream && window.MediaRecorder ? new MediaRecorder(stream) : null
}
const buffers = new Map(),
  voices = new Set()
const nearest = (m) => Math.round(m / 3) * 3
const key = (n) =>
  nearest(n.m) + 'v' + (n.vel < 0.47 ? 4 : n.vel > 0.81 ? 14 : 8)
export async function loadPiano(notes) {
  const ac = context()
  await ac.resume()
  await Promise.all(
    [...new Set(notes.map(key))].map(async (id) => {
      const [m, velocity] = id.split('v').map(Number)
      if (!buffers.has(id)) {
        const file = encodeURIComponent(
          name(m).replace('E♭', 'Ds').replace('♯', 's'),
        )
        const res = await fetch('./audio/' + file + 'v' + velocity + '.mp3', {
          cache: 'force-cache',
        })
        if (!res.ok) throw Error('钢琴采样加载失败')
        buffers.set(id, await ac.decodeAudioData(await res.arrayBuffer()))
      }
    }),
  )
}
export function silence() {
  voices.forEach((v) => {
    try {
      v.stop()
    } catch {}
  })
  voices.clear()
}
export function sound(n, when, duration, volume) {
  const ac = context(),
    src = ac.createBufferSource(),
    gain = ac.createGain(),
    filter = ac.createBiquadFilter()
  const vel = n.vel ?? 0.65
  src.buffer = buffers.get(key(n))
  src.playbackRate.value = 2 ** ((n.m - nearest(n.m)) / 12)
  filter.frequency.value = 2500 + vel * 10500
  gain.gain.value =
    volume * Math.sqrt(vel) * (vel > 0.81 ? 0.61 : vel < 0.47 ? 0.87 : 0.72)
  gain.gain.setTargetAtTime(0.00001, when + duration, 0.085)
  src.connect(filter).connect(gain).connect(ac.destination)
  src.start(when)
  src.stop(when + duration + 0.55)
  voices.add(src)
  src.onended = () => voices.delete(src)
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
      volume *
      0.36
  src.buffer = buf
  src.connect(ac.destination)
  src.start(time)
}
