import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir = 'validation/v2/'
const sources = [
  ['soft', 44100, 'Salamander · v4 · 44.1 kHz'],
  ['soft', 48000, 'Salamander · v4 · 48 kHz'],
  ['loud', 44100, 'Salamander · v14 · 44.1 kHz'],
  ['iowa', 44100, 'Steinway B · ff 强奏 · 44.1 kHz'],
  ['pp', 44100, 'Steinway B · pp 弱奏 · 44.1 kHz'],
]
const cases = Object.entries({
  single: '单音原采样',
  shift: '相邻键移调',
  multi: '原 7 组多音',
  octave: '八度双音',
  triad: '三和弦',
  weak: '顶音振幅减半',
  four: '四音和弦',
  spread: '错开 16 ms 进入',
  repeat: '快速重复四次',
  overlap: '同音余响中再起',
  sustain: '不同音保留余响',
  silence: '静音',
  noise: '低电平底噪',
})
const count = (rows, k) => rows.filter((r) => r[k].exact).length
function rate(rows, k) {
  return (
    count(rows, k) +
    '/' +
    rows.length +
    ' (' +
    ((100 * count(rows, k)) / rows.length).toFixed(1) +
    '%)'
  )
}
function line(label, rows) {
  if (!rows.length) return ''
  const delta =
    ((count(rows, 'after') - count(rows, 'before')) * 100) / rows.length
  return (
    '<tr><td>' +
    label +
    '</td><td>' +
    rate(rows, 'before') +
    '</td><td>' +
    rate(rows, 'after') +
    '</td><td class="' +
    (delta < 0 ? 'loss' : '') +
    '">' +
    (delta > 0 ? '+' : '') +
    delta.toFixed(1) +
    '</td></tr>'
  )
}
function table(body) {
  return (
    '<div class="scroll"><table><thead><tr><th>用例</th><th>优化前</th><th>优化后</th><th>变化 · 百分点</th></tr></thead><tbody>' +
    body +
    '</tbody></table></div>'
  )
}
const sets = sources.map(([key, hz, title]) => {
  const rows = JSON.parse(fs.readFileSync(dir + key + '.json')).filter(
    (r) => r.rate === hz,
  )
  const single = rows.filter((r) => r.kind === 'single')
  assert.equal(single.length, key === 'pp' ? 87 : key === 'iowa' ? 88 : 30)
  assert(rows.every((r) => r.before && r.after))
  return { key, hz, title, rows, single }
})
function median(xs) {
  const x = xs.slice().sort((a, b) => a - b)
  return (x[Math.floor(x.length / 2)] + x[Math.ceil(x.length / 2) - 1]) / 2
}
function stats(rows, k) {
  const events = rows.map((r) => r[k])
  const t = events.flatMap((e) => e.latency)
  const e = events.flatMap((e) => e.offsets)
  const total = (field) => events.reduce((s, x) => s + x[field], 0)
  return (
    '额外起音 ' +
    total('extra') +
    ' 次，漏音 ' +
    total('missing') +
    ' 次。命中事件的平均起音绝对偏差 ' +
    (e.reduce((s, x) => s + Math.abs(x), 0) / e.length).toFixed(1) +
    ' ms，输出延后中位数 ' +
    median(t) +
    ' ms。'
  )
}
const raw = sets
  .map(({ key, hz, title, rows, single }) => {
    const labels = cases
      .map(([id, name]) =>
        line(
          name,
          rows.filter((r) => r.kind === id),
        ),
      )
      .join('')
    const zones = [
      [21, 47, '低音'],
      [48, 83, '中音'],
      [84, 108, '高音'],
    ]
      .map(([lo, hi, label]) =>
        line(
          label + ' ' + lo + '–' + hi,
          single.filter((r) => r.notes[0] >= lo && r.notes[0] <= hi),
        ),
      )
      .join('')
    const missed = single.filter((r) => !r.after.exact).map((r) => r.notes[0])
    const multiple = rows.filter((r) =>
      ['octave', 'triad', 'weak', 'four', 'spread'].includes(r.kind),
    )
    return (
      '<section><h2>' +
      title +
      '</h2>' +
      table(labels + zones) +
      '<p>单音失败键位（MIDI）　' +
      (missed.join('、') || '无') +
      '</p><p>单音优化前　' +
      stats(single, 'before') +
      '<br>单音优化后　' +
      stats(single, 'after') +
      '</p><p>扩展多音优化前　' +
      stats(multiple, 'before') +
      '<br>扩展多音优化后　' +
      stats(multiple, 'after') +
      '</p><a download href="./results/' +
      key +
      '.json">下载逐例结果</a></section>'
    )
  })
  .join('')
const summary = sets.map(({ title, single }) => line(title, single)).join('')
const multi = sets
  .map(({ title, rows }) =>
    line(
      title,
      rows.filter((r) =>
        ['octave', 'triad', 'weak', 'four', 'spread'].includes(r.kind),
      ),
    ),
  )
  .join('')
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>琴序 · 识别对照测试</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4efe4;color:#302b24;font:16px/1.8 system-ui,sans-serif}main{margin:auto;max-width:980px;padding:32px 5% 70px}header{display:flex;justify-content:space-between;border-bottom:1px solid #cbbd9f;padding-bottom:20px}h1,h2,h3{font-family:"Songti SC",serif;line-height:1.35}h1{margin-top:38px}h2{font-size:22px;margin-top:34px}p{color:#5c544a}a{color:#395b4e}strong{color:#395b4e}table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums;white-space:nowrap;background:#fffdf5}th,td{text-align:right;padding:9px 14px;border-bottom:1px solid #ede6d8}th{background:#395b4e;color:white;font-weight:500}td:nth-child(3){font-weight:620}td:first-child,th:first-child{text-align:left}td:last-child{color:#395b4e}td.loss:last-child{color:#9e433d}.scroll{overflow:auto}section{border-top:1px solid #b29a70;margin:32px auto}small{font-size:14px}
</style><main>
<header><a href="./">返回琴序 Pianora</a><small>识别引擎　0.2.0</small></header>
<h1>钢琴识别对照测试</h1>
<p><strong>原基准两种采样率下的单音均为 30/30，多音均为 7/7。弱奏及部分密集和弦未通过。</strong> 本次继续保留三首教学曲，正式验收还需在真实房间和 iPad 上验证。</p>
<h2>单音严格匹配</h2>${table(summary)}
<p>每次仅弹一键，必须准确识别一次。多触发、漏掉或认错任一音都算失败。两种采样率来自同一组录音，不合并计算。</p>
<h2>扩展多音严格匹配</h2>${table(multi)}
<p>每组包含八度双音 16 例、三和弦 18 例、弱顶音 9 例、四音和弦 9 例、错开进入 9 例。所有音高及次数必须一致。原 7 例单列，避免重复计入。没有用乐谱目标补齐和弦。</p>
<h2>怎样读这些数字</h2>
<p>旧版来自 Git 提交 981e17a。新旧算法逐块读取相同单声道 PCM，每块 512 帧。起音置信判定采用音高置信度 ≥ 0.60。单次用例时长为最后一组起音后 750 ms，重复音间隔为 125、170 或 220 ms，各弹四次。重叠同音间隔 200 ms，异音间隔 180 或 280 ms。连续用例按音高和时间一对一匹配，偏差须小于 85 ms 和间隔的 48% 两者中的较小值。</p>
<p>单音与多音的起音参考为首次超过振幅 0.001 的音频块末端。命中事件的输出延后仅度量需要读入多少音频，未计入硬件采集、线程排队、和弦等待或屏幕绘制。低电平底噪为确定性噪声叠加 50 Hz 嗡声，短时静音与底噪检查不能代替长期误触率测试。</p>
<p>多音用单键录音叠加，按音符数缩放振幅。错开进入时相邻键相差 16 ms。保留录音尾声模拟延音干扰，未测试实际踏板共鸣。弱奏素材可能有较长前导声，混合后实际起音不一定同步，连续和多音数据仅作压力测试。按 MIDI 21–47、48–83、84–108 划分音区。</p>
<p>Salamander Grand Piano V3 使用 v8 生成模板，v4 用于调参，v14 用于复测。每层有 30 个原录音，另 58 个键由相邻采样移调，分开统计。Steinway B 的 mf 用于第二套模板。ff 首测为 61/88，依据失败样例改进泛音抑制及最高音区调律后复测，不能作为独立盲测。pp 单音首测 65/87。全部系离线测试，不能外推为任意实体钢琴上的准确率。</p>
<p><a href="https://theremin.music.uiowa.edu/MISpiano.html">爱荷华大学 MIS · Lawrence Fritts</a>　<a href="https://archive.org/details/SalamanderGrandPianoV3">Salamander · Alexander Holm</a>　<a href="./results/first-ff.json">ff 首测明细</a></p>
${raw}
<p>原始数据的 hits 数组依次记录 MIDI 音高、估计起音相对参考时间、输出相对参考时间（毫秒）、音高置信度。extra 与 missing 分别记录未匹配的额外起音和遗漏目标。</p>
</main></html>`
fs.mkdirSync('public/results', { recursive: true })
for (const file of fs.readdirSync(dir))
  fs.copyFileSync(dir + file, 'public/results/' + file)
fs.writeFileSync('public/report-020.html', html)
