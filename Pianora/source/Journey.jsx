import { FingerGuide } from './Teaching'
import React, { useState, useEffect } from 'react'
import { name } from './audio'
import Keys from './Keys'
import { Voice } from './soundscape'
import { phases, ranks, rank, lessonTask, practiceSummary } from './learning'
import { Icon } from './art'

const simple = ['重复', '级进', '交替', '分解', '三拍']
const cues = {
  重复: '先让键面完全回升，再用同一手指弹下一次。',
  级进: '按顺序走上去再回来，下一指落下时抬起上一指。',
  交替: '相邻黑白键交替，注意均匀，不要用手腕上下敲。',
  分解: '先听三个音合在一起，再听它们逐个响起，最后合起来。',
  三拍: '数三下为一组，第一下稍有分量，后两下轻。',
}
const joins = {
  leaf: [
    [7, 10],
    [16, 18],
  ],
  dream: [
    [8, 11],
    [25, 27],
  ],
  sonata: [
    [27, 30],
    [55, 58],
    [68, 71],
    [100, 103],
  ],
  minor: [[31, 34]],
  melody: [
    [4, 5],
    [6, 8],
  ],
  candour: [
    [1, 3],
    [4, 6],
    [6, 8],
    [31, 34],
    [35, 38],
  ],
  rain: [
    [17, 19],
    [20, 23],
    [23, 26],
  ],
  turca: [
    [1, 3],
    [5, 9],
    [9, 11],
    [16, 19],
    [32, 35],
    [47, 49],
    [127, 131],
    [131, 134],
    [194, 198],
    [205, 209],
    [220, 224],
  ],
  farmer: [
    [5, 6],
    [9, 10],
    [13, 14],
  ],
  moonlight: [
    [39, 43],
    [55, 59],
    [63, 69],
  ],
  elise: [
    [45, 47],
    [60, 62],
    [82, 84],
    [104, 107],
  ],
  minuet: [
    [15, 18],
    [31, 34],
    [47, 50],
  ],
  bach: [
    [20, 24],
    [24, 32],
    [32, 35],
  ],
  star: [
    [3, 6],
    [7, 10],
  ],
  ode: [
    [8, 10],
    [11, 13],
  ],
}
function action(g, h) {
  if (!g) return ''
  const keys = g.keys.map(name).join('、')
  if (g.keys.length > 1)
    return '同时按下 ' + keys + '。先找好每个落点，再一起触键。'
  if (!h) return '让 ' + keys + ' 自然收住，再放松手腕。'
  const n = g.notes[0],
    d = h.q - g.q,
    held = n.d > d + 0.04
  if (h.keys.includes(n.m))
    return '弹 ' + keys + '，松开后再弹一次。持续按住只能算一次。'
  return (
    n.hand +
    '弹 ' +
    keys +
    '，' +
    (held ? '保持这个音，同时' : '接着') +
    h.notes[0].hand +
    '弹 ' +
    h.keys.map(name).join('、') +
    '。'
  )
}
export function Demonstrate({ seq, cfg, meter = 4, kind, study }) {
  const [step, tick] = useState(0),
    [on, play] = useState(
      cfg.motion && !matchMedia('(prefers-reduced-motion: reduce)').matches,
    )
  const i = step % seq.length,
    g = seq[i],
    h = seq[i + 1]
  const legato = study === 'study-10' || kind === '连奏',
    detached = study === 'study-11'
  const left = study === 'study-6',
    five = left || study === 'study-5'
  const pedal = study === 'study-20'
  const finger = [0, 2, 4, 5, 7].indexOf(g.keys[0] % 12)
  const [up, lift] = useState(false)
  useEffect(() => {
    lift(false)
    if (!on) return
    const span = Math.min(1700, Math.max(480, 900 * ((h?.q ?? g.q + 1) - g.q)))
    const a = setTimeout(
        () => lift(true),
        span * (detached ? 0.32 : pedal ? 0.18 : 0.7),
      ),
      b = setTimeout(() => tick((x) => x + 1), span)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [on, step, g, h, detached, pedal])
  const sounding =
    detached && up
      ? []
      : seq
          .slice(0, i + 1)
          .flatMap((k) =>
            k.notes
              .filter(
                (n) =>
                  n.q + n.d >
                  g.q +
                    (up && !legato && !pedal
                      ? h
                        ? h.q - g.q
                        : Infinity
                      : 0.001),
              )
              .map((n) => n.m),
          )
  return (
    <div className="movement">
      <Keys
        guide
        labels
        targets={sounding}
        lit={sounding}
        range={seq.flatMap((x) => x.keys)}
        hands={Object.fromEntries(
          seq.flatMap((x) => x.notes.map((n) => [n.m, n.hand])),
        )}
      />
      {study === 'turca' && cfg.fingers && g.bar === 1 && (
        <FingerGuide active={[4, 3, 2, 1][i]} />
      )}
      {five && cfg.fingers && (
        <FingerGuide active={left ? 5 - finger : 1 + finger} left={left} />
      )}
      {pedal && (
        <div className="pedalCue">
          <svg width="88" height="35" viewBox="0 0 88 35" aria-hidden="true">
            <path d="M5 31h78" stroke="#b29a70" />
            <path
              style={{
                transformOrigin: '9px 26px',
                transition: 'transform .14s',
                transform: up ? 'rotate(12deg)' : 'none',
              }}
              d="M8 23L68 6q14-4 11 5L10 29z"
              fill="#b29a70"
              stroke="#766348"
            />
          </svg>
          {up ? '踩住，让和弦延续' : '换和弦，先松开'}
        </div>
      )}
      {(legato || detached) && (
        <p>
          {legato
            ? '下一指落下时，上一指再离开。'
            : up
              ? '手指离键，留出空隙。'
              : '轻触后迅速放开。'}
        </p>
      )}
      <div className="stroke108" aria-label="落键与抬手">
        {g.notes.map((n) => (
          <div
            key={n.id}
            className={n.hand + (sounding.includes(n.m) ? ' contact' : '')}
          >
            <i />
            {name(n.m)}
          </div>
        ))}
        <small>
          {!sounding.length
            ? '松开，准备下一组'
            : g.keys.length > 1
              ? '一起落键'
              : h?.keys.includes(g.keys[0])
                ? '松开后再弹一次'
                : legato
                  ? '交接时再抬指'
                  : '轻轻落键'}
        </small>
      </div>
      <div className="motion">
        {seq.map((x, j) => (
          <div
            key={j}
            className={j === i && (!up || legato || pedal) ? 'hit' : ''}
          >
            {x.notes.map((n) => (
              <b key={n.id} className={n.hand}>
                {name(n.m)}
              </b>
            ))}
          </div>
        ))}
      </div>
      {['三拍', '三连音'].includes(kind) && (
        <div className="waltz">
          {[1, 2, 3].map((x) => (
            <b key={x} className={i % 3 === x - 1 ? 'on' : ''}>
              {x}
            </b>
          ))}
        </div>
      )}
      <p>{action(g, h)}</p>
      <button onClick={() => play(!on)}>{on ? '暂停动作' : '播放动作'}</button>
      <button
        onClick={() => {
          play(false)
          tick(step + 1)
        }}
      >
        下一动作
      </button>
    </div>
  )
}
// Only compare attacks from the same hand in this exact score slice.
function ListeningCheck({ part }) {
  const [answer, set] = useState(null)
  const hand = part[0].notes.some((n) => n.hand === '右手') ? '右手' : '左手'
  const tops = part
    .slice(0, 12)
    .map((g) =>
      Math.max(...g.notes.filter((n) => n.hand === hand).map((n) => n.m)),
    )
    .filter(Number.isFinite)
  if (tops.length < 2) return null
  const move = Math.sign(tops[1] - tops[0])
  return (
    <details className="ear110">
      <summary>听辨练习 · {hand}声部</summary>
      <p>听这一段{hand}最先弹出的两组音。每组只听最高音，第二次往哪里走？</p>
      <div>
        {['向下', '同音', '向上'].map((x, i) => (
          <button
            key={x}
            aria-pressed={answer === i - 1}
            onClick={() => set(i - 1)}
          >
            {x}
          </button>
        ))}
      </div>
      <p role="status">
        {answer == null
          ? ''
          : answer === move
            ? '听对了。' +
              name(tops[0]) +
              ' 到 ' +
              name(tops[1]) +
              '，试着哼出这两个音。'
            : '再听一次，先哼住第一个音，再和第二个比较。'}
      </p>
    </details>
  )
}
export default function Journey({
  work,
  lesson,
  seq,
  cfg,
  listen,
  hide,
  heard,
  choose,
  initial = 0,
  task,
  onStep,
}) {
  const [phase, setPhase] = useState(heard && initial === 0 ? 1 : initial)
  function select(i) {
    setPhase(i)
    onStep(i)
  }
  const [index, locate] = useState(0),
    [len, width] = useState(4)
  const [title, from, to, hand, goal, kind] = lesson
  const part = task ? lessonTask(seq, task) : seq
  const short = part.slice(0, Math.min(6, part.length))
  const notes = [...new Set(part.flatMap((g) => g.keys))].sort((a, b) => a - b)
  const meter =
    work.meter ||
    (['arabesque', 'turca'].includes(work.id)
      ? 2
      : ['minuet', 'minor', 'leaf'].includes(work.id) ||
          work.id.startsWith('elise')
        ? 3
        : 4)
  const drill = !task && simple.includes(kind) ? { type: 'drill', kind } : null
  const offset = Math.min(index * len, seq.length - 1)
  const jump = (a, b, options = {}) => {
    const start = seq.findIndex((g) => g.bar >= a),
      end = seq.findLastIndex((g) => g.bar <= b) + 1
    if (start >= 0 && end > start)
      choose({ type: 'slice', start, end }, 0, options)
  }
  return (
    <section className="journey">
      <small>
        {work.title}　{part[0].bar} – {part.at(-1).bar} 小节 ·{' '}
        {new Set(seq.flatMap((g) => g.notes.map((n) => n.hand))).size === 2
          ? '双手'
          : seq[0].notes[0].hand}
      </small>
      <h2>{title}</h2>
      <div className="steps" role="group" aria-label="七阶段学习">
        {phases.map((p, i) => (
          <button key={p} aria-pressed={phase === i} onClick={() => select(i)}>
            {p}
          </button>
        ))}
      </div>
      <p>{goal}</p>
      {work.id === 'moonlight' && kind === '三连音' && (
        <p>练习时每个拍点重复三次短音。四下拍点，共十二个起音。</p>
      )}
      {phase === 0 && (
        <>
          <button className="outlined" onClick={() => listen(false)}>
            <Icon i="listen" />
            聆听本段
          </button>
          <Voice cfg={cfg} text={goal} />
          {kind === '表情' && (
            <button onClick={() => listen(true)}>对照聆听 · 均匀力度</button>
          )}
          <p>
            先听开头，试着哼出收尾。
            {kind === '对照'
              ? '比较两次回答，找出完全相同的两小节。'
              : '听完再看琴键，找出第一组音。'}
          </p>
          <ListeningCheck
            key={part[0].q + ':' + part.length + title}
            part={part}
          />
          <div className="motion">
            {short.map((x, i) => (
              <div key={i}>
                {x.notes.map((n) => (
                  <b key={n.id} className={n.hand}>
                    {name(n.m)}
                  </b>
                ))}
              </div>
            ))}
          </div>
        </>
      )}
      {phase === 1 && (
        <>
          <h3>找一找 · 本段共 {notes.length} 个键</h3>
          <p>{notes.map(name).join('、')}</p>
          <p>
            从最低音向右逐个找。黑键按升号显示，谱上的降号可能指向同一个键。
          </p>
          <button
            className="outlined"
            onClick={() =>
              choose(
                { type: 'keys', scope: task?.type === 'slice' ? task : null },
                0,
              )
            }
          >
            按顺序找键
          </button>
          <button
            onClick={() =>
              choose(
                { type: 'keys', scope: task?.type === 'slice' ? task : null },
                2,
              )
            }
          >
            只看音名找键
          </button>
        </>
      )}
      {phase === 2 && (
        <>
          <small>
            {drill ? '专项动作 · 独立练习' : '本段开头 · 动作慢放'}
            　蓝为左手，绿为右手
          </small>
          <Demonstrate
            seq={drill ? lessonTask(seq, drill) : short}
            cfg={cfg}
            meter={meter}
            kind={kind}
            study={work.id}
          />
          {kind === '三连音' && (
            <button
              className="outlined"
              onClick={() => choose({ type: 'triplets' }, 3, { speed: 80 })}
            >
              试弹一拍三音 · 原创节奏练习
            </button>
          )}
          {drill && (
            <>
              <p>{cues[kind]}</p>
              <button className="outlined" onClick={() => choose(drill, 0)}>
                试弹专项动作
              </button>
            </>
          )}
          {cfg.fingers && !['study-5', 'study-6'].includes(work.id) && (
            <>
              <FingerGuide />
              <small>按手型调整，感觉紧绷就停下。指法未经钢琴教师终审。</small>
            </>
          )}
        </>
      )}
      {phase === 3 && (
        <>
          <h3>练小段，再接起来</h3>
          <div>
            {[2, 4, 8].map((x) => (
              <button
                key={x}
                aria-pressed={len === x}
                onClick={() => {
                  width(x)
                  locate(0)
                }}
              >
                每段 {x} 组
              </button>
            ))}
          </div>
          <label>
            第 {index + 1} 段 · 第 {seq[offset].bar} 小节
            <input
              aria-label="选择短段"
              type="range"
              min="0"
              max={Math.floor((seq.length - 1) / len)}
              value={index}
              onChange={(e) => locate(+e.target.value)}
            />
          </label>
          <p>
            {seq
              .slice(offset, offset + len)
              .map((g) => g.keys.map(name).join(' + '))
              .join(' → ')}
          </p>
          <button
            className="outlined"
            onClick={() =>
              choose(
                {
                  type: 'slice',
                  start: offset,
                  end: Math.min(offset + len, seq.length),
                },
                0,
              )
            }
          >
            练这一段
          </button>
          {offset + len < seq.length && (
            <button
              onClick={() =>
                choose(
                  {
                    type: 'slice',
                    start: offset,
                    end: Math.min(offset + 2 * len, seq.length),
                  },
                  0,
                )
              }
            >
              连上下一段
            </button>
          )}
          {hand === '双手' &&
            ['左手', '右手']
              .filter((h) => seq.some((g) => g.notes.some((n) => n.hand === h)))
              .map((h) => (
                <button key={h} onClick={() => choose(null, 0, { hand: h })}>
                  单练{h}
                </button>
              ))}
          {kind === '和声' && (
            <details open>
              <summary>按和声循环</summary>
              {Array.from({ length: to - from + 1 }, (_, i) => (
                <button
                  key={i}
                  onClick={() => jump(from + i, from + i, { loop: true })}
                >
                  第 {from + i} 小节
                </button>
              ))}
            </details>
          )}
          {kind === '对照' &&
            [
              [5, 6],
              [7, 8],
            ].map(([a, b]) => (
              <button key={a} onClick={() => jump(a, b)}>
                听练 {a}–{b} 小节
              </button>
            ))}
          {kind === '扩展' &&
            (joins[work.id] || [])
              .filter(([a, b]) => a >= from && b <= to)
              .map(([a, b]) => (
                <button key={a} onClick={() => jump(a, b)}>
                  衔接 {a}–{b} 小节
                </button>
              ))}
          <button onClick={() => choose(null, 0)}>连弹本课</button>
        </>
      )}
      {phase === 4 && (
        <>
          <p>
            预备 {meter} 拍后开始。每小节数 {meter}{' '}
            拍，第一拍稍重。麦克风跟弹时用视觉节拍。速度可在底栏继续微调。
          </p>
          {[50, 65, 80, 90, 100].map((speed) => (
            <button key={speed} onClick={() => choose(task, 3, { speed })}>
              {speed}% · {Math.round((work.tempo * speed) / 100)} BPM
            </button>
          ))}
        </>
      )}
      {phase === 5 && (
        <>
          <p>每遍只减少一项帮助。卡住时回到同一段，不用从头练。</p>
          <button onClick={() => choose(task, 1)}>隐藏下一组</button>
          <button onClick={() => choose(task, 2)}>隐藏高亮，保留音名</button>
          {(!task || task.type === 'slice') && (
            <button onClick={() => choose(task, 5)}>只看乐谱</button>
          )}
        </>
      )}
      {phase === 6 && (
        <>
          <p>
            按自己的速度独立弹奏，结束后再看反馈。两次连续、无错、无待确认、无长停顿的本课独奏才能标记掌握。短段和专项练习单独计入档案。
          </p>
          {task?.type === 'slice' && (
            <button onClick={() => choose(task, 4)}>独立完成这一段</button>
          )}
          <button className="outlined" onClick={() => choose(null, 4)}>
            独立完成本课
          </button>
        </>
      )}
      {task && (
        <p>
          当前为局部练习。
          <button onClick={() => choose(null, 0)}>回到本课</button>
        </p>
      )}
      <div className="journeyFoot">
        <button className="primary" onClick={hide}>
          {heard ? '尝试弹奏' : '查看乐谱并尝试'}
        </button>
        {phase < 6 && (
          <button onClick={() => select(phase + 1)}>
            下一步 · {phases[phase + 1]}
          </button>
        )}
      </div>
    </section>
  )
}
export function Review({ r, w, history, open }) {
  if (!w || r.chapter < 0 || !r.edition || !w.lessons[r.chapter]?.[5])
    return null
  const level = rank(w, r.chapter, history)
  const { problem, repeats, breaks, intervals } = practiceSummary(r)
  const lesson = w.lessons[r.chapter]
  const achieved = {
    找键: '能从 C4 定位到 A4。试着按相反顺序找到这些键。',
    重复: '同一个键上的每一下都重新起音了。再听两次触键之间有没有突兀的空隙。',
    级进: '已按顺序走过相邻琴键。再听前一键松开和下一键落下是否衔接。',
    分解: '已按顺序弹开和弦。再听最低音延续时上方各音是否均匀。',
    交替: '已分清相邻的黑白键。让两次触键的声音一样清楚。',
    三拍: '已弹出这组舞步。再数三拍，听第一拍能否自然带出后两拍。',
    保持: '已找到各次进入的落点。再对谱听长音是否保持到换音前。',
    合手: '已匹配这段两手的落点。接下来听旋律能否清楚地浮在伴奏上。',
    交接: '已找到两手交替的顺序。换手时再听一次，检查有没有突然加重。',
    表情: '音符已匹配。再听句末的收束，比较自己的触键和示例。',
  }[lesson[5]]

  const mistake = r.errors.find((e) => e.bar === problem)?.reason
  const advice = {
    八度错误: '音名相同但位置不同。先找 C4，再数到目标所在的那一组。',
    和弦缺音: '没有收齐同时起音。先把每个键单独找出来，再让手指一起落下。',
    过早起音: '这一拍抢先了。先随视觉拍点数拍，再加入琴音。',
    过晚起音: '起音落在拍点之后。提前把手移到下一个落点。',
    乐句停顿: '在停住的地方之前开始，先把前后两组接起来。',
    多余音符: '多出了琴音。慢速分手试一次，听是否碰到相邻键。',
    遗漏音符: '有一组没有匹配到。先在等待模式下逐组核对。',
    错误音高: '对照目标和实弹音名，先定位第一个不同的键。',
  }[mistake]
  const stage =
    r.taskClean && r.task?.type === 'keys'
      ? '学习动作'
      : r.taskClean && r.task?.type === 'slice'
        ? '加入节奏'
        : level >= 3
          ? '独立完成'
          : level >= 2
            ? '减少辅助'
            : '分段练习'
  const start = (phase, task) =>
    open(w, {
      chapter: r.chapter,
      bar: lesson[1],
      from: lesson[1],
      end: lesson[2],
      hand: task ? r.hand : lesson[3],
      mode: '等待跟弹',
      guided: true,
      phase,
      task,
    })
  return (
    <section className="reviewNote">
      <h3>{r.task ? '专项练习' : ranks[level]}</h3>
      <p>
        {r.pass
          ? '本次完整弹出了「' + lesson[0] + '」。'
          : r.taskClean
            ? '这段练习已连贯匹配，试着放回原句。'
            : '本次匹配了 ' + r.coverage + ' 组。'}
        {r.pass && achieved}
        {level === 4 && w.id === 'elise' && r.chapter === 5
          ? '主要主题已掌握。全曲另有对比段与快速段。'
          : ''}
        {level === 4 && r.chapter === w.lessons.length - 1 && r.pass
          ? w.rows
            ? '本项练习已稳定掌握。'
            : '整首曲目已掌握。'
          : ''}
      </p>
      <p>
        {problem
          ? '优先复习第 ' + problem + ' 小节。'
          : r.stats.pending
            ? '有琴音暂未确认。先单音复测，再尝试同一段。'
            : r.pass
              ? level === 4
                ? w.lessons[r.chapter + 1]
                  ? '可以继续下一课，稍后再连起来复习。'
                  : '试着录下完整演奏，回听句尾与声部平衡。'
                : level === 3
                  ? '隔天再独立弹一遍，检查是否稳定。'
                  : '下一步可尝试' + stage + '。'
              : '先放慢速度，练稳一小段再连接。'}
        {advice}
        {repeats > 0 ? '相邻正确起音中有 ' + repeats + ' 次同音重击。' : ''}
      </p>
      {intervals >= 3 && (
        <p>
          按谱面时值折算，
          {breaks.length
            ? '第 ' +
              [...new Set(breaks.map((x) => x.bar))].join('、') +
              ' 小节有较慢的衔接。'
            : '未发现明显拖长的衔接。'}
          间隔超过本次中位数的 1.6 倍仅供复听，未扣分。
        </p>
      )}
      {problem && (
        <button
          className="outlined"
          onClick={() =>
            open(w, {
              bar: problem,
              from: problem,
              end: problem,
              hand: r.hand,
              slow: true,
              savedLoop: true,
            })
          }
        >
          半速循环第 {problem} 小节
        </button>
      )}
      {r.task?.type === 'slice' && r.task.end < r.fullCount && (
        <button
          onClick={() =>
            start(3, {
              type: 'slice',
              start: r.task.end,
              end: Math.min(r.fullCount, 2 * r.task.end - r.task.start),
            })
          }
        >
          练下一短段
        </button>
      )}
      {r.taskClean && r.task?.type === 'slice' && (
        <button
          onClick={() =>
            start(
              r.stage === 3
                ? 5
                : r.stage === 1 || r.stage === 2 || r.stage === 5
                  ? 6
                  : 4,
              r.task,
            )
          }
        >
          继续巩固这一段
        </button>
      )}
      <button onClick={() => start(phases.indexOf(stage), null)}>
        回到本课 · {stage}
      </button>
    </section>
  )
}
