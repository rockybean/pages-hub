// Exercise the real group window, matcher and tempo estimator. Reference
// positions are used only after each decision, never as a cursor reset.
import fs from 'node:fs'
const {
  groups,
  confirmed,
  groupWindow,
  follow,
  practiceVerdict,
  estimatePeriod,
} = await import(process.env.MATCH || '../../match.js')
const [dir, label, out] = process.argv.slice(2)
const notes = JSON.parse(fs.readFileSync(dir + '/notes.json'))
let scores = {}
for (const name of [
  '60',
  '90',
  '120',
  '150',
  '180',
  'right81',
  'variable',
  'tail',
]) {
  const file = dir + '/' + label + '-' + name + '.json'
  if (!fs.existsSync(file)) continue
  const { hits } = JSON.parse(fs.readFileSync(file))
  const seq = groups(notes.filter((n) => name !== 'right81' || n.right))
  const bpm = Number(name) || (name === 'right81' ? 81 : 120)
  const session = { microphone: true, period: 60 / bpm, history: [], streak: 0 }
  let i = 0,
    pending = [],
    correct = 0,
    wrong = 0,
    unresolved = 0,
    offPosition = 0
  const window = () => groupWindow(seq, i, 'turca', bpm, 145, session.period)
  function flush() {
    if (!pending.length || !seq[i]) return
    const keys = [...new Set(pending.filter(confirmed).map((e) => e.m))]
    const t = pending[0].t
    if (keys.length && pending.every(confirmed))
      i = follow(seq, i, keys, session, 'turca', t)
    const verdict = practiceVerdict(seq[i], pending, window(), true)
    if (verdict === '正确') {
      const q = seq[i].q
      const expected =
        0.65 +
        ((q + (name === 'variable' ? 2 * Math.sin(q / 9) : 0)) * 60) / bpm
      if (Math.abs(t - expected) > 0.05) offPosition++
      else correct++
      session.history.push({ q, t, keys })
      if (session.history.length > 12) session.history.shift()
      session.period = estimatePeriod(session.history, session.period)
      session.streak = 0
      i++
    } else if (verdict === '待确认') unresolved++
    else {
      wrong++
      session.streak++
    }
    pending = []
  }
  for (const [m, ms, , ok, , confidence] of hits) {
    if (!seq[i]) break
    const e = {
      m,
      t: ms / 1000,
      confidence,
      state: ok ? 'confirmed' : 'pending',
    }
    const span =
      Math.min(seq[i].keys.length === 1 ? 48 : Infinity, window()) / 1000
    if (ok)
      pending = pending.filter(
        (p) => p.m !== m || confirmed(p) || e.t - p.t > span,
      )
    if (
      pending.length &&
      (e.t - pending[0].t > span || pending.some((p) => p.m === m))
    )
      flush()
    pending.push(e)
  }
  flush()
  scores[name] = {
    total: seq.length,
    position: i,
    correct,
    offPosition,
    wrong,
    unresolved,
  }
  console.log(name, ...Object.values(scores[name]))
}
fs.writeFileSync(out, JSON.stringify(scores, null, 2))
