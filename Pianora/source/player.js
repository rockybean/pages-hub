// Queue operations never seek or replace the currently sounding media.
export const modes = [
  '顺序播放',
  '单曲循环',
  '随机播放',
  '播完停止',
  '列表循环',
]
export function enqueue(ids, id, current, next = false) {
  const rest = ids.filter((k) => k !== id)
  const at = rest.indexOf(current)
  rest.splice(next ? at + 1 : rest.length, 0, id)
  return rest
}
export function nextTrack(
  { ids, id, mode, priority },
  dir,
  auto = false,
  random = Math.random,
) {
  const i = ids.indexOf(id),
    n = ids.length
  if (!n || (auto && mode === '播完停止')) return
  if (auto && mode === '单曲循环') return id
  if (dir === 1 && priority && ids.includes(priority) && priority !== id)
    return priority
  if (auto && mode === '顺序播放' && i === n - 1) return
  if (mode === '随机播放' && n > 1) {
    const others = ids.filter((x) => x !== id)
    return others[Math.floor(random() * others.length)]
  }
  return ids[i < 0 ? (dir > 0 ? 0 : n - 1) : (i + dir + n) % n]
}
export const due = (sleep, now, ended = false) =>
  sleep === 'end'
    ? ended
    : typeof sleep === 'number' && sleep > 0 && now >= sleep
export const mediaGain = (master = 1, music = 1) =>
  Math.min(1, Math.max(0, master * music)) ** 1.35

// One native player for the app lifetime. No Web Audio graph on this path.
export function createPlayer({ key, works, prepare, canPlay }) {
  const audio = new Audio()
  audio.preload = 'metadata'
  audio.hidden = true
  audio.dataset.pianora = 'concert'
  const library = new Map(works.map((w) => [w.id, w]))
  const session = navigator.mediaSession
  let saved = {}
  try {
    saved = JSON.parse(localStorage.getItem(key)) || {}
  } catch {}
  let p = {
    background: true,
    remember: true,
    ids: [...library.keys()],
    mode: modes[0],
    recent: [],
    fav: [],
    pos: 0,
    sleep: null,
    ...saved,
    playing: false,
    loading: false,
  }
  for (const k of ['ids', 'recent', 'fav'])
    p[k] = [...new Set(Array.isArray(p[k]) ? p[k] : [])].filter((x) =>
      library.has(x),
    )
  if (!Number.isFinite(p.pos) || p.pos < 0) p.pos = 0
  if (!library.has(p.id) || !p.remember) {
    p.id = null
    p.pos = 0
  }
  if (!modes.includes(p.mode)) p.mode = modes[0]
  if (due(p.sleep, Date.now()) || (!p.id && p.sleep === 'end')) p.sleep = null
  const subscribers = new Set()
  let request = 0,
    loaded,
    alarm,
    seekTarget,
    savedAt = -1
  const onChange = (f) => {
    subscribers.add(f)
    return () => subscribers.delete(f)
  }
  function store() {
    const {
      background,
      remember,
      ids,
      id,
      pos,
      recent,
      fav,
      mode,
      sleep,
      priority,
    } = p
    try {
      localStorage.setItem(
        key,
        JSON.stringify({
          background,
          remember,
          ids,
          id: remember ? id : null,
          pos: remember ? pos : 0,
          recent,
          fav,
          mode,
          sleep,
          priority,
        }),
      )
    } catch {}
    savedAt = Math.floor(pos)
  }
  function patch(v, save = true) {
    p = { ...p, ...v }
    if (save) store()
    subscribers.forEach((f) => f())
    if ('sleep' in v) arm()
    if ('mode' in v || 'sleep' in v || 'id' in v || 'ids' in v)
      audio.loop =
        p.mode === '单曲循环' && p.sleep !== 'end' && p.ids.length > 0
  }
  function arm() {
    clearTimeout(alarm)
    if (typeof p.sleep === 'number')
      alarm = setTimeout(expire, Math.max(0, p.sleep - Date.now()))
  }
  function expire(ended = false) {
    if (!due(p.sleep, Date.now(), ended)) return false
    stop()
    patch({ sleep: null, ...(ended ? { pos: 0 } : {}) })
    return true
  }
  function position() {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) return
    try {
      session?.setPositionState?.({
        duration: audio.duration,
        playbackRate: audio.playbackRate || 1,
        position: Math.min(audio.duration, audio.currentTime),
      })
    } catch {}
  }
  function state(s) {
    try {
      if (session) session.playbackState = s
    } catch {}
  }
  function metadata(w) {
    if (!session) return
    try {
      session.metadata = new MediaMetadata({
        title: w.title,
        artist: w.by,
        album: '琴序 Pianora',
        artwork: [
          {
            src: new URL('concert/' + w.id + '.png', document.baseURI).href,
            type: 'image/png',
            sizes: '512x512',
          },
        ],
      })
    } catch {}
  }
  function stop() {
    request++
    audio.pause()
    state('paused')
    patch({
      playing: false,
      loading: false,
      waiting: false,
      pos:
        loaded === p.id && !audio.ended && seekTarget == null
          ? audio.currentTime
          : p.pos,
    })
  }
  function close() {
    stop()
    loaded = null
    audio.removeAttribute('src')
    audio.load()
    try {
      if (session) session.metadata = null
    } catch {}
    state('none')
    patch({ id: null, pos: 0, sleep: null, error: '', seconds: null })
  }
  function failure() {
    if (!loaded) return
    stop()
    patch({ error: '音乐载入中断，请检查网络并点击播放重试。' })
  }
  function play(id = p.id, pos = p.pos, ids) {
    const w = library.get(id)
    if (!w || !canPlay()) return
    if (expire()) return
    prepare()
    const ticket = ++request
    const change = loaded !== id || audio.error || !audio.getAttribute('src')
    if (change) {
      audio.pause()
      loaded = id
      audio.src = 'concert/' + id + '.mp3'
    }
    patch({
      id,
      ids: ids || p.ids,
      pos,
      priority: ids || id === p.priority ? null : p.priority,
      loading: true,
      playing: false,
      error: '',
      waiting: false,
      seconds: change ? null : p.seconds,
    })
    seekTarget = pos
    if (audio.readyState >= 1) syncSeek()
    metadata(w)
    // play() must stay in the initial user gesture, including on iOS.
    audio.play().catch((e) => {
      if (ticket !== request) return
      if (e.name === 'NotAllowedError') {
        stop()
        patch({ error: '系统暂停了连续播放，请点播放继续。' })
      } else failure()
    })
  }
  function syncSeek() {
    if (!loaded || !Number.isFinite(audio.duration)) return
    if (seekTarget != null) {
      audio.currentTime = seekTarget >= audio.duration ? 0 : seekTarget
      seekTarget = null
    }
    patch({ seconds: audio.duration, pos: audio.currentTime }, false)
    position()
  }
  function stepTo(value) {
    const pos = Math.max(0, value)
    if (loaded === p.id) {
      if (audio.readyState >= 1) {
        audio.currentTime = pos
        seekTarget = null
        position()
      } else seekTarget = pos
    }
    patch({ pos })
  }
  function step(dir, auto = false) {
    const id = nextTrack(p, dir, auto)
    if (id) play(id, 0)
    else if (auto) {
      stop()
      stepTo(0)
    }
  }
  const toggle = () => (p.playing || p.loading ? stop() : play())
  function update() {
    if (expire() || !loaded || seekTarget != null || audio.ended) return
    if (!document.hidden && p.pos !== audio.currentTime)
      patch({ pos: audio.currentTime }, false)
    else if (document.hidden) p = { ...p, pos: audio.currentTime }
    if (Math.abs(savedAt - p.pos) >= 2) store()
    position()
  }
  function visibility() {
    if (expire()) return
    if (document.hidden && !p.background) stop()
    else {
      update()
      store()
      if (!document.hidden) patch({}, false)
    }
  }
  function playing() {
    if (audio.paused || expire()) return
    if (!canPlay() || (document.hidden && !p.background)) return stop()
    state('playing')
    patch({
      playing: true,
      loading: false,
      waiting: false,
      error: '',
      recent: [p.id, ...p.recent.filter((k) => k !== p.id)],
    })
    position()
  }
  const events = {
    loadedmetadata: syncSeek,
    durationchange: syncSeek,
    playing,
    timeupdate: update,
    seeked: update,
    pause: () => {
      if (audio.paused && !audio.ended && p.playing) stop()
    },
    waiting: () => {
      if (!audio.paused) patch({ waiting: true }, false)
    },
    error: () => {
      if (audio.error) failure()
    },
    ended: () => {
      if (audio.ended && loaded && !expire(true)) step(1, true)
    },
  }
  const actions = {
    play: () => {
      if (!p.playing && !p.loading) play()
    },
    pause: stop,
    stop,
    nexttrack: () => step(1),
    previoustrack: () => step(-1),
    seekto: (e) => stepTo(e.seekTime),
    seekbackward: (e) => stepTo(audio.currentTime - (e.seekOffset || 10)),
    seekforward: (e) =>
      stepTo(
        Math.min(
          audio.duration || p.pos,
          audio.currentTime + (e.seekOffset || 10),
        ),
      ),
  }
  function mount() {
    document.body.append(audio)
    for (const [name, f] of Object.entries(events))
      audio.addEventListener(name, f)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', visibility)
    window.addEventListener('pageshow', visibility)
    for (const [name, f] of Object.entries(actions))
      try {
        session?.setActionHandler(name, (event) => {
          if (p.id) f(event)
        })
      } catch {}
    arm()
    return () => {
      for (const [name, f] of Object.entries(events))
        audio.removeEventListener(name, f)
      for (const name of Object.keys(actions))
        try {
          session?.setActionHandler(name, null)
        } catch {}
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', visibility)
      window.removeEventListener('pageshow', visibility)
      clearTimeout(alarm)
      audio.pause()
      audio.remove()
    }
  }
  function volume(master, music) {
    const value = mediaGain(master, music)
    audio.muted = value === 0
    try {
      audio.volume = value
    } catch {}
    const fixed = Math.abs(audio.volume - value) > 0.001
    if (fixed !== p.fixed) patch({ fixed }, false)
  }
  return {
    mount,
    volume,
    patch,
    close,
    play,
    stop,
    step,
    stepTo,
    toggle,
    onChange,
    getSnapshot: () => p,
    audio,
  }
}
