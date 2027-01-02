import { octave } from './pitch.js'
// Original short technical exercises. Each entry is one pulse, including
// stacked notes. The same MusicXML drives engraving, audio and assessment.
export const paths = ['初阶', '基础进阶', '专业进阶', '和弦与多音练习']
const tri = [60, 64, 67],
  two = [60, 67],
  wide = [48, 55, 64, 72]
const catalog = [
  [
    '找到 C4',
    '找中间一组两个黑键，左边紧挨的白键就是 C4。松开后再找一次。',
    [60, 60],
  ],
  [
    '黑键和白键',
    '把食指伸向黑键，再退回相邻白键。试着闭眼感受键面高度。',
    [60, 61, 62, 63, 64, 63, 62, 60],
  ],
  [
    '相邻琴键转换',
    '三个指尖预先放好，向右走两步，再走回来。',
    [60, 62, 64, 62, 60, 62, 64, 62],
  ],
  [
    '重复起音',
    '每次都让键回升，手腕保持松软。数出四次清楚的声音。',
    [62, 62, 62, 62],
  ],
  [
    '基础节拍',
    '每小节第一拍换键。先跟着拍点轻点，再到加入节奏检查偏差。',
    [60, 60, 60, 60, 67, 67, 67, 67],
  ],
  [
    '右手五指',
    '从拇指到小指各弹一个白键，再原路走回，四指不要抬太高。',
    [60, 62, 64, 65, 67, 65, 64, 62],
  ],
  [
    '左手五指',
    '左手小指从 C3 出发，拇指接 G3 时手腕别向外扭。',
    [48, 50, 52, 53, 55, 53, 52, 50],
  ],
  [
    '认识五线谱',
    '高音谱号下加一线是 C4。向上经过间再到线，每次只上一个白键。',
    [60, 62, 64, 65, 64, 62, 60, 64],
  ],
  [
    '单手短句',
    '找到最高音，向它靠近时稍加重，回到原位时放轻。',
    [62, 64, 67, 65, 64, 65, 64, 62],
  ],
  [
    '左右手协调',
    '先轮流回答，最后同时落键。换手时在心里继续数。',
    [48, 60, 50, 62, [52, 64], [50, 62], [48, 60], [48, 60]],
  ],
  [
    '连奏',
    '下一指触底时上一指离键，听两音之间是否有缝。',
    [60, 62, 64, 65, 67, 64, 62, 60],
  ],
  [
    '断奏',
    '触键后立即放松离键，下一拍再落下。留白但不加速。',
    [67, 64, 67, 64],
  ],
  [
    '双音',
    '拇指和中指同时落在两个白键上，听有没有先后两个声音。',
    [
      [60, 64],
      [62, 65],
      [64, 67],
      [62, 65],
    ],
  ],
  [
    '三音和弦',
    '先摸到三个键，再用手臂重量带动 1、3、5 指同时下键。',
    [tri, [62, 65, 69], tri, [59, 62, 67]],
  ],
  [
    '分解和弦',
    '先听一整组，然后依次弹开，留意它们的位置没有改变。',
    [tri, ...tri],
  ],
  [
    '音阶穿指',
    '右手向上走，弹 E4 时准备把拇指从掌心穿到 F4。',
    [60, 62, 64, 65, 67, 69, 71, 72],
  ],
  [
    '琶音移位',
    '手腕带动手掌向右平移，先找到高音 C 再回落。',
    [60, 64, 67, 72, 76, 72, 67, 64],
  ],
  [
    '复杂和弦',
    '把低音交给左手，高音交给右手。先定位再合手。',
    [wide, [50, 57, 65, 74], wide, [48, 55, 60, 64, 67]],
  ],
  [
    '多声部',
    '左手保持四拍，右手每拍换键。听低音是否一直在。',
    [[48, 64], 65, 67, 64, [50, 65], 67, 69, 65],
  ],
  [
    '力度层次',
    '同一个音由轻到重再收回。先听示例，再录下自己回听。',
    [64, 64, 64, 64, 64, 64, 64, 64],
  ],
  [
    '踏板换气',
    '和弦落下后踩踏板，到下一组落下时放开再踩。没有踏板数据时请自行听辨。',
    [tri, [62, 65, 69], [59, 62, 67], tri],
  ],
  [
    '乐句表达',
    '第一句向上发问，第二句回到主音。句末松腕，别突然刹住。',
    [60, 64, 65, 69, 67, 65, 62, 60],
  ],
  [
    '独立识谱',
    '观察两行之间的交接，先默读，再选独立测试。',
    [50, 62, [53, 65], 64, 55, 67, [52, 64], [48, 60]],
  ],
  [
    '低音双音',
    '用左手同时触键，听低音的共鸣是否盖住上方音。',
    [
      [36, 43],
      [38, 45],
    ],
  ],
  ['中音双音', '保持手掌形状，两个音同时向右移动。', [two, [62, 69]]],
  [
    '高音双音',
    '在高音区贴键轻落，留意短音的起点。',
    [
      [79, 83],
      [81, 84],
    ],
  ],
  [
    '八度叠奏',
    '两手分别找到同名键，相隔一组，同时落下。',
    [
      [48, 60],
      [60, 72],
    ],
  ],
  ['三音齐奏', '先拆开找位置，再让三个音同时出现。', [tri, [60, 65, 69]]],
  [
    '四音齐奏',
    '上方八度也要落下，听是否有四个独立音。',
    [[60, 64, 67, 72], wide],
  ],
  [
    '五音齐奏',
    '左手两音，右手三音。让低音保持轻巧。',
    [
      [48, 55, 60, 64, 67],
      [50, 57, 62, 65, 69],
    ],
  ],
  [
    '六音齐奏',
    '双手各弹三个音，同一拍落下，下一拍一起平移。',
    [
      [48, 52, 55, 60, 64, 67],
      [50, 53, 57, 62, 65, 69],
    ],
  ],
  ['重复单音', '不借助踏板。每一次回弹后重新下键。', [64, 64, 64, 64]],
  [
    '重复双音',
    '两个键同时回弹再落下，不能一直压住其中一个。',
    [two, two, two, two],
  ],
  [
    '重复和弦',
    '每一拍都重新击响三个音，听四个清晰起点。',
    [tri, tri, tri, tri],
  ],
  ['依次弹开', '每拍只弹一个键，最后同时弹出三个音。', [...tri, tri]],
  [
    '延音下换和弦',
    '踩住踏板再换下一组。只计算新按下的键，最后松踏板。',
    [tri, [62, 65, 69], tri, [59, 62, 67]],
  ],
]
function scoreXml(rows, meter, i) {
  const notes = (m, d, j) => {
    const k = m % 12
    return (
      '<note>' +
      (j ? '<chord/>' : '') +
      (m
        ? '<pitch><step>' +
          'CCDDEFFGGAAB'[k] +
          '</step>' +
          ([1, 3, 6, 8, 10].includes(k) ? '<alter>1</alter>' : '') +
          '<octave>' +
          octave(m) +
          '</octave></pitch>'
        : '<rest/>') +
      '<duration>' +
      d +
      '</duration><voice>STAFF</voice><type>' +
      (d === 4 ? 'whole' : 'quarter') +
      '</type><staff>STAFF</staff>' +
      (i === 11
        ? '<notations><articulations><staccato/></articulations></notations>'
        : '') +
      '</note>'
    )
  }
  const attrs =
    '<attributes><divisions>1</divisions><time><beats>' +
    meter +
    '</beats><beat-type>4</beat-type></time><staves>2</staves><clef number="1"><sign>G</sign><line>2</line></clef><clef number="2"><sign>F</sign><line>4</line></clef></attributes>'
  return (
    '<score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list><part id="P1">' +
    Array.from(
      { length: rows.length / meter },
      (_, b) =>
        '<measure number="' +
        (b + 1) +
        '">' +
        (b ? '' : attrs) +
        [1, 2]
          .map((staff) =>
            rows
              .slice(b * meter, b * meter + meter)
              .map((ch, pos) => {
                const held = staff === 2 && i === 18
                if (held && pos) return ''
                const ns = ch.filter((m) => (m >= 60 ? 1 : 2) === staff)
                return (ns.length ? ns : [0])
                  .map((m, j) => notes(m, held ? 4 : 1, j))
                  .join('')
                  .replaceAll('STAFF', staff)
              })
              .join(''),
          )
          .join('<backup><duration>' + meter + '</duration></backup>') +
        '</measure>',
    ).join('') +
    '</part></score-partwise>'
  )
}
export const foundations = catalog.map(([title, intro, items], i) => {
  const rows = items.map((x) => [x].flat()),
    meter = Math.min(4, rows.length),
    path = i < 7 ? 0 : i < 15 ? 1 : i < 23 ? 2 : 3
  return {
    id: 'study-' + i,
    by: '琴序',
    title,
    intro,
    path,
    level: paths[path],
    tempo: path === 3 ? 60 : 72,
    source: '琴序原创练习',
    meter,
    xml: scoreXml(rows, meter, i),
    lessons: [[title, 1, rows.length / meter, '双手', intro, '技术']],
    rows,
  }
})
