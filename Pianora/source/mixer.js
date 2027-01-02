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
  return curve(levels[names[k]]) * (ducked && k === 'music' ? 0.25 : 1)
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
// Fixed per-performance trim in dB, derived from validation/v106/before.json.
const trims = {
  star: 5.6,
  ode: 3.8,
  bach: 3.1,
  elise: 3.3,
  minuet: 5.1,
  farmer: 1.4,
  arabesque: 1.5,
  moonlight: 4.6,
}
export function voiceGain({ vel = 0.65, work }, music) {
  return (
    Math.sqrt(vel) *
    (vel > 0.81 ? 0.61 : vel < 0.47 ? 0.87 : 0.72) *
    10 ** ((music ? (trims[work] ?? 0) : 6.5) / 20)
  )
}
