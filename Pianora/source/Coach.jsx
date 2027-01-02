import React, { useMemo, useState } from 'react'
import { Icon } from './art'
import { Voice } from './soundscape'
import {
  profile,
  states,
  levels,
  placement,
  testMode,
  drillOptions,
  reviews,
  reviewTask,
  weaknesses,
  recommend,
  songTask,
  repair,
} from './adaptive'
import { foundations } from './foundations'

function Task({ task, open }) {
  return (
    task && (
      <button className="advice" onClick={() => open(task.w, task.opts)}>
        <span>
          <b>{task.title}</b>
          <small>{task.why}</small>
        </span>
        <small>约 {task.time}</small>
        <Icon i="arrow" size={18} />
      </button>
    )
  )
}
export function Today({ open, go, plan, prefs, change }) {
  return (
    <section className="today">
      <div className="line">
        <h2>今日练习</h2>
        <button className="coachLink" onClick={() => go('钢琴助教')}>
          <Icon i="book" />
          {prefs.level == null ? '智能助教 · 可选评估' : '智能助教 · 能力档案'}
          <Icon i="arrow" size={16} />
        </button>
      </div>
      {plan.map((t) => (
        <div className="todayRow" key={t.key}>
          <Task task={t} open={open} />
          <button
            className="defer"
            onClick={() =>
              change({
                ...prefs,
                ignore: { ...prefs.ignore, [t.key]: Date.now() },
              })
            }
          >
            跳过
          </button>
        </div>
      ))}
      {!!Object.keys(prefs.ignore || {}).length && (
        <button onClick={() => change({ ...prefs, ignore: {} })}>
          恢复已跳过的建议
        </button>
      )}
    </section>
  )
}
export function PersonalSong({ work, history, prefs, open }) {
  return <Task task={songTask(work, history, prefs.level || 0)} open={open} />
}
function exam(i, assessment) {
  const w = foundations[i],
    mode = testMode(i)
  return {
    w,
    opts: { ...drillOptions(w, 0, mode), coach: { assessment, i } },
    title: w.title,
    why: w.intro,
    time: '1–2 分钟',
  }
}
function evaluate(prefs, history) {
  return placement(prefs.level).map((i) => {
    const t = exam(i, prefs.start)
    const r = history.find(
      (x) =>
        x.coach?.assessment === prefs.start &&
        x.coach.i === i &&
        x.mode === t.opts.mode &&
        x.chapter === 0 &&
        x.id === t.w.id &&
        !x.task,
    )
    const skip = prefs.skip?.includes(i)
    const done =
      !!r?.pass && !r.interrupted && !r.stats.pending && !r.unresolved
    return { i, t, r, skip, done }
  })
}
export function Coach({
  history,
  open,
  all,
  plan,
  go,
  change,
  prefs,
  showReport,
  cfg,
}) {
  const [input, setInput] = useState('')
  const skills = useMemo(() => profile(history, input), [history, input])
  const queue = useMemo(() => reviews(history, prefs.dates), [history, prefs])
  const weak = useMemo(() => weaknesses(history), [history])
  const examRows = evaluate(prefs, history)
  function edit({ r, key }, patch) {
    change({
      ...prefs,
      dates: { ...prefs.dates, [key]: { date: r.date, ...patch } },
    })
  }
  const first = examRows.find((x) => !x.done && !x.skip)
  return (
    <div className="tutor">
      <div className="line">
        <div>
          <div className="kicker">Practice Journal</div>
          <h1>我的钢琴助教</h1>
        </div>
        <button onClick={() => go('演奏档案')}>
          练习记录
          <Icon i="arrow" />
        </button>
      </div>
      <p>
        {history.length
          ? '已保存 ' +
            history.length +
            ' 次练习。各项能力按最近使用的输入方式分别分析，最多取八次相关练习，点击查看依据。'
          : '选择适合的起点。弹过一段后，助教会根据你的实际表现安排下一步。'}
      </p>
      <details
        className="placement"
        open={(prefs.level == null && !prefs.optOut) || !!first}
      >
        <summary>
          {prefs.level == null
            ? '选择起点 · 可选评估'
            : levels[prefs.level] +
              ' · 已通过 ' +
              examRows.filter((x) => x.done).length +
              ' / ' +
              examRows.length +
              ' 项'}
        </summary>
        <div className="chooser">
          {levels.map((l, j) => (
            <button
              className={prefs.level === j ? 'on' : 'outlined'}
              key={l}
              onClick={() => {
                if (j !== prefs.level)
                  change({
                    ...prefs,
                    start: Date.now(),
                    level: j,
                    optOut: false,
                    skip: [],
                  })
              }}
            >
              {l}
            </button>
          ))}
          <button
            onClick={() => {
              change({ ...prefs, level: null, optOut: true, skip: [] })
              go('琴房')
            }}
          >
            暂不评估，自由使用
          </button>
        </div>
        {examRows.length > 0 && (
          <>
            <p>
              先读任务，再点「听一听」看示例，最后点「开始跟弹」。可切换输入设备，独立识谱时会隐藏提示。
            </p>
            {examRows.map(({ t, i, r, skip, done }) => (
              <div key={i} className="testRow">
                <button onClick={() => open(t.w, t.opts)}>
                  <Icon i={done ? 'check' : 'keys'} />
                  <span>
                    {t.title}
                    <small>{t.why}</small>
                  </span>
                </button>
                {done ? (
                  <button onClick={() => showReport(r)}>已通过</button>
                ) : (
                  <>
                    <small>{skip ? '已跳过' : r ? '待重试' : '待评估'}</small>
                    <button
                      onClick={() =>
                        change({
                          ...prefs,
                          skip: skip
                            ? prefs.skip.filter((n) => n !== i)
                            : [...(prefs.skip || []), i],
                        })
                      }
                    >
                      {skip ? '恢复' : '跳过'}
                    </button>
                  </>
                )}
              </div>
            ))}
            <button
              onClick={() => change({ ...prefs, start: Date.now(), skip: [] })}
            >
              重新评估
            </button>
          </>
        )}
      </details>
      <div className="line">
        <h2>能力手账</h2>
        <select
          aria-label="能力来源"
          value={input}
          onChange={(e) => setInput(e.target.value)}
        >
          <option value="">各项最近输入</option>
          {['屏幕钢琴', '麦克风', 'MIDI'].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </div>
      <div className="abilities">
        {skills.map((x) => (
          <button disabled={!x.r} key={x.label} onClick={() => showReport(x.r)}>
            <b>{x.label}</b>
            <span>{states[x.level]}</span>
            <div className="rule">
              <i style={{ width: x.level * 25 + '%' }} />
            </div>
            <small>
              {x.r
                ? x.r.source +
                  ' · ' +
                  x.basis +
                  ' · 近期达标 ' +
                  x.good +
                  '/' +
                  x.n
                : '尚无有效演奏记录'}
            </small>
          </button>
        ))}
      </div>
      <p>
        屏幕演奏只说明触键任务表现，无法推断实体指法。麦克风无法测量按键时长或踏板深度。识别存疑或中断的练习不参与能力分级。
      </p>
      <details>
        <summary>如何判断掌握</summary>
        <p>
          完整覆盖目标、有效音符正确率至少 90%、没有长停顿，固定速度还需至少 85%
          在拍内。最近至少半数达标为初步掌握。最近两次均达标且有间隔一天以上的成功记录，才计为稳定。跨七天、有三次独奏或定拍成功且近期达标率至少
          85%，计为熟练。课程独立演奏另需通过无提示考核。
        </p>
      </details>
      <h2>薄弱小节</h2>
      {weak.length ? (
        weak.slice(0, 6).map(({ r, bar, n, reason }, i) => (
          <button
            className="weakLine"
            key={i}
            onClick={() =>
              open(
                all.find((x) => x.id === r.id),
                { bar, end: bar, hand: r.hand },
              )
            }
            disabled={!all.some((x) => x.id === r.id)}
          >
            {r.title} · 第 {bar} 小节 · {reason} {n} 次 · {r.source}{' '}
            {n >= 2 ? ' · 专项巩固' : ''}
            <Icon i="arrow" />
          </button>
        ))
      ) : (
        <p>暂时没有可定位的错误。</p>
      )}
      <h2>复习安排</h2>
      {!queue.length && <p>完成一课后，这里会安排当天巩固和间隔复习。</p>}
      {queue.map((item) => {
        const { key, r, due, skip } = item,
          t = reviewTask(
            item,
            all.find((x) => x.id === r.id),
          )
        if (!t) return null
        return (
          <div className="schedule" key={key}>
            <button onClick={() => open(t.w, t.opts)}>
              {r.title} · {r.course} · {r.source}
              <Icon i="arrow" />
            </button>
            <small>
              {skip
                ? '已跳过'
                : new Date(due).toLocaleString('zh-CN', {
                    month: 'short',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
            </small>
            <select
              aria-label={'调整复习时间 · ' + r.title}
              value=""
              onChange={(e) =>
                edit(item, {
                  due: Date.now() + Number(e.target.value) * 86400000,
                })
              }
            >
              <option value="" disabled>
                调整时间
              </option>
              {[0, 1, 3, 7, 14].map((n) => (
                <option key={n} value={n}>
                  {n ? n + ' 天后' : '现在'}
                </option>
              ))}
            </select>
            <button
              onClick={() =>
                edit(item, { due: Math.max(Date.now(), due) + 86400000 })
              }
            >
              延后一天
            </button>
            <button onClick={() => edit(item, { skip: !skip })}>
              {skip ? '恢复' : '跳过'}
            </button>
          </div>
        )
      })}
      <h2>接下来练什么</h2>
      {plan.map((t) => (
        <Task task={t} key={t.key} open={open} />
      ))}
      <button onClick={() => go('专业课程')}>
        自由选择课程
        <Icon i="arrow" />
      </button>
    </div>
  )
}
export function NextStep({ report: r, history, all, prefs, open, cfg }) {
  const tasks = evaluate(prefs, history),
    row = tasks.find((x) => x.r?.date === r.date),
    next = row?.done && tasks.find((x) => !x.skip && !x.done)
  if (r.interrupted || r.unresolved || r.stats?.pending)
    return (
      <p>
        本次有未确认或中断的输入，保留记录，不用于能力分级。请检查环境或切换输入再试。
      </p>
    )
  const weak = weaknesses(history).find((x) => x.r.date === r.date)
  const w = all.find((x) => x.id === r.id)
  const t =
    next?.t ||
    (weak && w && w.lessons.length && repair(weak, w, history)) ||
    (r.coach?.tag && recommend(history, all, prefs)[0])
  const words =
    row?.done && !next
      ? '本轮评估已结束。可以去能力手账查看练习建议。'
      : t
        ? t.why
        : r.pass && r.stage !== 4
          ? '这一段已经跟上了。接下来试着减少提示，再弹一遍。'
          : null
  return words ? (
    <section className="nextStep">
      <strong>{next ? '下一项评估' : t ? '助教建议' : '本次练习'}</strong>
      {t ? <Task task={t} open={open} /> : <p>{words}</p>}
      <Voice cfg={cfg} text={words} />
    </section>
  ) : null
}
