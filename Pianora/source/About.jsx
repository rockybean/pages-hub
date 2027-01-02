import React, { useEffect, useState } from 'react'
import './progressive.css'
import { trial } from './storage'
export const buildInfo = __PIANORA__
const { site, repo, version, name, build, builtAt, history, changes } =
  buildInfo
const fmt = (date) => new Date(date).toLocaleString('zh-CN')
const api =
  'https://api.github.com/repos/' + repo + '/releases/tags/v' + version
export function newer(x) {
  if (!/^\d+\.\d+\.\d+$/.test(x?.version) || !x.build) throw Error()
  return (
    x.version.localeCompare(version, 'en', { numeric: true }) > 0 ||
    (x.version === version &&
      x.build !== build &&
      Date.parse(x.builtAt) > Date.parse(builtAt))
  )
}
export function About({ studio }) {
  const [date, set] = useState(null),
    [state, say] = useState(''),
    [remote, found] = useState(null)
  useEffect(() => {
    const ctrl = new AbortController()
    fetch(api, { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => {
        if (r?.published_at) set(r.published_at)
      })
      .catch(() => {})
    return () => ctrl.abort()
  }, [])
  async function check() {
    found(null)
    say('正在检查…')
    const ctrl = new AbortController(),
      timer = setTimeout(() => ctrl.abort(), 10000)
    try {
      const r = await fetch(site + 'version.json?check=' + Date.now(), {
        cache: 'no-store',
        signal: ctrl.signal,
      })
      if (!r.ok) throw Error()
      const x = await r.json()
      if (newer(x)) {
        found(x)
        say('发现新版本 V' + x.version + '。')
      } else
        say(
          x.build === build
            ? '当前已是最新版本。'
            : '正式站版本 V' + x.version + '，未发现更新。',
        )
    } catch {
      say('检查失败，请检查网络或稍后重试。')
    } finally {
      clearTimeout(timer)
    }
  }
  return (
    <section className="about105">
      <h3>关于琴序</h3>
      <h2>琴序 Pianora</h2>
      <p>
        当前版本　V{version} · {name}
      </p>
      <small>
        建设阶段　{buildInfo.phase}
        <br />
        构建编号　{build.slice(0, 12)}
        <br />
        Git 提交　<span style={{ overflowWrap: 'anywhere' }}>{build}</span>
        <br />
        构建时间　{fmt(builtAt)}
        <br />
        发布时间　{date ? fmt(date) : '未获取到正式发布时间'}
      </small>
      {trial && (
        <p>
          <a href="./">返回正式版</a> · 试用记录与正式版分开保存
        </p>
      )}
      <details>
        <summary>查看更新记录</summary>
        <ol>
          {[[version, name, date, changes], ...history].map(
            ([v, n, d, text]) => (
              <li key={v}>
                <b>
                  V{v}　{n}
                </b>
                <small>
                  {d
                    ? fmt(d)
                    : v === '1.0.4'
                      ? '本地版本，未发布'
                      : '无可核实的发布日期'}
                </small>
                <p>{text}</p>
              </li>
            ),
          )}
        </ol>
      </details>
      <a
        href={
          'https://github.com/' +
          repo +
          '/tree/' +
          (trial ? 'feature/pianora-1.1.2' : 'main') +
          '/Pianora/source'
        }
        target="_blank"
        rel="noreferrer"
      >
        查看项目仓库
      </a>
      　
      <button disabled={state === '正在检查…'} onClick={check}>
        检查更新
      </button>
      <p role="status">{state}</p>
      {remote && (
        <>
          <details>
            <summary>查看新版本内容</summary>
            <p>{remote.changes}</p>
          </details>
          {studio ? (
            <p>请先结束练习并保存记录，再回到设置更新。</p>
          ) : (
            <button
              onClick={() => {
                if (confirm('已保存练习进度后，重新载入正式站？'))
                  location.assign(
                    site + '?build=' + encodeURIComponent(remote.build),
                  )
              }}
            >
              重新加载新版
            </button>
          )}
        </>
      )}
    </section>
  )
}
