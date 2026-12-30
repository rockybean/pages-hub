// The same audio element survives step changes, celebrations and fullscreen.
function setupMusic(icon){
  const tracks = [
    {id:'blocks', src:'./music/blocks.mp3', title:'积木蹦蹦跳', mood:'轻快 · 木琴', art:'block'},
    {id:'garden', src:'./music/garden.mp3', title:'小熊逛花园', mood:'悠闲 · 吉他与长笛', art:'leaf'},
    {id:'cloud', src:'./music/cloud.mp3', title:'云朵摇呀摇', mood:'安静 · 钢琴', art:'cloud'}
  ]
  const menu = document.getElementById('musicMenu')
  const audio = document.getElementById('bgm')
  const mode = document.getElementById('loopMode')
  const status = document.getElementById('musicState')
  const key = 'block-play-music-v1'
  let saved
  try { saved = JSON.parse(localStorage.getItem(key)) } catch {}
  let index = Math.max(0, tracks.findIndex(t => t.id === saved?.id))
  audio.loop = saved?.single === true
  function remember(){
    try { localStorage.setItem(key, JSON.stringify({id:tracks[index].id, single:audio.loop})) } catch {}
  }
  const rows = tracks.map(({id,title,mood,art},i)=>{
    const row = document.createElement('button')
    row.className = 'song '+id
    row.innerHTML = `<span class="songArt">${icon(art)}</span><span>${title}<small>${mood}</small></span><span class="songAction"></span>`
    row.addEventListener('click',()=> {
      if(i === index && !audio.paused && !audio.error) audio.pause()
      else play(i)
    })
    document.getElementById('songs').append(row)
    return row
  })
  function sync(message){
    const playing = !audio.paused && !audio.error
    document.querySelectorAll('[data-music]').forEach(btn=>{
      btn.classList.toggle('listening',playing)
      btn.setAttribute('aria-label', playing ? '背景音乐，正在播放'+tracks[index].title : '背景音乐')
    })
    rows.forEach((row,i)=>{
      const active = playing && index === i
      row.classList.toggle('selected', index === i && (audio.hasAttribute('src') || saved?.id === tracks[i].id))
      row.setAttribute('aria-label',(active?'暂停':'播放')+tracks[i].title+'，'+tracks[i].mood)
      row.querySelector('.songAction').innerHTML = icon(active?'pause':'play')
    })
    mode.setAttribute('aria-pressed', String(audio.loop))
    mode.querySelector('span').textContent = audio.loop?'单曲循环':'列表循环'
    status.textContent = message || (audio.error?'播放失败，点曲目重试':playing?'正在播放 · '+tracks[index].title:audio.hasAttribute('src')?'已暂停':'点一首听听吧')
  }
  let request = 0
  async function play(i){
    const token = ++request
    if(index !== i || !audio.hasAttribute('src') || audio.error) audio.src = tracks[i].src
    index = i
    remember()
    try { await audio.play() }
    catch(error){
      if(token === request && error.name !== 'AbortError') sync('点曲目重新播放')
    }
  }
  for(const event of ['play','pause','error','playing']) audio.addEventListener(event,()=>sync())
  audio.addEventListener('ended',()=>play((index+1)%tracks.length))
  mode.onclick = ()=>{
    audio.loop = !audio.loop
    remember()
    sync()
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-music]')) menu.showModal()
    if(e.target === menu){
      const bounds = menu.getBoundingClientRect()
      if(e.clientX<bounds.left || e.clientX>bounds.right || e.clientY<bounds.top || e.clientY>bounds.bottom) menu.close()
    }
  })
  document.getElementById('hideMusic').onclick = ()=>menu.close()
  sync()
  return {
    button(){
      const btn = document.querySelector('header [data-music]').cloneNode(true)
      btn.classList.remove('guide')
      btn.querySelector('span').remove()
      return btn
    }
  }
}
