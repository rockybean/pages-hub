import React, { useEffect, useRef, useState } from 'react'
import { localKey } from './storage'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
export default function Reader({ work }) {
  const key = localKey('pdf:' + work.id),
    [pref, set] = useState(
      () =>
        JSON.parse(localStorage.getItem(key) || 'null') || {
          page: 1,
          zoom: 1,
          marks: [],
        },
    )
  const { page, zoom, marks } = pref,
    canvas = useRef(),
    box = useRef(),
    [doc, load] = useState(),
    [msg, info] = useState('正在读取 PDF…')
  useEffect(() => {
    let dead = false,
      job
    import('pdfjs-dist/build/pdf.mjs')
      .then(async (pdf) => {
        pdf.GlobalWorkerOptions.workerSrc = worker
        const data = await work.pdf.arrayBuffer()
        if (dead) return
        job = pdf.getDocument({ data, isEvalSupported: false })
        const d = await job.promise
        if (!dead) load(d)
      })
      .catch((e) => info('读取失败 · ' + e.message))
    return () => {
      dead = true
      job?.destroy()
    }
  }, [work])
  useEffect(() => {
    if (!doc) return
    let cancel = false,
      job
    localStorage.setItem(key, JSON.stringify(pref))
    info('正在排版…')
    doc
      .getPage(page)
      .then(async (p) => {
        if (cancel) return
        const c = document.createElement('canvas'),
          v = p.getViewport({ scale: 1 }),
          width = box.current.clientWidth * zoom,
          scale = Math.min(
            4096 / Math.max(v.width, v.height),
            (width * Math.min(devicePixelRatio, 2)) / v.width,
          ),
          viewport = p.getViewport({ scale })
        c.width = viewport.width
        c.height = viewport.height
        c.style.width = width + 'px'
        job = p.render({ canvasContext: c.getContext('2d'), viewport })
        await job.promise
        if (!cancel) {
          const visible = canvas.current
          visible.width = c.width
          visible.height = c.height
          visible.style.width = c.style.width
          visible.getContext('2d').drawImage(c, 0, 0)
          visible.classList.remove('ready109')
          requestAnimationFrame(() => {
            if (!cancel) visible.classList.add('ready109')
          })
          info('')
          box.current.scrollTo(0, 0)
        }
      })
      .catch((e) => {
        if (!cancel) info(e.message)
      })
    return () => {
      cancel = true
      job?.cancel()
    }
  }, [doc, pref])
  return (
    <section className="reader108">
      <div className="rTools">
        <button
          disabled={page <= 1}
          onClick={() => set({ ...pref, page: page - 1 })}
        >
          上一页
        </button>
        {page} / {doc?.numPages || '—'}
        <button
          disabled={!doc || page >= doc.numPages}
          onClick={() => set({ ...pref, page: page + 1 })}
        >
          下一页
        </button>
        <button
          disabled={zoom <= 0.75}
          onClick={() => set({ ...pref, zoom: zoom - 0.25 })}
        >
          缩小
        </button>
        <button
          disabled={zoom >= 4}
          onClick={() => set({ ...pref, zoom: zoom + 0.25 })}
        >
          放大
        </button>
        <button
          onClick={() =>
            set({
              ...pref,
              marks: marks.includes(page)
                ? marks.filter((i) => i !== page)
                : [...marks, page],
            })
          }
        >
          {marks.includes(page) ? '取消标记' : '标记练习页'}
        </button>
        <button
          onClick={(e) =>
            e.target.closest('section').classList.toggle('immersed')
          }
        >
          切换全屏阅读
        </button>
        {marks.map((i) => (
          <button key={i} onClick={() => set({ ...pref, page: i })}>
            第 {i} 页
          </button>
        ))}
      </div>
      {msg}
      <div ref={box} className="paperView">
        <canvas ref={canvas} />
      </div>
    </section>
  )
}
