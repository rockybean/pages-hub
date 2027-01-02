import React, { useState } from 'react'
import { paths, foundations } from './foundations'
import { edition, rank, ranks } from './learning'
export function Path({ open, history }) {
  const [path, pick] = useState(0)
  return (
    <section className="path105">
      <div className="filters">
        {paths.map((n, i) => (
          <button
            key={n}
            onClick={() => pick(i)}
            className={path === i ? 'on' : ''}
          >
            {n}
          </button>
        ))}
      </div>
      <p>
        {path === 3
          ? '拆分只练位置，不计齐奏通过。麦克风难以分辨密集和弦时，可改用 MIDI 或屏幕钢琴。'
          : '先看动作，再分段练习。独立测试隐藏提示。音高与节奏以演奏记录为准，触键和音色请回听。'}
      </p>
      {foundations
        .filter((w) => w.path === path)
        .map((w) => {
          const start = (opts = {}) =>
            open(w, {
              edition,
              mode: '等待跟弹',
              chapter: 0,
              from: 1,
              bar: 1,
              end: w.lessons[0][2],
              hand: '双手',
              ...opts,
            })
          return (
            <div className="studyLine" key={w.id}>
              <div>
                <h3>
                  {w.title} <small>{ranks[rank(w, 0, history)]}</small>
                </h3>
                <p>{w.intro}</p>
              </div>
              <div>
                {path === 3 && (
                  <button onClick={() => start({ savedTempo: 36 })}>
                    慢练
                  </button>
                )}
                {path === 3 && w.rows[0].length > 1 && (
                  <button
                    onClick={() => start({ task: { type: 'split', start: 0 } })}
                  >
                    拆分首组
                  </button>
                )}
                <button onClick={() => start({ mode: '考核', savedStage: 4 })}>
                  独立测试
                </button>
                <button
                  className="outlined"
                  onClick={() => start({ guided: true })}
                >
                  学习
                </button>
              </div>
            </div>
          )
        })}
    </section>
  )
}
