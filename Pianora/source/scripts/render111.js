// Render the same Vite modules as the application. No score or audio goes to a server.
import { chromium } from 'playwright'
import fs from 'node:fs'
const [mode = 'output', url = 'http://127.0.0.1:8960/'] = process.argv.slice(2)
const b = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
import { createServer } from 'node:http'
let parts = []
const server = createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', new URL(url).origin)
  if (req.headers.origin !== new URL(url).origin || req.method !== 'POST') {
    res.writeHead(403)
    res.end()
    return
  }
  req.on('data', (d) => parts.push(d))
  req.on('end', () => res.end())
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const results = {}
try {
  for (const id of (
    process.env.ITEMS ||
    'star ode bach elise minuet farmer arabesque moonlight minor melody candour rain turca leaf dream sonata'
  ).split(' ')) {
    const p = await b.newPage()
    await p.goto(url + 'mark.svg')
    const meta = await p.evaluate(
      async ({ id, url }) => {
        window.__PIANORA__ = await (await fetch(url + 'version.json')).json()
        const { score, works } = await import(url + 'score.js')
        const w = works.find((w) => w.id === id)
        let notes,
          secs = 2
        if (w) {
          const data = await score(w, 1100, { zoom: 1, spacing: 10 })
          const { timeline, duration } = await import(url + 'timeline.js')
          notes = timeline(data, w)
          secs = duration(w)
        } else
          notes = [60, 64, 67, 72, 48, 55, 76, 79, 40, 43]
            .slice(0, +id.slice(1))
            .map((m) => ({ m, vel: 0.68, t: 0, len: 1.1, ring: 0 }))
        window.AudioContext = class extends OfflineAudioContext {
          constructor() {
            super(2, Math.ceil((secs + 0.6) * 44100), 44100)
          }
          resume() {
            return Promise.resolve()
          }
        }
        const audio = await import(url + 'audio.js?offline')
        const ac = audio.context()
        audio.configureAudio?.({ volume: 1, musicVol: 1, master: 1 })
        audio.musicLevel?.(1)
        await audio.loadPiano(notes, null, false)
        // Schedule in batches, keeping the online player's graph small.
        // suspend() is quantised, so pre-schedule 100 ms across boundaries.
        const queue = notes.slice().sort((a, b) => a.t - b.t)
        let j = 0
        function batch(t) {
          while (j < queue.length && queue[j].t < t + 5.1) {
            const n = queue[j++]
            audio.sound(n, n.t, Math.max(n.len, n.ring), 1, w ? 'music' : null)
          }
        }
        batch(0)
        const waits = []
        for (let i = 5; i < secs; i += 5) waits.push([i, ac.suspend(i)])
        const rendering = ac.startRendering()
        for (const [i, wait] of waits) {
          await wait
          batch(i)
          await OfflineAudioContext.prototype.resume.call(ac)
        }
        const out = await rendering
        const l = out.getChannelData(0),
          r = out.getChannelData(1)
        const mix = new Float32Array(l.length * 2)
        window.bytes = new Uint8Array(mix.buffer)
        let peak = 0,
          stereo = false
        for (let i = 0; i < l.length; i++) {
          mix[i * 2] = l[i]
          mix[i * 2 + 1] = r[i]
          peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]))
          if (l[i] !== r[i]) stereo = true
        }
        return { samples: l.length, peak, notes: notes.length }
      },
      { id, url },
    )
    parts = []
    await p.evaluate(async (port) => {
      for (let i = 0; i < bytes.length; i += 524288) {
        const res = await fetch('http://127.0.0.1:' + port, {
          method: 'POST',
          body: window.bytes.subarray(i, i + 524288),
        })
        if (!res.ok) throw Error(res.status)
      }
    }, server.address().port)
    const pcm = Buffer.concat(parts)
    if (pcm.length !== meta.samples * 8) throw Error('Incomplete capture')
    await p.close()
    const path = 'public/concert/' + id + '.mp3'
    const { execFileSync } = await import('node:child_process')
    execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'f32le',
        '-ar',
        '44100',
        '-ac',
        '2',
        '-i',
        'pipe:0',
        '-c:a',
        'libmp3lame',
        '-b:a',
        '192k',
        '-metadata',
        'album=琴序 Pianora',
        '-metadata',
        'comment=Salamander Grand Piano V3, Alexander Holm CC BY 3.0. Credits: https://github.com/rockybean/pages-hub/blob/v1.1.1/Pianora/source/THIRD_PARTY.md',
        path,
      ],
      { input: pcm },
    )
    const sharp = (await import('sharp')).default
    await sharp('public/covers/' + id + '.svg', { density: 200 })
      .resize(512, 512, { fit: 'contain', background: '#f4efe4' })
      .png()
      .toFile('public/concert/' + id + '.png')
    const r = await import('node:child_process').then(({ spawnSync }) =>
      spawnSync(
        'ffmpeg',
        [
          '-hide_banner',
          '-nostats',
          '-i',
          path,
          '-af',
          'ebur128=peak=true:framelog=verbose',
          '-f',
          'null',
          '-',
        ],
        {},
      )
        .stderr.toString()
        .split('Summary:')
        .at(-1),
    )
    const result = {
      ...meta,
      lufs: +r.match(/I:\s+([-\d.]+)/)[1],
      truePeak: +r.match(/Peak:\s+([-\d.]+)/)[1],
      lra: +r.match(/LRA:\s+([-\d.]+)/)[1],
    }
    if (!result.peak || result.truePeak >= 0)
      throw Error(JSON.stringify(result))
    results[id] = result
    console.log(id, result.lufs, result.truePeak)
    fs.writeFileSync(
      'validation/v111/' + mode + '.json',
      JSON.stringify(results, null, 2),
    )
  }
} finally {
  server.close()
  await b.close()
}
