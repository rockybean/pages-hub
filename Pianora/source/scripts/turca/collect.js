import fs from 'node:fs'
import { Detector } from '../../dsp.js'
const [dir, id] = process.argv.slice(2)
const file = dir + '/mix' + id
const x = new Float32Array(fs.readFileSync(file + '.raw').buffer)
const refs = JSON.parse(fs.readFileSync(file + '.json'))
const detector = new Detector(44100)
const rows = []
detector.fusion.observe = (m, t, features) => {
  const good = refs.some(([k, u]) => k === m && Math.abs(t - u) < 0.042)
  rows.push([...features, Number(good)])
}
for (let i = 512; i <= x.length; i += 512)
  detector.feed(x.subarray(i - 512, i), i / 44100)
fs.writeFileSync(file + '-train.json', JSON.stringify(rows))
