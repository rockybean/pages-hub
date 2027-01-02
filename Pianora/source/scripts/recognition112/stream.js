// Compare sustained processing with no resets or gaps across clip boundaries.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const { Detector } = await import(process.env.BASE || '../../dsp.js')
const clips = fs.readdirSync(process.argv[2]).filter(n => n.endsWith('.raw')).sort().slice(0, 80)
const data = Buffer.concat(clips.map(n => fs.readFileSync(process.argv[2] + '/' + n)))
const x = new Float32Array(data.buffer, data.byteOffset, Math.floor(data.byteLength / 2048) * 512)
const d = new Detector(44100), costs = [], memory = []
let onsets = 0
const start = performance.now()
for (let i = 0; i < 44100 * 180; i += 512) {
  const j = i % x.length
  const before = performance.now()
  const f = d.feed(x.subarray(j, j + 512), (i + 512) / 44100)
  costs.push(performance.now() - before)
  if (i % (512 * 500) === 0) memory.push(process.memoryUsage().rss)
  for (const e of f?.events || []) {
    assert(Number.isFinite(e.t) && e.m >= 21 && e.m <= 108)
    if (!e.off) onsets++
  }
}
const elapsed = performance.now() - start
costs.sort((a,b) => a-b)
fs.writeFileSync(process.argv[3], JSON.stringify({elapsed, memory, blocks:costs.length, overBudget:costs.filter(t=>t>512000/44100).length, p95:costs[Math.floor(costs.length*.95)],onsets}))
