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
    lessons: [
      [
        '听辨主题',
        1,
        12,
        '双手',
        '听辨开头 C 到 G 的五度跳进。第 9 小节重现第一句，试着在它回来前哼出旋律。',
      ],
      [
        '找到六个白键',
        1,
        4,
        '右手',
        '从中央 C 找到上方的 A，弹到 A 后回到 G 并保持两拍。',
      ],
      [
        '重复音的起落',
        1,
        2,
        '右手',
        '用拇指从 C 起，试用 4 指弹 G、5 指弹 A。每次重复前让琴键回升。',
      ],
      [
        '衔接两句',
        3,
        8,
        '右手',
        '第 4 小节在 C 上收束，下一拍组从 G 重新开始。第 5 至 6 小节的下行会再出现一次。',
      ],
      [
        '支撑旋律的低音',
        1,
        12,
        '左手',
        '第一小节 C 保持四拍。第二小节 F 与 C 各两拍，换音时放松手腕。',
      ],
      [
        '双手慢合',
        1,
        8,
        '双手',
        '第 2 小节右手回到 G 时，左手同时落到 C。先用一半速度找准这一拍。',
      ],
      [
        '独立演奏',
        1,
        12,
        '双手',
        '让第 12 小节的两个 D 各有清楚的起音，最后的 C 保持两拍。',
      ],
    ],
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
    lessons: [
      [
        '级进的主题',
        1,
        4,
        '右手',
        '在 C 上预放拇指，试用 3 指重复 E，沿 F 到 G。第 4 小节附点 E 之后轻触短 D。',
      ],
      [
        '句尾的区别',
        5,
        8,
        '右手',
        '同样从 E 出发，这次在第 8 小节从 D 回到 C。末音留足两拍。',
      ],
      [
        '流动的中句',
        9,
        12,
        '右手',
        '第 10 和 11 小节把 E、F 放在同一拍，留意句末跳到中央 C 下方的 G。',
      ],
      [
        '低音的方向',
        1,
        16,
        '左手',
        '从 C 到下方 G 每两拍换一次。注意第 11 小节第二个低音改为 D。',
      ],
      [
        '主题回归',
        13,
        16,
        '双手',
        '让右手 E 和左手 C 同时进入，最后一小节左手先 G 后 C。',
      ],
      [
        '完整主题',
        1,
        16,
        '双手',
        '比较第 4 小节停在 D 与第 16 小节落到 C 的语气，让最后的收束更安静。',
      ],
    ],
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
    lessons: [
      [
        '和声骨架',
        1,
        4,
        '左手',
        '左手在 C 后十六分音符处加入 E，保持内声部。第 3 小节低音降至 B，内声部仍是 D。',
      ],
      [
        '六音的流动',
        1,
        4,
        '右手',
        '休止半拍后用 G、C、E 两次上行，试用 1、3、5 指。第 2 小节换成 A、D、F。',
      ],
      [
        '双手交接',
        1,
        11,
        '双手',
        '左手的两个起音接上右手六个起音，八个音为一组。第 6 小节先听清升 F。',
      ],
      [
        '半音色彩',
        12,
        19,
        '双手',
        '第 12 小节注意左手降 B 与右手升 C，第 14 小节左手内声部改为降 A。',
      ],
      [
        '低音的张力',
        20,
        23,
        '双手',
        '低音从 C 走向 F、升 F 和降 A。先在每个新低音上停住，听清和声变化。',
      ],
      [
        '属音持续',
        24,
        31,
        '双手',
        '左手低音持续在 G 上。第 28 小节内声部降 E 与右手升 F 共同增加张力。',
      ],
      [
        '终止与呼吸',
        32,
        35,
        '双手',
        '第 33 小节右手换低音谱号，音型不再照原样重复。第 35 小节让两手和弦一起落稳。',
      ],
      [
        '完整前奏曲',
        1,
        35,
        '双手',
        '从最初的 C 大调和弦走到持续低音 G，再让最后四小节的低音 C 安定下来。',
      ],
    ],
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
  if (ext === 'pdf') return { ...item, pdf: file }
  if (file.size > 12e6) throw Error('乐谱文件超过 12 MB')
  if (['mid', 'midi'].includes(ext)) {
    const midi = await import('@tonejs/midi')
    const data = new (midi.Midi || midi.default.Midi)(await file.arrayBuffer())
    if (!data.tracks.some((t) => t.notes.length))
      throw Error('没有可用的 MIDI 音符')
    return {
      ...item,
      midi: data.toJSON(),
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
  return {
    ...item,
    xml,
    tempo: +xml.match(/<sound[^>]+tempo="([\d.]+)"/)?.[1] || 80,
  }
}
let toolkit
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
      (await fetch('./scores/' + work.id + '.musicxml').then((r) => r.text()))
    edition = xml
    rolls = readArpeggios(xml)
    if (!toolkit)
      toolkit = Promise.all([
        import('verovio/wasm'),
        import('verovio/esm'),
      ]).then(async ([m, t]) => new t.VerovioToolkit(await m.default()))
    tk = await toolkit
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
  if (work.id === 'bach') {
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
        const m =
          (Number(el.querySelector('octave').textContent) + 1) * 12 +
          'C D EF G A B'.indexOf(el.querySelector('step').textContent) +
          Number(el.querySelector('alter')?.textContent || 0)
        layers.set(
          measures[i].q + prev / div + ':' + m,
          Number(el.querySelector('voice')?.textContent),
        )
      }
    })
  }
  const notes = data.tracks
    .flatMap((track, i) =>
      track.notes.map((n, j) => {
        const q = n.ticks / data.header.ppq
        const bar = tk
          ? measures.findLastIndex((t) => t.q <= q + 0.0001) + 1
          : Math.floor(q / 4) + 1
        const hand = (data.tracks.length > 1 ? i === 0 : n.midi >= 60)
          ? '右手'
          : '左手'
        const phrase = work.id === 'bach' ? 8 : 4
        const unit =
          work.id === 'minuet' ? 3 : work.id.startsWith('elise') ? 1.5 : 4
        const vel =
          work.xml || work.midi
            ? n.velocity
            : (hand === '左手' ? 0.49 : 0.74) *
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
        const release = held
          ? pedal.find((e) => e.ticks > off && e.value < 0.5)?.ticks
          : off
        return {
          layer: layers.get(q + ':' + n.midi),
          hold: holds.find((p) => p.down <= q && p.q > q)?.q,
          id: n.id || i + '-' + j,
          m: n.midi,
          roll: rolls.find(
            (r) =>
              r.bar === bar && Math.abs(q - measures[bar - 1]?.q - r.q) < 0.02,
          )?.direction,
          q,
          d: ((release ?? off) - n.ticks) / data.header.ppq,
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
    notes,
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
