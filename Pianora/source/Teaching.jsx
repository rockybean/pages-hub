import { black } from './pitch.js'
import { Path } from './Path'
import React, { useState, useEffect } from 'react'
import { works } from './score'
import { Icon } from './art'
import { Voice } from './soundscape'
import { name } from './audio'
export const topics = [
  [
    '读谱与定位',
    0,
    1,
    2,
    '右手',
    '先找到两个黑键左边的中央 C，再向右数到 G。开头两个 C 与两个 G 各弹两次。',
    '位置',
  ],
  [
    '稳定节拍',
    1,
    1,
    4,
    '右手',
    '跟着四拍预备进入。第 4 小节的短 D 要等附点 E 完成，避免抢拍。',
    '节拍',
  ],
  [
    '手指独立',
    0,
    1,
    2,
    '右手',
    '弹两次 C 时让琴键回升，再发力。四指重复 G 时，保持小指自然弯曲。',
    '重复',
  ],
  [
    '连奏与断奏',
    1,
    1,
    2,
    '右手',
    '先让 E、F、G 像说一句话一样接上，再试短促离键。比较两种触键的间隙。听辨和动作请自行检查。',
    '连断',
  ],
  [
    '左右手协调',
    0,
    1,
    2,
    '双手',
    '第一拍两个 C 同时落键，右手重复时左手保持，到下一小节才换 F。',
    '协调',
  ],
  [
    '音阶与琶音',
    2,
    1,
    2,
    '右手',
    '这里的上行跳过相邻音阶音。用 1、3、5 指依次弹 G、C、E，再回到 G。',
    '琶音',
  ],
  [
    '和弦',
    2,
    35,
    35,
    '双手',
    '先读末小节纵向重叠的音，双手准备好再一起落下。避免把末和弦拆成琶音。',
    '和弦',
  ],
  [
    '力度与声部平衡',
    1,
    5,
    8,
    '双手',
    '右手 E 开始第二句，左手贴键。让右手自然走向高点再收回 C，自听旋律是否清楚。',
    '力度',
  ],
  [
    '踏板',
    2,
    1,
    2,
    '双手',
    '第一组音落下后踩下踏板，进入下一和声时松开再踩。MIDI 任务需要收到踩下与松开，麦克风仅检查音高。',
    '踏板',
  ],
  [
    '音乐表现',
    1,
    13,
    16,
    '双手',
    '把第 13 小节当作主题再现。到末音时放松手腕，听 C 如何收束，留出呼吸。',
    '呼吸',
  ],
]
export function technique(i) {
  const [title, k, bar, end, hand, goal, kind] = topics[i]
  return {
    work: works[k],
    opts: {
      bar,
      from: bar,
      end,
      hand,
      skill: i,
      mode: i === 1 ? '固定速度' : '等待跟弹',
      guided: true,
    },
    title,
    goal,
    kind,
  }
}
export const planned = [
  ['玛丽有只小羊羔', '将短句分成听、读、背三遍，逐次检查同音是否重新起音。'],
  ['两只老虎', '比较前后两句的重复，遮住后句再凭记忆接奏。'],
  ['伦敦桥', '圈出相同音型，先用指法提示，第二遍关闭提示复奏。'],
  ['生日歌', '先拍出弱起的预备动作，单独练习大跳的落键位置。'],
  ['铃儿响叮当', '检查每次重复起音，在稳定后逐级提速。'],
  ['友谊地久天长', '用预备拍衔接弱起，比较长句尾音的保持与过早收束。'],
  ['绿袖子', '先听出复合拍重心，再让伴奏轻于长旋律。'],
  ['美丽的梦中人', '比较两个不同的力度层次，在旋律换气时保持低音脉冲。'],
  ['G 小调小步舞曲', '辨认临时记号，对照大调舞曲听小调色彩。'],
  ['旋律', '连奏旋律时记录换指断点，再接上轻柔和声。'],
  ['坦诉', '比较同一句渐强与渐弱的方向，听伴奏是否掩盖旋律。'],
  ['C 大调小奏鸣曲', '将音阶换指连成古典乐句，处理句尾轻触键。'],
  ['F 大调小奏鸣曲', '找出双手共同进入的拍点，循环练音型转换。'],
  ['D 大调卡农', '先维持低音和声循环，再逐层加入上方织体。'],
  ['A 小调圆舞曲', '保持左手三拍重心，对照右手的弹性速度。'],
  ['C 大调前奏曲 Op.28 No.1', '按手位拆出快速单元，合并后检查音流方向。'],
  ['E 小调前奏曲', '追踪伴奏移动的和弦音，弱奏时保留长句张力。'],
  ['土耳其进行曲', '先听清装饰音的落点，短段重复触键，逐次提速。'],
  ['降 E 大调夜曲', '先确定旋律骨架，再放回装饰音与呼吸变化。'],
  ['梦幻曲', '逐个声部聆听，比较和弦中不同的旋律层次。'],
  ['月光 · 德彪西', '拆解复杂和弦，比较换踏板前后的音色与共鸣。'],
  ['幻想即兴曲', '先分手建立四对三的共同落点，再合并短句与抒情段。'],
]
export function Courses({ open, history }) {
  return (
    <>
      <div className="kicker">Piano Studies</div>
      <h1>专业课程</h1>
      <Path open={open} history={history} />
      <h2>曲目专项</h2>
      <p>按技术选择练习。进入后先看谱、聆听，再用自己的钢琴完成任务。</p>
      <div className="studies">
        {topics.map(([title, k, bar, end, hand, goal, kind], i) => {
          const done = history.some((h) => h.skill === i && h.pass)
          return (
            <button
              key={title}
              onClick={() => {
                const t = technique(i)
                open(t.work, t.opts)
              }}
            >
              <div>
                <small>
                  {works[k].title} · {bar} – {end} 小节 · {hand}
                </small>
                <h2>{title}</h2>
                <p>{goal}</p>
              </div>
              <Icon i={done ? 'check' : 'arrow'} />
            </button>
          )
        })}
      </div>
    </>
  )
}
const quiz = {
  elise: ['开头 E5 左边紧挨着哪一键？', 'D♯5', 'D5', '这两个键只相隔半音。'],
  minuet: [
    '开头的 D5 落在哪一拍？',
    '第一拍',
    '第三拍',
    '第一拍稳，后面两拍用短音轻轻带过。',
  ],
  star: [
    '开头的两个 C 怎样发声？',
    '松键后重新触键',
    '一直按住',
    '只有新的击弦才能让重复音清楚。',
  ],
  ode: [
    '主题开始的 E、F、G 如何移动？',
    '依次上行',
    '隔键跳进',
    '这是相邻白键的级进。',
  ],
  bach: [
    '开头右手的 G、C、E 怎样弹？',
    '依次弹出',
    '同时弹下',
    '这里是分解和弦，留意每个十六分音符。',
  ],
}
function Movement({ kind, unit, active, step }) {
  const notes = unit.flatMap((g) => g.keys)

  const low = Math.max(21, Math.floor(Math.min(...notes) / 12) * 12)
  const high = Math.min(108, Math.ceil(Math.max(...notes) / 12) * 12 + 2)
  const keys = Array.from({ length: high - low + 1 }, (_, i) => low + i)
  const white = keys.filter((m) => !black(m))
  const w = 400 / white.length
  const draw = (m) => {
    const sharp = black(m),
      hit = active.notes.find((x) => x.m === m),
      x = w * white.filter((k) => k < m).length - (sharp ? w * 0.31 : 0)
    return (
      <g key={m} transform={'translate(' + x + ' 0)'}>
        <rect
          key={hit ? step : -1}
          className={hit ? 'down' : ''}
          width={w * (sharp ? 0.62 : 1)}
          height={sharp ? 46 : 76}
          rx="2"
          fill={
            hit
              ? hit.hand === '左手'
                ? '#7795ae'
                : '#597e66'
              : sharp
                ? '#342f27'
                : '#fffdf6'
          }
          stroke="#9b927f"
          strokeWidth=".8"
        />
        {!sharp && m % 12 === 0 && (
          <text
            x={w / 2}
            y="69"
            fontSize="10"
            textAnchor="middle"
            fill={hit ? 'white' : '#77664d'}
          >
            {name(m)}
          </text>
        )}
      </g>
    )
  }
  return (
    <svg
      role="img"
      aria-label={'动作讲解 · ' + kind}
      viewBox="0 -26 400 109"
      className={'lessonKeys ' + kind}
    >
      {kind === '连断' ? (
        <path
          d="M10 -4Q100 -40 190 -4 M215 -10h25m20 0h25m20 0h25m20 0h25"
          stroke="#365b4c"
          strokeWidth="2"
          fill="none"
        />
      ) : ['力度', '呼吸'].includes(kind) ? (
        <>
          <path
            d="M2 -4Q205 -36 398 -4"
            stroke="#b39a6d"
            strokeWidth="1.5"
            fill="none"
          />
          <circle
            cx={2 + (396 * unit.indexOf(active)) / 7}
            cy={-4 - 16 * Math.sin((unit.indexOf(active) * Math.PI) / 7)}
            r="4"
            fill="#365b4c"
          />
        </>
      ) : kind === '节拍' ? (
        [0, 1, 2, 3].map((i) => (
          <circle
            key={i}
            cx={50 + i * 100}
            cy="-13"
            r={i === 0 ? 8 : 6}
            fill={i === Math.floor(active.q) % 4 ? '#365b4c' : '#dacfba'}
          />
        ))
      ) : null}
      {white.map(draw)}
      {keys.filter(black).map(draw)}
    </svg>
  )
}
export function Coach({ lesson, topic, work, seq, cfg, listen, hide, heard }) {
  const [answer, choose] = useState(null),
    [step, tick] = useState(0)
  const title = topic?.title || lesson[0],
    goal = topic?.goal || lesson[4],
    kind =
      topic?.kind ||
      (/重复|白键/.test(title)
        ? '重复'
        : /双手|交接|支撑|左手/.test(title)
          ? '协调'
          : /终止|呼吸|句尾/.test(title)
            ? '呼吸'
            : work.id === 'bach'
              ? '琶音'
              : work.id === 'ode'
                ? '连奏'
                : '乐句')
  const unit = seq.slice(0, 8),
    active = unit[step % unit.length],
    [q, a, b, why] = quiz[work.id] || []
  const showQuiz =
    q && seq[0].bar === 1 && seq[0].notes.some((x) => x.hand === '右手')
  useEffect(() => {
    if (!cfg.motion || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return
    const timer = setTimeout(
      () => tick((x) => x + 1),
      Math.max(
        340,
        Math.min(
          1350,
          (((unit[(step % unit.length) + 1]?.q ?? active.q + 1) - active.q) *
            60000) /
            work.tempo,
        ),
      ),
    )
    return () => clearTimeout(timer)
  }, [cfg.motion, kind, step])
  return (
    <>
      <small>
        {work.title} · 第 {seq[0].bar} – {seq.at(-1).bar} 小节
      </small>
      <h2>{title}</h2>
      <p>{goal}</p>
      <div className="row">
        <button className="outlined" onClick={listen}>
          <Icon i="listen" />
          聆听本段
        </button>
        <Voice cfg={cfg} text={goal} />
      </div>
      <h3>观察重点 · {kind}</h3>
      <Movement {...{ kind, unit, active, step }} />
      <div className={'motion ' + kind}>
        {unit.map((g, i) => (
          <div
            key={i}
            className={g === active ? 'hit' : ''}
            style={{
              '--lift': Math.sin((Math.PI * i) / unit.length) * 14 + 'px',
            }}
          >
            {g.notes.map((n) => (
              <b key={n.id} className={n.hand}>
                {name(n.m)}
              </b>
            ))}
          </div>
        ))}
      </div>
      <small>起音顺序示意　蓝色为左手，绿色为右手</small>
      {kind === '踏板' && <p>低音落下　→　踩住　→　换和声时松开　→　再踩</p>}
      {cfg.fingers && <FingerGuide />}
      {showQuiz && (
        <>
          <h3>{q}</h3>
          {(work.id === 'ode' ? [a, b] : [b, a]).map((x) => (
            <button
              key={x}
              className={answer === x ? 'on' : ''}
              onClick={() => choose(x)}
            >
              {x}
            </button>
          ))}
          {answer && (
            <p>
              {answer === a ? '答对了。' : '再看一眼开头。'}
              {why}
            </p>
          )}
        </>
      )}
      <p>
        从第一组开始，匹配全部音组且没有确认的错音或遗漏。
        {kind === '节拍' ? '节奏合格率需达 80%。' : ''}
        音色、指法和触键体验请自行对照。
      </p>
      <button className="primary" onClick={hide}>
        {heard ? '尝试弹奏' : '查看乐谱并尝试'}
      </button>
    </>
  )
}

export function FingerGuide({ active, left }) {
  return (
    <details open={active != null || undefined}>
      <summary>建议指法 · 手指编号</summary>
      <svg viewBox="0 0 290 121" width="100%" style={{ maxHeight: 145 }}>
        {[0, 1].map((side) => (
          <g
            key={side}
            transform={
              side ? 'translate(162 0)' : 'translate(129 0) scale(-1 1)'
            }
            fill="#e3ddcd"
            stroke="#a59171"
          >
            <path d="M28 108Q-2 72 5 62Q12 56 30 77L29 22Q37 13 45 22L47 59V12Q56 2 64 12V57L68 20Q77 11 84 21V62L91 39Q102 30 106 44L98 89 83 109Z" />
            {[1, 2, 3, 4, 5].map((n, i) => (
              <text
                key={i}
                transform={
                  'translate(' +
                  [12, 37, 56, 76, 97][i] +
                  ' ' +
                  [75, 34, 23, 32, 51][i] +
                  ') scale(' +
                  (side ? 1 : -1) +
                  ' 1)'
                }
                textAnchor="middle"
                fill="#365b4c"
                stroke="none"
                className={
                  active === n && side === Number(!left) ? 'fingerActive' : ''
                }
                fontSize="13"
              >
                {n}
              </text>
            ))}
          </g>
        ))}
      </svg>
      <p>两手从拇指到小指依次为 1 至 5。按手型调整，麦克风无法识别实际用指。</p>
    </details>
  )
}
