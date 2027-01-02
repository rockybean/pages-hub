// One output graph per context. The limiter is memoryless: no compressor
// release tail can turn down the next quiet note after a loud attack.
let bus,
  levels = {},
  ducked = false
const curve = (v) => Math.min(1, Math.max(0, v ?? 1)) ** 1.35
export const speechLevel = (cfg) => curve(cfg.master) * curve(cfg.voiceVol)
const names = {
  piano: 'volume',
  music: 'musicVol',
  tick: 'tick',
  ui: 'uiVol',
  master: 'master',
}
function scale(k) {
  return (
    curve(levels[names[k]]) *
    (ducked && ['piano', 'music'].includes(k) ? 0.18 : 1)
  )
}
function update(k) {
  if (!bus) return
  const g = bus[k].gain,
    t = bus.master.context.currentTime
  g.cancelScheduledValues(t)
  g.setValueAtTime(g.value, t)
  g.linearRampToValueAtTime(scale(k), t + 0.012)
}
export function configureAudio(cfg) {
  const prev = levels
  levels = { ...prev, ...cfg }
  for (const [k, key] of Object.entries(names))
    if (prev[key] !== levels[key]) update(k)
}
export function duck(value) {
  ducked = value
  update('piano')
  update('music')
}
export function channel(ac, k) {
  if (!bus || bus.master.context !== ac) {
    const limit = ac.createWaveShaper(),
      meter = ac.createAnalyser()
    limit.curve = Float32Array.from({ length: 8193 }, (_, i) => {
      const x = i / 4096 - 1,
        y = Math.abs(x)
      return y < 0.54
        ? x
        : Math.sign(x) * (0.54 + 0.29 * Math.tanh((y - 0.54) / 0.29))
    })
    limit.oversample = '2x'
    meter.fftSize = 8192
    bus = { meter, snapshot: new Float32Array(meter.fftSize) }
    for (const key of Object.keys(names)) {
      bus[key] = ac.createGain()
      bus[key].gain.value = scale(key)
    }
    for (const key of ['music', 'piano', 'tick', 'ui'])
      bus[key].connect(bus.master)
    bus.master.connect(limit).connect(meter).connect(ac.destination)
  }
  return bus[k]
}
export function measure() {
  if (!bus) return null
  const { meter, snapshot } = bus
  meter.getFloatTimeDomainData(snapshot)
  let peak = 0,
    power = 0
  for (const x of snapshot) {
    peak = Math.max(peak, Math.abs(x))
    power += x * x
  }
  const db = (x) => (x ? (20 * Math.log10(x)).toFixed(1) : '−∞')
  return {
    state: meter.context.state,
    rate: meter.context.sampleRate,
    peak: db(peak),
    rms: db(Math.sqrt(power / snapshot.length)),
    gains: Object.keys(names).map((k) => bus[k].gain.value.toFixed(2)),
  }
}
// Fixed trims from EBU R128 renders. No per-chord gain or auto-normalization.
const trims = {
  star: 7,
  ode: 4.7,
  bach: 4.2,
  elise: 4.4,
  minuet: 6.3,
  farmer: 2.1,
  arabesque: 2.1,
  minor: 5,
  melody: 6.3,
  candour: 4,
  rain: 6,
  leaf: 3.8,
  dream: 5.8,
  sonata: 3,
  turca: 3,
  moonlight: 7.4,
}
// Partial compensation of the measured first 500 ms falloff, never per-key
// normalization. Keep softer strikes and the natural loss of treble sustain.
export function registerTrim(m) {
  return Math.max(0, Math.min(5, (m - 72) * 0.14))
}
export function voiceGain({ m = 60, vel = 0.65, work }, music) {
  const trim = (music ? (trims[work] ?? 2) : 9.6) + registerTrim(m)
  return (
    Math.sqrt(vel) *
    (vel > 0.81 ? 0.61 : vel < 0.47 ? 0.87 : 0.72) *
    10 ** (trim / 20)
  )
}
