import { trouble, retrySection } from './practice'
import { edition, lessonMode, rank, ranks } from './learning'
import React, { useState } from 'react'
import { study } from './repertoire'
import { Cover, Icon } from './art'
import { duration, time, Heart } from './Music'
import { works } from './score'
import { planned, technique } from './Teaching'
import { Hall } from './Hall'
import { Voice } from './soundscape'
export const passed = (w, h) =>
  new Set(
    h
      .filter(
        (r) =>
          r.edition === edition && r.id === w.id && r.chapter >= 0 && r.pass,
      )
      .map((r) => r.chapter),
  )
export function lessonOptions(w, i) {
  const [, bar, end, hand] = w.lessons[i]
  return {
    edition,
    mode: lessonMode(w.lessons[i]),
    bar,
    from: bar,
    end,
    hand,
    chapter: i,
    guided: true,
  }
}
function progress(w, h) {
  return passed(w, h).size + ' / ' + w.lessons.length + ' 课已跟弹或独奏'
}
function Cards({ list, music, detail, learn, history }) {
  return (
    <section className="shelf">
      {list.map((w) => (
        <div
          className={'album' + (w.id === music.id ? ' currentTrack' : '')}
          key={w.id}
        >
          <button
            className="albumTitle"
            onClick={() => detail(w)}
            title={w.title + ' · ' + w.sub}
          >
            <Cover id={w.id} />
            <div>
              <small>
                {w.level}　·　{time(duration(w))}
              </small>
              <h2>{w.title}</h2>
              <em>{w.sub}</em>
              <p>{w.by}</p>
            </div>
          </button>
          <div className="line">
            <small title={progress(w, history)}>
              {progress(w, history).replace(' 课已跟弹或独奏', ' 课')}
            </small>
            <div>
              <Heart music={music} id={w.id} />
              <button
                onClick={() =>
                  music.listen(
                    w,
                    list.map((x) => x.id),
                  )
                }
              >
                <Icon i="listen" size={18} />
                聆听
              </button>
              <button className="on" onClick={() => learn(w)}>
                学习
              </button>
            </div>
          </div>
        </div>
      ))}
    </section>
  )
}
export function Library(props) {
  const { music, history } = props
  const saved = JSON.parse(sessionStorage.getItem('pianora.library') || '{}')
  const [query, find] = useState(saved.query || ''),
    [author, by] = useState(saved.author || ''),
    [level, lvl] = useState(saved.level || ''),
    [tab, filter] = useState(saved.tab || '全部')
  React.useEffect(() => {
    sessionStorage.setItem(
      'pianora.library',
      JSON.stringify({ query, author, level, tab }),
    )
  }, [query, author, level, tab])
  let list = works.filter(
    (w) =>
      (!level || w.level === level) &&
      (!author || w.by === author) &&
      [w.title, w.sub, w.by]
        .join('')
        .toLowerCase()
        .replaceAll(' ', '')
        .includes(query.toLowerCase().replaceAll(' ', '')),
  )
  if (tab === '收藏') list = list.filter((w) => music.fav.includes(w.id))
  if (tab === '已学习')
    list = list.filter((w) => history.some((r) => r.id === w.id))
  if (tab === '最近聆听')
    list = music.recent
      .map((id) => list.find((w) => w.id === id))
      .filter(Boolean)
  return (
    <>
      <div className="line">
        <div>
          <div className="kicker">Music Library</div>
          <h1>曲目图书馆</h1>
        </div>
        <div className="search">
          <Icon i="search" />
          <input
            type="search"
            aria-label="曲目搜索"
            value={query}
            onChange={(e) => find(e.target.value)}
            placeholder="搜索曲名或作曲家"
          />
        </div>
      </div>
      <div className="filters">
        {['全部', '已学习', '收藏', '最近聆听'].map((t) => (
          <button
            key={t}
            className={t === tab ? 'on' : ''}
            onClick={() => filter(t)}
          >
            {t}
          </button>
        ))}
        <select
          value={level}
          aria-label="难度"
          onChange={(e) => lvl(e.target.value)}
        >
          <option value="">全部难度</option>
          <option>启蒙</option>
          <option>初级</option>
          <option>中级</option>
          <option>高级</option>
        </select>
        <select
          value={author}
          aria-label="作曲家"
          onChange={(e) => by(e.target.value)}
        >
          <option value="">作曲家</option>
          {works
            .filter((w, i) => works.findIndex((x) => x.by === w.by) === i)
            .map((w) => (
              <option key={w.id}>{w.by}</option>
            ))}
        </select>
      </div>
      {list.length ? (
        <Cards {...props} list={list} />
      ) : (
        <p>这里暂时没有曲目。试试其他条件，或轻触爱心收藏作品。</p>
      )}
      {list.length > 0 && (
        <button
          className="outlined"
          onClick={() =>
            music.listen(
              list[0],
              list.map((x) => x.id),
            )
          }
        >
          <Icon i="play" />
          播放{tab === '收藏' ? '收藏' : '当前列表'}
        </button>
      )}
      <details className="planned">
        <summary>教学规划 · 另 {planned.length} 首待核验谱本</summary>
        <p>下列作品尚未开放播放与跟弹。</p>
        {planned.map(([title, t]) => (
          <p key={title}>
            <b>{title}</b>　{t}
          </p>
        ))}
      </details>
    </>
  )
}
export function Detail({ work: w, music, open, go, history, learn, cfg }) {
  const done = passed(w, history)
  return (
    <>
      <button onClick={() => go('曲目图书馆')}>
        <Icon i="back" />
        图书馆
      </button>
      <div className="biography">
        <Cover id={w.id} />
        <div>
          <small>
            {w.by}　·　{w.level}　·　{time(duration(w))}
          </small>
          <h1>
            {w.title} <Heart music={music} id={w.id} />
          </h1>
          <em>{w.sub}</em>
          <p>{w.intro}</p>
          <div className="actions">
            <button className="primary" onClick={() => music.listen(w)}>
              <Icon i="listen" />
              聆听演奏
            </button>
            <button className="outlined" onClick={() => learn(w)}>
              开始学习
            </button>
            <button onClick={() => open(w)}>自由练习</button>
            {w.id === 'elise' && (
              <button onClick={() => open(study, lessonOptions(study, 0))}>
                入门编配 · 主题片段
              </button>
            )}
          </div>
        </div>
      </div>
      <div className="line">
        <h2>学习路径 · {progress(w, history)}</h2>
        <Voice cfg={cfg} text={w.intro} />
      </div>
      <p>{w.source}</p>
      <small>
        按自己的水平选课。跟弹、独奏与掌握分别记录。指法建议尚未由钢琴教师终审。
      </small>
      {w.lessons.map(([title, a, b, h, text], i) => (
        <button
          className="entry"
          key={title}
          onClick={() => open(w, lessonOptions(w, i))}
        >
          <div>
            <small>
              第 {a} – {b} 小节 · {h}　{ranks[rank(w, i, history)]}
            </small>
            <h3>{title}</h3>
            <p>{text}</p>
          </div>
          <Icon i={done.has(i) ? 'check' : 'arrow'} />
        </button>
      ))}
    </>
  )
}
export function Home(props) {
  const {
    last,
    recent,
    history,
    open,
    go,
    all,
    level,
    setLevel,
    music,
    learn,
    cfg,
  } = props
  const rec = recent || works[level]
  const weak =
    cfg.review &&
    trouble(history).find((row) => all.some((w) => w.id === row.id))
  const w = weak && all.find((x) => x.id === weak.id)
  return (
    <>
      <div className="hero">
        <Hall />
        <section>
          <div className="kicker">
            {recent ? 'Continue learning' : 'Piano Studio'}
          </div>
          <h1>{recent ? rec.title : '我的琴房'}</h1>
          {recent ? (
            <>
              <p>
                {rec.by} ·{' '}
                {last.skill != null
                  ? technique(last.skill).title
                  : rec.lessons[last.chapter]?.[0] || last.mode}
              </p>
              <small>
                第 {last.bar} 小节　{last.hand}　
                {rec.lessons.length > 0 && progress(rec, history)}
              </small>
            </>
          ) : (
            <p>选一首喜欢的曲子，听一遍，再从第一句开始。</p>
          )}
          <div className="actions">
            {recent && (
              <button className="primary" onClick={() => open(rec, last)}>
                继续学习
                <Icon i="arrow" />
              </button>
            )}
            <button
              className={recent ? 'outlined' : 'primary'}
              onClick={() => go('自由练习')}
            >
              <Icon i="keys" />
              开始练琴
            </button>
            <button onClick={() => (music.w ? go('聆听') : go('曲目图书馆'))}>
              <Icon i="listen" />
              聆听音乐
            </button>
          </div>
        </section>
      </div>
      <div className="line">
        <h2>今日练习</h2>
        {props.importButton}
        {!history.length && (
          <select
            aria-label="我的水平"
            value={level}
            onChange={(e) => setLevel(+e.target.value)}
          >
            <option value={0}>初次接触</option>
            <option value={1}>已有基础</option>
            <option value={2}>进阶练习</option>
          </select>
        )}
      </div>
      {w ? (
        <button
          className="entry"
          onClick={() => open(w, retrySection(weak, w))}
        >
          {w.title} · 巩固第 {weak.bar} 小节 · {weak.reason}
          <Icon i="arrow" />
        </button>
      ) : (
        <button
          className="entry"
          onClick={() => learn(recent?.lessons.length ? rec : works[level])}
        >
          {recent?.lessons.length ? rec.title : works[level].title}　
          {recent?.lessons.length
            ? '继续分段练习'
            : ['重复音与手指放松', '相邻琴键衔接', '和声与分解音型'][level]}
          <Icon i="arrow" />
        </button>
      )}
      <div className="line">
        <h2>曲目推荐</h2>
        <button onClick={() => go('曲目图书馆')}>
          全部曲目
          <Icon i="arrow" />
        </button>
      </div>
      <Cards {...props} list={works} />
    </>
  )
}
