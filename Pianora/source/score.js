import { writtenMidi } from './pitch.js'
import { unite } from './attacks.js'
import { courses } from './curriculum.js'
import { additions } from './repertoire'
import { readArpeggios } from './arpeggios'
import DOMPurify from 'dompurify'
import { unzipSync, strFromU8 } from 'fflate'
export const works = [
  {
    id: 'star',
    intro:
      '这支法国曲调曾被莫扎特用作变奏曲主题。教学版用六个白键呈现主旋律，在重复音之间练习放松和再起。',
    title: '小星星',
    by: '法国民谣',
    sub: 'Ah, vous dirai-je, maman',
    level: '启蒙',
    tempo: 84,
    source: 'Mozarts Werke · XXI/6 · 1878 主题旋律，原创伴奏',
    lessons: courses.star,
  },
  {
    id: 'ode',
    intro:
      '贝多芬在第九交响曲末乐章让低音乐器先奏出这一主题。听清第 4 小节的悬念和第 8 小节的回答，再试着模仿合唱的呼吸。',
    title: '欢乐颂',
    by: '路德维希·凡·贝多芬',
    sub: 'Ode to Joy',
    level: '启蒙',
    tempo: 92,
    source: 'Beethovens Werke · I/9 · 1864 终乐章主题，C 大调教学编配',
    lessons: courses.ode,
  },
  {
    id: 'bach',
    intro:
      '这首前奏曲开启了《平均律键盘曲集》第一卷。十六分音符在双手之间持续流动，内声部要在新的起音下保持。',
    title: 'C 大调前奏曲',
    by: '约翰·塞巴斯蒂安·巴赫',
    sub: 'Prelude in C Major · BWV 846',
    level: '中级',
    tempo: 60,
    source:
      'Bach-Gesellschaft · XIV · 1866，参照 Mutopia 2011/09/12-5 · CC0 转录',
    lessons: courses.bach,
  },
  ...additions,
]
export async function importWork(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  const item = {
    id: crypto.randomUUID(),
    title: file.name.replace(/\.[^.]+$/, ''),
    by: '本地导入',
    level: '自选',
    source: file.name,
    lessons: [],
  }
  if (!['pdf', 'musicxml', 'mxl', 'xml', 'mid', 'midi'].includes(ext))
    throw Error('文件格式不支持')
  if (ext === 'pdf') {
    if (file.size > 64e6) throw Error('PDF 超过 64 MB')
    if (!(await file.slice(0, 1024).text()).includes('%PDF-'))
      throw Error('PDF 文件头损坏')
    return { ...item, pdf: file }
  }
  if (file.size > 12e6) throw Error('乐谱文件超过 12 MB')
  if (['mid', 'midi'].includes(ext)) {
    const midi = await import('@tonejs/midi')
    const data = new (midi.Midi || midi.default.Midi)(await file.arrayBuffer())
    if (!data.tracks.some((t) => t.notes.length))
      throw Error('没有可用的 MIDI 音符')
    return {
      ...item,
      midi: data.toJSON(),
      notice:
        'MIDI 自动转换为音名与时间轴。分手按音轨或中央 C 估算，未恢复原谱指法。',
      tempo: Math.round(data.header.tempos[0]?.bpm || 120),
    }
  }
  let xml
  if (ext === 'mxl') {
    let size = 0
    const zip = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (f) => {
        size += f.originalSize
        if (size > 32e6) throw Error('压缩谱过大')
        return /xml$/i.test(f.name)
      },
    })
    const path = new DOMParser()
      .parseFromString(
        strFromU8(zip['META-INF/container.xml']),
        'application/xml',
      )
      .querySelector('rootfile')
      ?.getAttribute('full-path')
    xml = strFromU8(zip[path])
  } else xml = await file.text()
  if (
    !new DOMParser()
      .parseFromString(xml, 'application/xml')
      .querySelector('score-partwise > part > measure note pitch')
  )
    throw Error('需要含音高的分部式 MusicXML')
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  const count = (q) => doc.querySelectorAll(q).length
  if (doc.querySelector('parsererror')) throw Error('MusicXML 结构损坏')
  const extract = (q) => doc.querySelector(q)?.textContent.trim()
  const info = {
    key: extract('key fifths'),
    time: extract('time beats') + '/' + extract('time beat-type'),
    bars: count('part:first-of-type measure'),
    ties: count('tie'),
    slurs: count('slur'),
    repeats: count('repeat'),
    dynamic: count('dynamics'),
    tempo: count('sound[tempo]'),
  }
  return {
    ...item,
    title: extract('work-title') || extract('movement-title') || item.title,
    by: extract('creator[type="composer"]') || item.by,
    info,
    notice: [
      info.time === 'undefined/undefined' ? '' : info.time,
      info.repeats || count('ending,segno,coda')
        ? '请核对反复与跳转，部分结构可能无法自动展开。'
        : '',
      count('grace,ornaments,transpose')
        ? '装饰音、移调可能与原谱存在差异。'
        : '',
      info.tempo > 1 ? '按起始速度练习。' : '',
      count('part') > 2 ? '多声部按谱表或音轨估算分手。' : '',
    ]
      .filter(Boolean)
      .join(' · '),
    xml,
    tempo: +xml.match(/<sound[^>]+tempo="([\d.]+)"/)?.[1] || 80,
  }
}
const tools = {}
export async function score(work, width, settings) {
  let tk,
    measures = [],
    edition,
    holds = [],
    rolls = [],
    data = work.midi
  if (!data) {
    const xml =
      work.xml ||
      (await fetch(
        './scores/' + work.id + '.musicxml?v=' + __PIANORA__.version,
      ).then((r) => r.text()))
    edition = xml
    rolls = readArpeggios(xml)
    const slot = settings.replay ? 'replay' : 'main'
    if (!tools[slot])
      tools[slot] = Promise.all([
        import('verovio/wasm'),
        import('verovio/esm'),
      ]).then(async ([m, t]) => new t.VerovioToolkit(await m.default()))
    tk = await tools[slot]
    tk.setOptions({
      pageWidth: Math.max(
        1050,
        Math.round((width * (work.id === 'bach' ? 2 : 1.9)) / settings.zoom),
      ),
      pageHeight: 1650,
      adjustPageHeight: true,
      spacingStaff: settings.spacing,
      header: 'none',
      footer: 'none',
      font: 'Bravura',
      breaks:
        ['star', 'ode'].includes(work.id) && width > 740 ? 'encoded' : 'auto',
      svgViewBox: true,
    })
    if (!tk.loadData(xml)) throw Error('无法排版此乐谱')
    data = tk.renderToMIDIJson()
    measures = tk
      .renderToTimemap({ includeMeasures: true })
      .filter((t) => t.measureOn)
      .map((t) => ({
        q: t.qstamp,
        id: t.measureOn,
        page: tk.getPageWithElement(t.measureOn),
      }))
  }
  if (work.id === 'elise') {
    let down
    const bars = new DOMParser()
      .parseFromString(edition, 'application/xml')
      .querySelectorAll('part > measure')
    bars.forEach((bar, i) => {
      for (const p of bar.querySelectorAll('direction')) {
        const sign = p.querySelector('pedal')?.getAttribute('type')
        if (!sign) continue
        const q =
          measures[i].q +
          Number(p.querySelector('offset')?.textContent ?? 0) / 24
        if (sign === 'start') down = q
        else if (sign === 'stop' && down != null) {
          holds.push({ down, q })
          down = null
        }
      }
    })
  }
  // Locate individual lines of the Bach accompaniment from the encoded
  // voice numbers, respecting backup and ties. Avoid inferring by pitch.
  const layers = new Map()
  if (['bach', 'moonlight', 'dream'].includes(work.id)) {
    const doc = new DOMParser().parseFromString(edition, 'application/xml')
    let div = 1
    Array.from(doc.querySelectorAll('part > measure')).forEach((bar, i) => {
      let tick = 0,
        prev = 0
      for (const el of bar.children) {
        if (el.querySelector('divisions'))
          div = Number(el.querySelector('divisions').textContent)
        const len = Number(el.querySelector('duration')?.textContent || 0)
        if (el.tagName === 'backup') {
          tick -= len
          continue
        }
        if (el.tagName === 'forward') {
          tick += len
          continue
        }
        if (el.tagName !== 'note') continue
        if (!el.querySelector('chord')) {
          prev = tick
          tick += len
        }
        if (!el.querySelector('pitch') || el.querySelector('tie[type=stop]'))
          continue
        const m = writtenMidi(
          el.querySelector('step').textContent,
          el.querySelector('octave').textContent,
          el.querySelector('alter')?.textContent || 0,
        )
        const key = Math.round((measures[i].q + prev / div) * 24) + ':' + m
        const v = Number(el.querySelector('voice')?.textContent)
        const part =
          work.id === 'dream'
            ? ({ 1: 1, 2: 2, 3: 3, 4: 2, 5: 2, 6: 2 }[v] ?? v)
            : work.id === 'moonlight'
              ? { 1: 1, 2: 2, 3: 3, 4: 2, 5: 1, 6: 3 }[v]
              : v
        layers.set(key, [...new Set([...(layers.get(key) || []), part])])
      }
    })
  }
  const signatures = data.header.timeSignatures || []
  function midiBar(q) {
    const s = signatures.findLast((x) => x.ticks / data.header.ppq <= q)
    return s
      ? Math.floor(
          (s.measures || 0) +
            (q - s.ticks / data.header.ppq) /
              ((s.timeSignature[0] * 4) / s.timeSignature[1]) +
            1e-6,
        ) + 1
      : Math.floor(q / 4) + 1
  }
  const notes = data.tracks
    .flatMap((track, i) =>
      work.track >= 0 && i !== work.track
        ? []
        : track.notes.map((n, j) => {
            const q = n.ticks / data.header.ppq
            const bar = tk
              ? measures.findLastIndex((t) => t.q <= q + 0.0001) + 1
              : midiBar(q)
            const hand = (data.tracks.length > 1 ? i === 0 : n.midi >= 60)
              ? '右手'
              : '左手'
            const phrase = work.id === 'bach' ? 8 : 4
            const unit = ['arabesque', 'turca'].includes(work.id)
              ? 2
              : ['minuet', 'minor', 'leaf'].includes(work.id)
                ? 3
                : work.id.startsWith('elise')
                  ? 1.5
                  : 4
            const v = layers.get(Math.round(q * 24) + ':' + n.midi)
            const layer = v?.includes(1) ? 1 : v?.[0]
            const left = hand === '左手',
              rapid = (bar >= 19 && bar <= 26) || (bar >= 35 && bar <= 42)
            const weight =
              work.id === 'dream'
                ? (layer === 1 ? 0.68 : layer === 3 ? 0.45 : 0.33) *
                  (bar >= 18 && bar <= 25 ? 1.09 : 1)
                : work.id === 'leaf'
                  ? left
                    ? 0.43
                    : 0.69
                  : work.id === 'sonata'
                    ? left
                      ? bar % 73 === 13
                        ? 0.71
                        : 0.48
                      : 0.72
                    : work.id === 'rain'
                      ? (left ? 0.36 : 0.63) *
                        (bar >= 16 && bar < 20 ? 1.18 : 1)
                      : work.id === 'turca'
                        ? left
                          ? 0.5
                          : bar >= 50 && bar <= 65
                            ? 0.8
                            : 0.72
                        : work.id === 'melody'
                          ? left
                            ? 0.43
                            : 0.72
                          : work.id === 'minor'
                            ? left
                              ? 0.56
                              : 0.75
                            : work.id === 'candour'
                              ? (left ? 0.46 : 0.71) *
                                (bar >= 17 && bar <= 24
                                  ? 1 +
                                    0.09 * Math.sin(((bar - 17) * Math.PI) / 7)
                                  : 1)
                              : work.id === 'moonlight'
                                ? layer === 1
                                  ? 0.64
                                  : layer === 2
                                    ? 0.34
                                    : 0.48
                                : work.id === 'farmer'
                                  ? left
                                    ? 0.79
                                    : 0.52
                                  : ['arabesque', 'turca'].includes(work.id)
                                    ? rapid === left
                                      ? 0.77
                                      : 0.51
                                    : left
                                      ? 0.49
                                      : 0.74
            const vel =
              work.xml || work.midi
                ? work.id === 'study-19'
                  ? [0.32, 0.45, 0.58, 0.74, 0.86, 0.66, 0.5, 0.32][q]
                  : n.velocity
                : weight *
                  (0.86 +
                    0.16 *
                      Math.sin(
                        ((((bar - 1) % phrase) + (q % unit) / unit) / phrase) *
                          Math.PI,
                      ) +
                    (q % (unit === 4 ? 2 : unit) === 0 ? 0.09 : 0)) *
                  (work.id === 'bach' && bar > 23 && bar < 32 ? 1.13 : 1) *
                  (work.id === 'elise'
                    ? bar >= 83 && bar <= 100
                      ? 1.14
                      : bar < 46 || bar >= 106
                        ? 0.86
                        : 1
                    : 1)
            const pedal = track.controlChanges?.[64] || []
            const off = n.ticks + n.durationTicks
            const held = pedal.findLast((e) => e.ticks <= off)?.value >= 0.5
            const lifted =
              held && pedal.find((e) => e.ticks > off && e.value < 0.5)
            const release = held ? lifted?.ticks : off
            return {
              layer,
              layers: v,
              hold: holds.find((p) => p.down <= q && p.q > q)?.q,
              id: n.id || i + '-' + j,
              m: n.midi,
              roll: rolls.find(
                (r) =>
                  r.bar === bar &&
                  Math.abs(q - measures[bar - 1]?.q - r.q) < 0.02,
              )?.direction,
              q:
                work.midi && Number.isFinite(n.time)
                  ? (n.time * work.tempo) / 60
                  : q,
              d:
                work.midi && Number.isFinite(n.duration)
                  ? ((lifted?.time > n.time + n.duration
                      ? lifted.time - n.time
                      : n.duration) *
                      work.tempo) /
                    60
                  : ((release ?? off) - n.ticks) / data.header.ppq,
              bar,
              hand,
              vel,
            }
          }),
    )
    .sort((a, b) => a.q - b.q)
  if (!notes.length || notes.some((n) => n.m < 21 || n.m > 108))
    throw Error('需要包含 88 键范围内的钢琴音符')
  return {
    notes: [
      'farmer',
      'moonlight',
      'melody',
      'rain',
      'turca',
      'leaf',
      'dream',
      'sonata',
      'minor',
      'candour',
    ].includes(work.id)
      ? unite(notes)
      : notes,
    measures,
    count: measures.length || notes.at(-1).bar,
    pages: tk?.getPageCount() || 0,
    svg: (p) =>
      work.xml
        ? DOMPurify.sanitize(tk.renderToSVG(p), {
            USE_PROFILES: { svg: true },
            ADD_TAGS: ['use'],
            FORBID_TAGS: ['script', 'foreignObject', 'image'],
          })
        : tk.renderToSVG(p),
  }
}
