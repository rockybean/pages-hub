// Only manual overrides are saved in local storage. A missing entry uses the
// photo estimate, null means deliberately left unknown, and zero means none.
const Library=(()=>{
  const estimates={cube:118,brick:72,beam:40,roof:7,cyl:13,arch:4,lid:16}
  const estimated=key=>state.inventory[key]===undefined
  const quantity=key=>estimated(key)?estimates[key]:state.inventory[key]
  const notes={
    cube:['#ffefd0','长宽高相近','找六面大小相近的方块，字母块、数字块也可以。叠放时优先选边长一致的。'],
    brick:['#dfefff','约两个方块长','横放后相当于两个方块并排。照片里有多种长度的长方体，这里按比例归类。'],
    beam:['#e0f4e8','约三个方块长','适合搭桥面和横梁。量好两边的支撑距离，确保两端都能搭稳。'],
    roof:['#ffe7da','底边约两个方块长','图中用三角柱表示。照片里能看到三角块，实物角度和底宽要再比对。'],
    cyl:['#d9f5f2','直径和高度相近','找两端平整的圆柱，圆面朝上。实物有高有矮，需要承重时和旁边的块比一比高度。'],
    arch:['#efe8ff','底部有半圆缺口','浅蓝色拱门正面清晰。另有蓝色、浅绿色和棕色各一块，根据弧形缺口暂归为拱门。先确认它们的高度和支点。'],
    lid:['#ffead9','比长方体薄','小火车的顶板。照片里有薄条，但看不准是否有同尺寸的短板。找能放稳的薄板，也可以省略车顶。']
  }
  const keys=Object.keys(shapes)
  const labels={ready:'预计够用',unknown:'待清点',short:'数量不足'}
  const usage=new Map()
  const needs=m=>usage.get(m.id)
  function init(){
    for(const m of models){
      const counts={}
      for(const [key] of m.steps)counts[key]=(counts[key]||0)+1
      usage.set(m.id,counts)
    }
    const saved=state.inventory
    state.inventory={}
    for(const key of keys){
      const n=saved?.[key]
      if(n===null||(Number.isSafeInteger(n)&&n>=0))state.inventory[key]=n
    }
  }
  function compare(m){
    const short=[],unknown=[]
    const fromPhoto=Object.keys(needs(m)).some(estimated)
    for(const [key,n] of Object.entries(needs(m))){
      const have=quantity(key)
      if(have===null)unknown.push(shapes[key][0])
      else if(have<n)short.push(shapes[key][0]+'差 '+(n-have)+' 块')
    }
    return {short,unknown,fromPhoto,status:short.length?'short':unknown.length?'unknown':'ready'}
  }
  function checklist(m){
    const {short,unknown,status,fromPhoto}=compare(m)
    const info=[]
    if(short.length)info.push(short.join('、'))
    if(unknown.length)info.push(unknown.join('、')+'未清点')
    if(status==='ready')info.push(fromPhoto?'含照片估数，预计够用。请核对大小和适龄标识。':'按记录，数量足够。请再比对实物尺寸。')
    return `<div class="stockNote ${status}"><span>${info.join('。')}</span><button data-tab="3">组件库 ${icon('next')}</button></div>`
  }
  function stats(key){
    const used=models.filter(m=>needs(m)[key])
    const peak=Math.max(...used.map(m=>needs(m)[key]))
    const example=used.find(m=>needs(m)[key]===peak)
    const colors=[...new Set(used.flatMap(m=>m.steps.filter(s=>s[0]===key).map(s=>s[1])))]
    return {used,peak,example,colors}
  }
  function partCard(key){
    const name=shapes[key][0], [bg,hint]=notes[key]
    const {used,peak}=stats(key)
    return `<article class="partCard">
      <button class="partPic" data-inspect="${key}" aria-label="查看${name}的 3D 模型" style="--bg:${bg}">
        <img src="${picture(key+'-1')}" alt="">
        <span>${icon('orbit')}3D</span>
      </button>
      <div class="partBody">
        <h2>${name}</h2>
        <p>${hint}</p>
        <div class="usage">单关最多 <strong>${peak}</strong> 块</div>
        <label for="qty-${key}">我家有</label>
        <div class="counter">
          <button data-dec="${key}" aria-label="减少${name}">${icon('minus')}</button>
          <input id="qty-${key}" aria-label="我家的${name}数量" type="text" inputmode="numeric" maxlength="5" autocomplete="off" placeholder="未清点" value="${quantity(key)??''}" data-qty="${key}">
          <button data-inc="${key}" aria-label="增加${name}">${icon('plus')}</button>
        </div>
        <div class="sourceLine"><span id="source-${key}"></span><button data-restore="${key}" aria-label="恢复${name}照片估数">恢复约 ${estimates[key]} 块</button></div>
        <button class="partLink" data-scope="${key}">查看用到它的 ${used.length} 关 ${icon('next')}</button>
      </div>
    </article>`
  }
  function render(){
    $('#library').innerHTML=`<div class="libHead">
        <div class="row"><h1>积木组件库</h1><button class="compareBtn" data-compare>${icon('orbit')}同比例对照</button></div>
        <p>照片里这 7 类约有 270 块，已预填。不同大小的同形积木合并计数，完全被挡住的积木和特殊形状未计入。</p>
      </div>
      <div class="stockPanel">
        <div><h2>${icon('block')}我家的积木 <small id="stockTotal" aria-live="polite"></small></h2>
        <p>只改有出入的数字，修改自动保存在本机。填 0 表示没有，留空表示待清点。</p></div>
        <div class="stockStats">${Object.entries(labels).map(([k,label])=>`<button data-scope="${k}"><strong></strong>${label} ${icon('next')}</button>`).join('')}</div>
      </div>
      <p class="estimateGuide">建议先看拱门块和短薄板。拱门有 1 块正面清楚，另 3 块按侧面估计。短薄板和长条容易混淆。搭建前请收起小零件。</p>
      <section class="partGrid">${keys.map(partCard).join('')}
      <div class="paletteCard">
        <h2>图解用色</h2>
        <p>同形状可以换颜色，图中用这 ${Object.keys(palette).length} 种颜色区分相邻积木。</p>
        <div class="paintList">${Object.entries(palette).map(([name,hex])=>`<span><i style="--paint:#${hex}"></i>${name}</span>`).join('')}</div>
      </div></section>
      <div class="libNotes"><h3>怎么和家里的积木对照？</h3>
        <p>点击积木图可以旋转模型、比对比例。图里的“单关最多”取自 ${models.length} 关中对这一种积木需求最大的关卡。每关搭完可以拆开再用。</p>
        <p>字母和数字按外形归类。照片中的半圆块、星形块、L 形块和玩具车没有作为独立组件计入。请只清点适合孩子年龄、完整的大积木。</p>
      </div>`
    refresh()
  }
  function refresh(){
    const counts={ready:0,short:0,unknown:0}
    for(const m of models)counts[compare(m).status]++
    const photos=keys.filter(estimated).length
    const records=keys.map(quantity).filter(n=>n!==null)
    const sum=records.reduce((a,b)=>a+b,0)
    $('#stockTotal').textContent=(photos?'约 ':'')+sum+' 块 · '+photos+' 种估算 · '+(records.length-photos)+' 种手填'+(records.length<keys.length?' · '+(keys.length-records.length)+' 种待数':'')
    for(const key of keys){
      const have=quantity(key)
      const field=$('#qty-'+key)
      if(field.value!==String(have??''))field.value=have??''
      $('[data-dec="'+key+'"]').disabled=have===null||have===0
      $('[data-inc="'+key+'"]').disabled=have>=99999
      $('#source-'+key).textContent=estimated(key)?'照片估算':have===null?'待清点':'手动填写'
      $('[data-restore="'+key+'"]').hidden=estimated(key)
    }
    for(const [key,count] of Object.entries(counts)){
      const btn=$('.stockStats [data-scope="'+key+'"]')
      btn.querySelector('strong').textContent=count+' 关'
      btn.disabled=!count
    }
  }
  function save(key,n){
    if(n===undefined)delete state.inventory[key]
    else state.inventory[key]=n===null?null:Math.min(99999,Math.max(0,n))
    persist()
    refresh()
  }
  function matches(m){
    const key=Library.scope
    if(!key)return true
    return keys.includes(key)?!!needs(m)[key]:compare(m).status===key
  }
  function renderFilter(){
    const key=Library.scope
    if(!key)return
    const title=labels[key]||'用到'+shapes[key][0]+'的关卡'
    $('#active').hidden=false
    $('#active').innerHTML=`<button data-tab="3">${icon('block')}组件库 · ${title} ${icon('next')}</button>
      <button data-do="clear">清除筛选 ${icon('close')}</button>`
  }
  let inspected
  function lineup(){
    // All parts share the tutorial renderer and its unit (one cube edge).
    const sample={name:'七种积木同比例对照',mode:'deep',steps:[
      ['cube','黄',-3,0],['brick','蓝',-1,0],['beam','绿',2.1,0],
      ['roof','红',-3,0],['cyl','青',-1,0],['arch','蓝',1.2,0],['lid','橙',3.65,0]
    ]}
    for(const [i,s] of sample.steps.entries())s[8]=i<3?1.65:-1.65
    show('同比例对照',`<div class="lineup">
      <div class="sampleArt" style="--bg:#fff0d4">
        <div class="viewport"></div>
        <div class="sampleBar"><span>${icon('orbit')}拖动旋转 · 双指缩放</span><button data-view="reset">${icon('refresh')}复位</button></div>
      </div>
      <p><b>前排</b>　方块、短长方体、长条，长度分别为 1、2、3 格。</p>
      <p><b>后排</b>　三角块、圆柱、拱门块、短薄板。</p>
      <p>一格等于图中方块的边长。请把家里的积木并排试摆，实物比例可能不同。</p>
    </div>`,'wide inspector')
    Viewer.mount(panel,sample,sample.steps.length,false,true)
  }
  function inspect(key){
    inspected=key
    const [name,w,h]=shapes[key]
    const [bg,hint,desc]=notes[key]
    const {used,peak,example,colors}=stats(key)
    const size=key==='cyl'?'直径 1 × 高 1':'宽 '+w+' × 高 '+h+' × 厚 1'
    show(name+' · 3D 对照',`<div class="sample">
      <div class="sampleArt" style="--bg:${bg}">
        <div class="viewport"></div>
        <div class="sampleBar"><span>${icon('orbit')}拖动旋转 · 双指缩放</span><button data-view="reset">${icon('refresh')}复位</button></div>
      </div>
      <div class="sampleInfo">
        <h3>${hint}</h3>
        <p>${desc}</p>
        <div class="dimensions"><b>${size}</b><br>按方块边长为 1 示意，未测量实物。</div>
        <h4>图解用色 <span class="chosenColor"></span></h4>
        <div class="paints">${colors.map(c=>`<button data-paint="${c}" aria-label="${c}色" style="--paint:#${palette[c]}"></button>`).join('')}</div>
        <p>单关最多用 ${peak} 块，例如第 ${example.number} 关「${example.name}」。</p>
        <button class="primary" data-scope="${key}">查看用到它的 ${used.length} 关 ${icon('next')}</button>
      </div></div>`,'wide inspector')
    paint(colors[0])
  }
  function paint(color){
    const sample={name:shapes[inspected][0],steps:[[inspected,color,0,0]]}
    const change=!!panel.querySelector('.orbit')
    if(change){
      // Reuse the same view and pose when switching paint.
      sampleModel.steps=sample.steps
      Viewer.update(1,false)
    }else{
      sampleModel=sample
      Viewer.mount(panel,sample,1,false,true)
    }
    $('.chosenColor').textContent=color
    panel.querySelectorAll('[data-paint]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.paint===color))
  }
  let sampleModel
  document.addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button||button.disabled)return
    const {inc,dec,inspect:shape,paint:color,scope,restore}=button.dataset
    if(button.hasAttribute('data-compare'))lineup()
    if(inc)save(inc,(quantity(inc)??0)+1)
    if(dec)save(dec,quantity(dec)-1)
    if(restore)save(restore,undefined)
    if(shape)inspect(shape)
    if(color)paint(color)
    if(scope){
      switchTab(0,scope)
    }
  })
  document.addEventListener('input',e=>{
    const key=e.target.dataset.qty
    if(!key||e.isComposing)return
    const value=e.target.value.trim().normalize('NFKC')
    if(!/^\d{0,5}$/.test(value)){
      e.target.value=quantity(key)??''
      toast('请输入 0 或正整数')
      return
    }
    save(key,value===''?null:Number(value))
  })
  return {init,render,scope:'',matches,renderFilter,needs,checklist}
})()
