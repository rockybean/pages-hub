import * as tf from '@tensorflow/tfjs'
import { setWasmPaths } from '@tensorflow/tfjs-backend-wasm'
import {
  BasicPitch,
  outputToNotesPoly,
  noteFramesToTime,
} from '@spotify/basic-pitch'
import { OnsetsAndFrames } from '@magenta/music/es6/transcription.js'
window.run = async (kind, backend = 'wasm') => {
  setWasmPaths('/node_modules/@tensorflow/tfjs-backend-wasm/dist/')
  await tf.setBackend(backend)
  await tf.ready()
  const bp = kind === 'bp'
  const model = bp
    ? new BasicPitch('/node_modules/@spotify/basic-pitch/model/model.json')
    : new OnsetsAndFrames('/mag')
  if (bp) await model.model
  else await model.initialize()
  const rows = (await (await fetch('/pcm/cases.json')).json()).filter(
      (r) => r.compare,
    ),
    results = []
  for (const row of [rows[0], ...rows]) {
    const rate = bp ? 22050 : 16000
    const samples = new Float32Array(
      await (await fetch('/pcm/' + row.id + '.' + rate)).arrayBuffer(),
    )
    let hits = []
    const t = performance.now()
    tf.engine().startScope()
    if (bp) {
      let f = [],
        o = []
      await model.evaluateModel(
        samples,
        (x, y) => {
          f.push(...x)
          o.push(...y)
        },
        () => {},
      )
      hits = noteFramesToTime(outputToNotesPoly(f, o)).map((n) => [
        n.pitchMidi,
        Math.round(n.startTimeSeconds * 1000),
      ])
    } else {
      const a = new AudioBuffer({ length: samples.length, sampleRate: 16000 })
      a.copyToChannel(samples, 0)
      hits = (await model.transcribeFromAudioBuffer(a)).notes.map((n) => [
        n.pitch,
        Math.round(n.startTime * 1000),
      ])
    }
    const ms = performance.now() - t,
      bytes = tf.memory().numBytes
    tf.engine().endScope()
    results.push({
      id: row.id,
      hits,
      ms,
      bytes,
      backend,
      heap: performance.memory?.usedJSHeapSize,
    })
    if (results.length % 10 === 1) console.log(JSON.stringify(results.at(-1)))
  }
  return results.slice(1)
}
