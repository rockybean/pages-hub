const $ = s => document.querySelector(s)
// Some iPad WebKit versions still recognize zoom gestures inside dialogs.
// Keep native scrolling, form editing and the viewer's pointer events intact.
if ('ongesturestart' in window || CSS.supports('-webkit-touch-callout','none')) {
  document.addEventListener('gesturestart',e=>e.preventDefault(),{passive:false})
  let lastTap, tapping = false
  document.addEventListener('touchstart',e=>{
    tapping = e.touches.length === 1 && !e.target.closest('input,select,label,a')
    if(!tapping) lastTap = null
  },{passive:true})
  const cancelTap = ()=>{ tapping = false; lastTap = null }
  document.addEventListener('touchmove',cancelTap,{passive:true})
  document.addEventListener('touchcancel',cancelTap,{passive:true})
  document.addEventListener('touchend',e=>{
    if(!tapping || e.touches.length || !e.cancelable || e.defaultPrevented) return
    const {clientX:x,clientY:y} = e.changedTouches[0]
    const previous = lastTap
    lastTap = {x,y,time:e.timeStamp}
    if(!previous || e.timeStamp-previous.time > 350 || Math.hypot(x-previous.x,y-previous.y)>40) return
    // Canceling the native double tap also cancels its second click.
    e.preventDefault()
    if(e.target.closest('button:disabled')) return
    e.target.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1,clientX:x,clientY:y}))
  },{passive:false})
}
const picture = file => './assets/'+file+'.webp'
const paths = {
  home:'M3 10 12 3l9 7v10q0 1-1 1h-5v-7H9v7H4q-1 0-1-1z',
  heart:'M20.8 5.6a5.6 5.6 0 0 0-8 0l-.8.9-.9-.9a5.6 5.6 0 0 0-8 7.9L12 22l8.8-8.5a5.6 5.6 0 0 0 0-7.9z',
  medal:'M8 15 6 22l6-3 6 3-2-7M19 9A7 7 0 1 1 5 9a7 7 0 0 1 14 0M10 9l1.5 1.5L14 8',
  book:'M12 6Q7 2 2 4v15q5-2 10 1 5-3 10-1V4Q17 2 12 6v14',
  dice:'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3M8 8v.2M16 8v.2M12 12v.2M8 16v.2M16 16v.2',
  block:'M12 2 2.7 7v10l9.3 5 9.3-5V7L12 2Zm0 10L2.7 7M12 12l9.3-5M12 12v10M7.4 4.6l9.3 5',
  grid:'M4 3h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1V4q0-1 1-1m11 0h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1V4q0-1 1-1M4 14h5q1 0 1 1v5q0 1-1 1H4q-1 0-1-1v-5q0-1 1-1m11 0h5q1 0 1 1v5q0 1-1 1h-5q-1 0-1-1v-5q0-1 1-1',
  people:'M2 20v-1a6 5 0 0 1 12 0v1M12 7.5a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 12a3 3 0 1 0 0-6M17 15q5 0 5 5',
  sort:'M6 4v16m-3-3 3 3 3-3M11 5h10M11 10h7M11 15h4',
  down:'m6 9 6 6 6-6', next:'m9 5 7 7-7 7', back:'m15 5-7 7 7 7',
  close:'M6 6l12 12M18 6 6 18', check:'m4 12 5 5L20 6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  shield:'M12 2q4 3 9 3 1 13-9 17Q2 18 3 5q5 0 9-3M8 12l3 3 5-6',
  chat:'M22 11c0 6-6 10-13 8l-6 2 1-5C-2 5 12-2 20 6q2 2 2 5Z',
  refresh:'M3 3v6h6M3 9a9 9 0 1 1 0 6',
  star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z'
}
Object.assign(paths,{
  music:'M9 17V5l11-2v12M9 8l11-2M9 17a3.4 2.8 0 1 1-6.8 1 3.4 2.8 0 1 1 6.8-1M20 15a3.4 2.8 0 1 1-6.8 1 3.4 2.8 0 1 1 6.8-1',
  play:'M7 4v16l13-8z',pause:'M8 5v14M16 5v14',
  leaf:'M5 18C0 6 13 7 20 3c1 12-4 19-15 15Zm-2 3 12-11',
  cloud:'M7 19a5 5 0 1 1-.6-10A6 6 0 0 1 18 11a4 4 0 1 1 0 8Z',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  shrink:'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5',
  plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  orbit:'M3 10c1-5 17-5 18 1 1 5-10 7-16 3m0 4v-4h4M12 3v18',
  above:'M4 6h16v13H4zM9 3h6',front:'M3 9h18v11H3zM3 9l5-5h8l5 5'
})
const icon = name => `<svg class="icon i-${name}" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
const music = setupMusic(icon)
const levels = ['全部','简单','进阶','挑战','大师','亲子合作']
models.sort((a,b)=>a.level-b.level||a.steps.length-b.steps.length)
models.forEach((m,i)=>m.number=i+1)
for(const theme of new Set(models.map(m=>m.theme))) $('#theme').add(new Option(theme,theme))
const tabs = [['home','搭建乐园'],['heart','我的收藏'],['medal','搭建足迹'],['block','组件库']]
const panel = $('#panel')
let tab=0, filter=0, selected=Object.keys(shapes), pending, current, step, preview=false, lastPick
let state = {stars:[],done:[],progress:{}}
const storageKey = 'block-play-v1'
try {
  const saved = JSON.parse(localStorage.getItem(storageKey))
  if (Array.isArray(saved?.stars) && Array.isArray(saved.done) && saved.progress) state=saved
} catch {}
state.done=[...new Set(state.done.filter(id=>models.some(m=>m.id===id)))]
for(const [id,n] of Object.entries(state.progress)){
  if(!Number.isInteger(n)||n<1||!models.some(m=>m.id===id&&m.steps.length>=n))delete state.progress[id]
}
function upcoming(){
  const pendingId=Object.keys(state.progress).at(-1)
  return models.find(m=>m.id===pendingId)||models.find(m=>!state.done.includes(m.id))||models[0]
}
function updateQuest(){
  const n=state.done.length
  $('progress').value=n
  $('#total').textContent=n===100?'全部通关！':n+' / 100'
  $('[data-do=continue]').innerHTML=(n===100?'再玩一次':Object.keys(state.progress).length?'继续闯关':'第 '+upcoming().number+' 关')+icon('next')
}
let timer
function toast(message){
  $('#toast').textContent=message
  clearTimeout(timer)
  timer=setTimeout(()=>$('#toast').textContent='',2200)
}
function persist(){
  try{localStorage.setItem(storageKey,JSON.stringify(state))}
  catch{toast('浏览器存储不可用，本次记录只保留到关闭页面。')}
}
function toggleStar(id){
  const saved=state.stars.includes(id)
  if(saved) state.stars=state.stars.filter(key=>key!==id)
  else state.stars.push(id)
  persist()
  render()
  $(`[data-star="${id}"]`)?.focus({preventScroll:true})
}
function bars(level){
  return `<span aria-hidden="true" class="bars l${level}"><b></b><b></b><b></b></span>`
}
function scene(m,n=m.steps.length,mark=false) {
  if(m.mode)return `<block-scene role="img" class="model" data-id="${m.id}" data-n="${n}" ${mark?'mark':''} aria-label="${m.name}第 ${n} 步"></block-scene>`
  return `<img class="model" src="${picture(m.id+'-'+n)}" alt="${m.name}${n===m.steps.length?'完成图':'第'+n+'步'}">`
}
function card(m){
  const saved=state.stars.includes(m.id), progress=state.progress[m.id]
  const status=progress?'第 '+progress+' / '+m.steps.length+' 步':state.done.includes(m.id)?icon('check')+'已通关':''
  return `<article style="--bg:${m.bg}">
    <button class="entry" data-model="${m.id}">
      <span class="picture">${scene(m)}
        <span class="badge">${bars(m.level)}${levels[m.level]}</span>
        ${status?`<span class="status">${status}</span>`:''}
      </span>
      <span class="details">
        <strong>${m.name}${m.team?'<span class="team">'+icon('people')+'亲子</span>':''}</strong>
        <small class="number">第 ${m.number} 关 · ${shapes[Library.scope]?shapes[Library.scope][0]+' × '+Library.needs(m)[Library.scope]:m.theme}</small>
        <span class="meta">${icon('block')}${m.steps.length} 块<span></span>${icon('clock')}约 ${m.time} 分钟</span>
        <span class="go">${icon('next')}</span>
      </span>
    </button>
    <button class="save" data-star="${m.id}" aria-pressed="${saved}" aria-label="收藏${m.name}">${icon('heart')}</button>
  </article>`
}
function matches(){
  const byTab = m=>tab===0 || (tab===1?state.stars.includes(m.id):state.progress[m.id]||state.done.includes(m.id))
  const byFilter = m=>!filter || (filter===5?m.team:m.level===filter)
  const remaining=$('#unfinished').checked
  const available = m=>(!remaining||!state.done.includes(m.id))&&m.steps.every(([piece])=>selected.includes(piece))&&Library.matches(m)
  const term=$('#results input[type=search]').value.trim()
  const topic=$('#theme').value
  const score = [m=>m.level,m=>-m.level,m=>m.time,m=>m.steps.length][$('.order select').selectedIndex]
  return models.filter(m=>byTab(m)&&byFilter(m)&&available(m)&&(!topic||topic===m.theme)&&(!term||m.name.includes(term)||m.theme.includes(term)||+term===m.number)).sort((a,b)=>score(a)-score(b)||a.steps.length-b.steps.length)
}
$('nav').innerHTML=[0,3,1,2].map(i=>`<button data-tab="${i}">${icon(tabs[i][0])}${tabs[i][1]}</button>`).join('')
$('.filters').innerHTML=levels.map((name,i)=>`<button data-filter="${i}">${i===0?icon('grid'):i===5?icon('people'):i===4?icon('star'):bars(i)}${name}</button>`).join('')
function render(){
  document.querySelectorAll('[data-tab]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.tab===tab))
  $('#library').hidden=tab!==3
  $('#catalogue').hidden=tab===3
  if(tab===3)return Library.render()
  document.querySelectorAll('[data-filter]').forEach(el=>el.setAttribute('aria-pressed',+el.dataset.filter===filter))
  $('.hero').hidden=tab!==0||!!Library.scope
  $('.quest').hidden=!!Library.scope
  $('.toolbar').classList.toggle('fromLibrary',!!Library.scope)
  $('.pageTitle').hidden=!tab
  $('.pageTitle h1').textContent=tabs[tab][1]
  $('.pageTitle p').textContent=tab===1?`已收藏 ${state.stars.length} 个造型`:`已搭建 ${state.done.length} / ${models.length} 个造型 · ${Object.keys(state.progress).length} 个进行中`
  const list=matches()
  $('.grid').innerHTML=list.map(card).join('')
  $('#active').hidden=selected.length===Object.keys(shapes).length
  $('#active').innerHTML=`<button data-do="pieces">已选 ${selected.length} 种积木 · ${list.length} 个造型 ${icon('down')}</button><button data-do="clear">清除积木筛选 ${icon('close')}</button>`
  Library.renderFilter()
  $('#empty').hidden=!!list.length
  const noStars=tab===1&&!state.stars.length, noHistory=tab===2&&!state.done.length&&!Object.keys(state.progress).length
  $('#empty h2').textContent=noStars?'还没有收藏':noHistory?'第一次搭建，从这里开始':'这个组合暂时没有造型'
  $('#empty p').textContent=noStars?'点一下造型右上角的爱心，就能把它留在这里。':noHistory?'开始搭建后，就可以回到这里接着搭。':'试着多选几种积木，或者换一个难度。'
  $('.order span').textContent=$('.order select').value
  $('.theme span').textContent=$('#theme').value||'全部主题'
  $('#results span').textContent='共 '+list.length+' 关'
  updateQuest()
  $('[data-do=random]').disabled=!list.length
}
function show(title,body,kind=''){
  panel.className=kind
  panel.innerHTML=`<div class="dialogHead"><h2 id="dialogTitle">${title}</h2><button data-do="close" aria-label="关闭">${icon('close')}</button></div>${body}`
  if(!panel.open) panel.showModal()
  panel.scrollTop=0
  $('#dialogTitle').tabIndex=-1
  $('#dialogTitle').focus({preventScroll:true})
}
function safety(){
  return `<div class="safety">${icon('shield')}<span>请大人全程陪玩，先收走小零件。只用标明适合 2 岁、完整无破损的大积木。尺寸不确定就先不用。</span></div>`
}
function guide(){
  show('家长指南',`<div class="notes">${safety()}
    <h3>先给两块，等一等</h3>
    <p>在平整的地面坐好，从「红顶小屋」开始。把这次要用的积木摆出来，你先慢慢放一块，再指一指下一块要放的位置。孩子想换颜色、推倒重搭，都可以。</p>
    <h3>轮流搭，也可以只递一块</h3>
    <p>选「亲子合作」看有明确分工的造型。家长负责量间距、扶稳和架桥。孩子可以选颜色、递积木、放最后一块。用“你把它放上去了”回应他，不必要求搭得和图片一样。</p>
    <h3>先试摆，再加高</h3>
    <p>图中比例和用时只作参考。先选相近形状和大小，桥墩要等高，屋顶要放稳。平铺时，两个并排的方块可以换成一块等长的长方体。容易倒就先搭低一点，或在地上平铺成图案。孩子不想继续时，随时停下来。</p>
    <h3>一起收集 100 个作品</h3>
    <p>每关搭完最后一块后点“搭好啦”，再点作品可以继续放烟花。重复搭建同一关只计一次。橙色加号标出新放的积木，转到背面时如果被挡住，点“复位”就能找到它。高处由家长搭，孩子可以挑颜色、递积木。</p>
    <h3>转一转，看清每一面</h3>
    <p>开始搭建后，单指拖动或鼠标拖动可以旋转。双指捏合或滚轮可以缩放，双指一起移动或按住 Shift 拖动可以平移。点“复位”回到示范角度。浏览器不支持系统全屏时，搭建台会占满整个网页。</p>
    <h3>把屏幕留给大人</h3>
    <p>每次看一步，再把注意力放回孩子和手里的积木。收藏、进度和完成记录只存在本机当前浏览器。</p>
    <details><summary>玩法与安全参考</summary>
    <a href="https://www.cdc.gov/act-early/milestones/2-years.html" target="_blank" rel="noopener">CDC · 两岁孩子的游戏与轮流搭塔 ↗</a>
    <a href="https://www.naeyc.org/resources/pubs/yc/mar2020/rocking-and-rolling-building-new-skills-block-construction-toddler/" target="_blank" rel="noopener">NAEYC · 幼儿积木游戏与示范 ↗</a>
    <a href="https://www.cpsc.gov/Safety-Education/Safety-Education-Centers/Toys" target="_blank" rel="noopener">CPSC · 玩具适龄与小零件安全 ↗</a>
    <a href="https://kids.lego.com/en-us/builder-app" target="_blank" rel="noopener">LEGO Builder · 分步图与合作搭建 ↗</a></details>
    </div>`)
}
function choosePieces(){
  show('按积木找',`<div class="notes"><p>勾选手边有的形状，颜色可以不同。开始前再核对数量和大小。</p>
    <button class="libraryLink" data-tab="3">${icon('block')}打开组件库，按实际数量找关卡 ${icon('next')}</button>
    <div class="choices">${Object.entries(shapes).map(([key,[name]])=>`<button data-shape="${key}"><img src="${picture(key+'-1')}" alt="">${name}${icon('check')}</button>`).join('')}</div>
    <div class="row"><button class="plain" data-do="all"></button><button class="primary" data-do="apply"></button></div></div>`)
  updatePieces()
}
function updatePieces(){
  document.querySelectorAll('[data-shape]').forEach(b=>b.setAttribute('aria-pressed',pending.includes(b.dataset.shape)))
  $('[data-do=all]').textContent=pending.length?'清空选择':'全部选中'
  const count=models.filter(m=>m.steps.every(([key])=>pending.includes(key))).length
  $('[data-do=apply]').textContent=count?'查看 '+count+' 个造型':'请再选一种'
  $('[data-do=apply]').disabled=!count
}
function partsList(m){
  return Object.entries(Library.needs(m)).map(([key,count])=>`<span><img src="${picture(key+'-1')}" alt="">${shapes[key][0]} × ${count}</span>`).join('')
}
const bench=$('#workbench')
function enterFull(){
  if(document.fullscreenEnabled&&!document.fullscreenElement){
    bench.requestFullscreen({navigationUI:'hide'}).catch(()=>{
      if(!panel.open)return
      const btn=panel.querySelector('[data-do=fullscreen]')
      if(btn)btn.hidden=true
    })
  }
}
function leaveFull(){
  if(document.fullscreenElement===bench)document.exitFullscreen().catch(()=>{})
}
function screenButton(){
  const btn=panel.querySelector('[data-do=fullscreen]')
  if(!btn)return
  const full=document.fullscreenElement===bench
  btn.innerHTML=icon(full?'shrink':'expand')
  btn.title=full?'退出全屏':'进入全屏'
  btn.setAttribute('aria-label',btn.title)
}
document.addEventListener('fullscreenchange',()=>{
  if(!panel.open||!panel.classList.contains('studio'))return leaveFull()
  if(document.fullscreenElement===bench){
    // Reopen above the fullscreen backdrop in the browser's top layer.
    panel.close()
    panel.showModal()
    $('#dialogTitle').focus({preventScroll:true})
  }
  screenButton()
})
function studioStage(m){
  return `<div class="stage" style="--bg:${m.bg}">
    <div class="viewHead">
      <span class="hint">${icon('orbit')}拖动旋转 · 双指缩放</span>
      ${step<m.steps.length?'<button data-do="preview" aria-pressed="false">看完成图</button>':''}
    </div>
    <div class="viewport"></div>
    <div class="viewBar">
      <button data-view="front">${icon('front')}正面</button>
      <button data-view="top">${icon('above')}俯视</button>
      <button data-view="reset">${icon('refresh')}复位</button>
      <div class="zoom">
        <button data-view="out" aria-label="缩小">${icon('minus')}</button>
        <span class="ratio">100%</span>
        <button data-view="in" aria-label="放大">${icon('plus')}</button>
      </div>
    </div>
  </div>`
}
function centerSteps(){
  const strip=panel.querySelector('.numbered')
  if(!strip)return
  const active=strip.querySelector('[aria-current]')
  strip.scrollLeft=active.offsetLeft+(active.clientWidth-strip.clientWidth)/2
}
window.addEventListener('resize',centerSteps)
function tutorial(m,number=0){
  stopShow()
  const resetView=!step||current!==m||step>m.steps.length
  current=m
  step=number
  preview=false
  const total=m.steps.length, resume=state.progress[m.id]
  let content, controls
  if(!step) {
    content=`<h3>准备 ${total} 块积木 <small>颜色不限</small></h3><div class="pieces">${partsList(m)}</div>
      ${Library.checklist(m)}
      <p>${m.fit}</p>${safety()}`
    controls=`<div class="row">${resume?'<button class="plain" data-do="restart">从头搭</button>':''}
      <button class="primary" data-do="start">${resume?'继续第 '+resume+' 步':'开始搭建'}${icon('next')}</button></div>`
  } else if(step<=total){
    delete state.progress[m.id]
    state.progress[m.id]=step
    persist()
    const [key,color,,,actor,action,say,,,part]=m.steps[step-1]
    const file=(m.mode?m.mode+'-':'')+key+'-'+palette[color]+'-1'
    content=`<div class="row stepInfo"><b>第 ${step} / ${total} 步</b>${part?'<b class="part">'+part+'</b>':''}<span class="actor">${icon('people')}${actor==='一起'?'一起搭':actor+'来放'}</span></div>
      <div class="progress${total>10?' numbered':''}">${m.steps.map((_,i)=>`<button data-step="${i+1}" aria-label="第 ${i+1} 步" class="${i<step?'on':''}" ${i+1===step?'aria-current="step"':''}>${total>10?i+1:''}</button>`).join('')}</div>
      <div class="newPiece"><img src="${picture(file)}" alt=""><b>拿${['cyl','beam'].includes(key)?'一根':'一块'}${shapes[key][0]}</b><small>图中为${color}色</small></div>
      <h3 class="instruction">${action}</h3><p class="say">${icon('chat')}${say}</p>`
    controls=`<div class="row"><button class="plain" data-do="prev">${icon('back')}${step===1?'准备材料':'上一步'}</button>
      <button class="primary" data-do="next">${step===total?'搭好啦':'下一步'}${icon(step===total?'check':'next')}</button></div>`
  } else {
    delete state.progress[m.id]
    if(!state.done.includes(m.id))state.done.push(m.id)
    persist()
    const done=state.done.length
    const backToLibrary=Library.scope&&!models.some(other=>Library.matches(other)&&!state.done.includes(other.id))
    updateQuest()
    content=`<div class="success" role="status">${icon('medal')}<h3>${done===100?'100 关全部通关！':'我们搭好啦！'}</h3></div>
      <b>已通关 ${done} / 100 · ${done===100?'你们是积木大师！':'还差 '+(100-done)+' 关'}</b>
      <button class="boom" data-do="boom">${icon('star')}再放一次烟花</button>
      <h3>搭完接着玩</h3><p>${done===100?'说出你们最喜欢的作品，击个掌，庆祝一起完成了一百关！':m.play}</p>`
    controls=`<div class="row"><button class="plain" data-do="restart">${icon('refresh')}再搭一次</button>
      <button class="primary" data-do="${done===100?'close':'advance'}">${done===100?'完成':backToLibrary?'回组件库':'下一关'}${icon(done===100?'check':'next')}</button></div>`
  }
  const finished=step>total
  const stage=step?studioStage(m):`<div class="stage" style="--bg:${m.bg}">${scene(m)}</div>`
  show('第 '+m.number+' 关 · '+m.name+(m.flat&&!finished?' · 平铺':''),`<div class="lesson">${stage}
    <div class="copy"><div class="lessonText">${content}</div>${controls}</div></div>${finished?'<canvas id="fireworks" aria-hidden="true"></canvas>':''}`,'wide'+(step?' studio':'')+(finished?' celebrating':''))
  if(step){
    panel.querySelector('.dialogHead').append(music.button())
    if(document.fullscreenEnabled){
      panel.querySelector('.dialogHead').insertAdjacentHTML('beforeend','<button data-do="fullscreen"></button>')
      screenButton()
    }
    Viewer.mount(panel.querySelector('.stage'),m,Math.min(total,step),!finished,resetView)
    if(resetView)enterFull()
  }else leaveFull()
  centerSteps()
  if(finished)celebrate()
}
function switchTab(i,scope=''){
  tab=i
  Library.scope=scope
  if(panel.open)panel.close()
  $('#unfinished').checked=false
  $('#theme').value=''
  $('#results input[type=search]').value=''
  filter=0
  selected=Object.keys(shapes)
  render()
  window.scrollTo(0,0)
}
const actions = {
  continue:()=>tutorial(upcoming()),
  advance(){
    const order=[...models.slice(current.number),...models.slice(0,current.number)]
    const next=order.find(m=>!state.done.includes(m.id)&&Library.matches(m))
    if(!next&&Library.scope){switchTab(3);return}
    tutorial(next||upcoming())
  },
  boom:()=>celebrate({}),
  random(){
    let pool=matches()
    if(pool.length>1)pool=pool.filter(m=>m!==lastPick)
    lastPick=pool[Math.floor(Math.random()*pool.length)]
    tutorial(lastPick)
  },
  guide, close:()=>panel.close(), reset:()=>switchTab(0),
  fullscreen:()=>document.fullscreenElement===bench?leaveFull():enterFull(),
  pieces(){pending=[...selected];choosePieces()},
  all(){pending=pending.length?[]:Object.keys(shapes);updatePieces()},
  apply(){Library.scope='';filter=0;selected=pending;$('#unfinished').checked=false;$('#theme').value='';$('#results input[type=search]').value='';panel.close();render();$('.toolbar').scrollIntoView({block:'nearest'})},
  clear(){Library.scope='';selected=Object.keys(shapes);render()},
  start:()=>tutorial(current,state.progress[current.id]||1),
  restart:()=>tutorial(current,1),
  prev:()=>tutorial(current,step-1),
  next:()=>tutorial(current,step+1),
  preview(){
    preview=!preview
    Viewer.update(preview?current.steps.length:step,!preview)
    const btn=$('[data-do=preview]')
    btn.textContent=preview?'回到第 '+step+' 步':'看完成图'
    btn.setAttribute('aria-pressed',preview)
  }
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('button')
  if(!btn||btn.disabled) return
  const d=btn.dataset
  if(d.tab) switchTab(+d.tab)
  if(d.star) toggleStar(d.star)
  if(d.model) tutorial(models.find(m=>m.id===d.model))
  if(d.filter){filter=+d.filter;render()}
  if(d.step) tutorial(current,+d.step)
  if(d.view) Viewer.command(d.view)
  if(d.do) actions[d.do]()
  if(d.shape){
    if(pending.includes(d.shape)) pending=pending.filter(key=>key!==d.shape)
    else pending.push(d.shape)
    updatePieces()
  }
})
document.querySelectorAll('select').forEach(el=>el.onchange=render)
$('#results input[type=search]').oninput=render
$('#unfinished').onchange=render
panel.addEventListener('click',e=>{
  if(panel.classList.contains('celebrating')&&!e.target.closest('button')&&e.target!==panel)celebrate(e)
  if(e.target!==panel)return
  const r=panel.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) panel.close()
})
panel.addEventListener('close',()=>{
  if(panel.open)return
  leaveFull()
  stopShow()
  if(current)render()
  if(current) $(`[data-model="${current.id}"]`)?.focus({preventScroll:true})
  current=null
})
Library.init()
if(location.hash==='#parts')tab=3
render()
