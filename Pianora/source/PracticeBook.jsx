import React, { useState } from 'react'
import { weekly, ratio, summarize, trouble, retrySection } from './practice'
import { Icon } from './art'
import { name } from './audio'
function elapsed(s) {
  const t = Math.round(s)
  return Math.floor(t / 60) + ' 分 ' + (t % 60) + ' 秒'
}
export function Notebook({ history, all, open, review }) {
  const [selected, select] = useState(6)
  const days = weekly(history)
  const d = days[selected]
  const max = Math.max(1, ...days.map((day) => day.seconds))
  const issues = review
    ? trouble(history).filter((row) => all.find((w) => w.id === row.id))
    : []
  return (
    <section className="notebook">
      <div className="line">
        <h2>近七日练习</h2>
        <small>
          {d.label}　{elapsed(d.seconds)}
        </small>
      </div>
      <div className="days">
        {days.map((day, i) => (
          <button
            key={day.start}
            aria-pressed={selected === i}
            onClick={() => select(i)}
            aria-label={day.label + ' ' + elapsed(day.seconds)}
          >
            <span>
              <i style={{ height: (100 * day.seconds) / max + '%' }} />
            </span>
            <small>{day.label}</small>
          </button>
        ))}
      </div>
      {d.sessions ? (
        <div className="measures">
          <span>
            音组匹配 <b>{ratio(d.hit, d.attempts)}</b>
          </span>
          <span>
            和弦完整 <b>{ratio(d.complete, d.chords)}</b>
          </span>
          <span>
            固定拍合拍 <b>{ratio(d.within, d.timed)}</b>
          </span>
        </div>
      ) : (
        <p>当天没有开始新的练习。</p>
      )}
      <details>
        <summary>查看七日表现</summary>
        <small>
          时长按本地日期划分。演奏指标按开始日汇总，待确认音组不计，无有效样本显示横线。
        </small>
        <table>
          <thead>
            <tr>
              <th>日期</th>
              <th>匹配</th>
              <th>和弦</th>
              <th>合拍</th>
            </tr>
          </thead>
          <tbody>
            {days.map((x) => (
              <tr key={x.start}>
                <td>{x.label}</td>
                <td>{ratio(x.hit, x.attempts)}</td>
                <td>{ratio(x.complete, x.chords)}</td>
                <td>{ratio(x.within, x.timed)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      {issues.length > 0 && (
        <>
          <h2>难点复习</h2>
          <small>
            同一声部同一小节累计两次错误后加入。完整无错通过或连续两轮无错后移出。
          </small>
          {issues.map((row) => {
            const w = all.find((w) => w.id === row.id)
            return (
              <button
                key={JSON.stringify([row.id, row.bar, row.hand])}
                className="entry"
                onClick={() => open(w, retrySection(row, w))}
              >
                <div>
                  <h3>
                    {w.title} · 第 {row.bar} 小节
                  </h3>
                  <p>
                    {row.hand}　{row.reason}等共 {row.n} 次　半速循环
                  </p>
                </div>
                <Icon i="arrow" />
              </button>
            )
          })}
        </>
      )}
      <h2>练习记录</h2>
    </section>
  )
}
export function NoteAnalysis({ report }) {
  if (!report.observations?.length) return null
  const s = summarize(report.observations)
  const latency = report.events
    .filter(
      (e) =>
        !e.off &&
        e.m &&
        e.source === 'mic' &&
        Number.isFinite(e.capture) &&
        e.feedback >= e.capture,
    )
    .map((e) => e.feedback - e.capture)
    .sort((a, b) => a - b)
  const errors = report.observations.filter((e) => e.verdict !== '正确')
  return (
    <details className="noteAnalysis">
      <summary>逐音核对 · 匹配 {s.correct} 音</summary>
      <p>
        实弹音命中率 {ratio(s.correct, s.correct + s.extra)}　目标音覆盖率{' '}
        {ratio(s.correct, s.correct + s.missed)}
      </p>
      <p>
        已判定 {s.attacks} 组　多出 {s.extra} 音　缺少 {s.missed} 音　未计{' '}
        {s.unknown} 组
      </p>
      <small>
        每次尝试分别统计。命中率以实际弹出的音为分母，覆盖率以本次尝试的目标音为分母。待确认整组排除。即使单音命中，缺音和弦也不能通过。
      </small>
      {latency.length > 0 && (
        <p>
          起音到界面反馈 P95 约{' '}
          {Math.round(latency[Math.ceil(latency.length * 0.95) - 1])} ms ·{' '}
          {latency.length} 音（含和弦等待）
        </p>
      )}
      {report.events.some((e) => e.audit) && (
        <details>
          <summary>麦克风识别链路 · 置信度不代表准确率</summary>
          <small>
            实弹真值需同步 MIDI 或人工核对。此处显示检测值与谱面目标。
          </small>
          {report.events
            .filter((e) => e.audit)
            .map((e, i) => (
              <p key={i}>
                第 {e.bar} 小节 · {e.id} · 目标 {e.target?.map(name).join('、')}
                <br />
                {Object.entries({
                  初判: e.audit.raw,
                  复核: e.audit.temporal,
                  过滤后: e.audit.filtered,
                }).map(
                  ([k, rows]) =>
                    rows && (
                      <span key={k}>
                        {k}{' '}
                        {rows
                          .map(
                            ([m, v]) =>
                              name(m) + ' ' + Math.round(v * 100) + '%',
                          )
                          .join(' / ') || '无'}
                        <br />
                      </span>
                    ),
                )}
                起音 {Math.round(e.onsetConfidence * 100)}% ·{' '}
                {Math.round(e.done - e.capture)} ms · {name(e.m)}{' '}
                {e.feedbackState} · {e.verdict}
              </p>
            ))}
        </details>
      )}
      {errors.map((e, i) => (
        <p key={i}>
          第 {e.bar} 小节 · {e.verdict}
          <br />
          目标 {e.expected.map(name).join('、')}　已确认{' '}
          {e.played.map(name).join('、') || '无'}{' '}
          {e.pending.length ? '　待确认 ' + e.pending.map(name).join('、') : ''}
        </p>
      ))}
    </details>
  )
}
