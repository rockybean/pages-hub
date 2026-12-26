/* Pure inventory transactions plus an optional, non-consuming crafting-grid UI. */
(function(root){
  'use strict';
  const WOOD_TYPES=Object.freeze(['oak','pine','cypress','bamboo','mangrove']);
  const WOOD_NAMES=Object.freeze({oak:'橡树',pine:'松树',cypress:'沼泽柏',bamboo:'毛竹',mangrove:'红树'});
  const WOODS=Object.freeze(WOOD_TYPES.map(type=>type+'_wood'));
  const ITEMS=Object.freeze({
    cloth_hat:{name:'旅行布帽',slot:'helmet',maxDurability:80},cloth_tunic:{name:'亚麻上衣',slot:'armor',maxDurability:100},
    cloth_leggings:{name:'束带布裤',slot:'leggings',maxDurability:90},cloth_boots:{name:'皮边布靴',slot:'boots',maxDurability:80},
    travel_pack:{name:'旅行背包',slot:'backpack',maxDurability:160},wood_shield:{name:'木圆盾',slot:'shield',maxDurability:100},
    ...Object.fromEntries(WOOD_TYPES.flatMap(type=>[
      [type+'_wood',{name:WOOD_NAMES[type]+'木材',stackable:true,maxStack:64,description:WOOD_NAMES[type]+'木材，可制作木棍、同类木板、伐木斧、船和工作台。'}],
      [type+'_plank',{name:WOOD_NAMES[type]+'木板',kind:'plank',stackable:true,maxStack:64,placeable:true,description:'在工作台中横放 2 个'+WOOD_NAMES[type]+'木材，可制作 8 块。可以放置、跳上和向上叠放。'}],
      [type+'_axe',{name:WOOD_NAMES[type]+'伐木斧',tool:'axe',maxDurability:60,damage:6,damageBonus:2,minable:['tree'],description:'需要工作台制作 · 攻击伤害 +2（共 6） · 可采集：树木 · 每次砍伐消耗 1 耐久。'}],
      [type+'_boat',{name:WOOD_NAMES[type]+'船',kind:'boat',maxDurability:120,placeable:true,description:'需要工作台制作 · 放在水面后乘坐，可穿越湖泊。'}]
    ])),
    stick:{name:'木棍',stackable:true,maxStack:64,description:'任意一种木材 ×1 可随身合成木棍 ×5，也可从树木获得。'},
    workbench:{name:'工作台',maxDurability:100,placeable:true,description:'任意木材 ×4，可混用。放置后靠近交互，使用 3×3 合成格；也可跳上和向上叠放。'}
  });
  const RECIPES=Object.freeze(Object.fromEntries([
    {id:'stick',name:'木棍',ingredients:{any_wood:1},output:{id:'stick',count:5},pattern:[['any_wood']]},
    {id:'workbench',name:'工作台',ingredients:{any_wood:4},output:{id:'workbench'},pattern:[['any_wood','any_wood'],['any_wood','any_wood']]},
    ...WOOD_TYPES.map(type=>({id:type+'_plank',name:ITEMS[type+'_plank'].name,station:'workbench',ingredients:{[type+'_wood']:2},output:{id:type+'_plank',count:8},pattern:[[type+'_wood',type+'_wood']]})),
    ...WOOD_TYPES.map(type=>({id:type+'_axe',name:ITEMS[type+'_axe'].name,station:'workbench',ingredients:{[type+'_wood']:3,stick:1},output:{id:type+'_axe'},pattern:[[type+'_wood',type+'_wood'],[type+'_wood','stick']]})),
    ...WOOD_TYPES.map(type=>({id:type+'_boat',name:ITEMS[type+'_boat'].name,station:'workbench',ingredients:{[type+'_wood']:5,stick:2},output:{id:type+'_boat'},pattern:[[type+'_wood','stick',type+'_wood'],[type+'_wood','stick',type+'_wood'],[null,type+'_wood',null]]}))
  ].map(r=>[r.id,r])));
  const legacy={wood:'oak_wood',wood_axe:'oak_axe',wood_boat:'oak_boat'};
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  const idOf=item=>{const id=typeof item==='string'?item:item?.id;return legacy[id]||id;};
  const isWood=item=>WOODS.includes(idOf(item));
  const isPlank=item=>info(item)?.kind==='plank';
  const isAxe=item=>info(item)?.tool==='axe';
  const isBoat=item=>info(item)?.kind==='boat';
  const info=item=>ITEMS[idOf(item)];
  const limit=capacity=>Math.max(0,Math.min(36,Math.floor(Number.isFinite(capacity)?capacity:36)));
  const quantity=item=>item==null?0:(Number.isInteger(item.count)&&item.count>0?item.count:1);
  function normalize(item){
    if(item==null)return null;
    const meta=info(item);if(!meta)return clone(item);
    const result=typeof item==='string'?{id:idOf(item)}:clone(item);result.id=idOf(item);
    if(meta.maxDurability){
      result.maxDurability=Number.isFinite(result.maxDurability)&&result.maxDurability>0?result.maxDurability:meta.maxDurability;
      result.durability=Number.isFinite(result.durability)?Math.max(0,Math.min(result.maxDurability,result.durability)):result.maxDurability;
    }
    return result;
  }
  function durability(item){
    if(!info(item)?.maxDurability)return null;
    const n=normalize(item),ratio=n.durability/n.maxDurability;
    return {current:n.durability,max:n.maxDurability,ratio,low:ratio<=.25,broken:ratio<=0};
  }
  function wear(item,amount=1){
    const next=normalize(item);
    if(durability(next)&&Number.isFinite(amount)&&amount>0)next.durability=Math.max(0,next.durability-amount);
    return next;
  }
  function addItem(inventory,item,capacity=36,options={}){
    const n=normalize(item),total=quantity(n),work=inventory.map(clone);let left=total;
    if(n==null)return {added:0,remainder:0};
    const meta=info(n),stackable=meta?.stackable===true,max=meta?.maxStack||1,cap=Math.min(limit(capacity),36);
    if(stackable)for(let i=0;i<cap&&left;i++){
      if(idOf(work[i])!==idOf(n))continue;
      const payload=value=>{const obj=typeof value==='string'?{id:value}:clone(value);delete obj.count;return Object.keys(obj).sort().map(key=>[key,obj[key]]);};
      if(JSON.stringify(payload(work[i]))!==JSON.stringify(payload(n)))continue;
      const room=Math.max(0,max-quantity(work[i])),take=Math.min(room,left);
      if(take){work[i]=typeof work[i]==='string'?{id:work[i]}:work[i];work[i].count=quantity(work[i])+take;left-=take;}
    }
    for(let i=0;i<cap&&left;i++)if(work[i]==null){const take=Math.min(max,left);work[i]=clone(n);if(stackable)work[i].count=take;else delete work[i].count;left-=take;}
    if(options.atomic&&left)return {added:0,remainder:total};
    for(let i=0;i<cap;i++)inventory[i]=work[i]??null;
    return {added:total-left,remainder:left};
  }
  function count(inventory,id,capacity=36){return inventory.slice(0,limit(capacity)).reduce((n,item)=>n+(idOf(item)===id?quantity(item):0),0);}
  function consume(inventory,requirements,capacity=36){
    const entries=Object.entries(requirements);
    if(entries.some(([id,n])=>!Number.isInteger(n)||n<0||count(inventory,id,capacity)<n))return false;
    for(const [id,total] of entries){let left=total;for(let i=0;i<limit(capacity)&&left;i++)if(idOf(inventory[i])===id){
      const n=quantity(inventory[i]),take=Math.min(n,left);left-=take;
      if(n===take)inventory[i]=null;else inventory[i]={...(typeof inventory[i]==='string'?{id}:inventory[i]),count:n-take};
    }}return true;
  }
  function restore(state,capacity){
    if(!state||typeof state!=='object'||Array.isArray(state))throw Error('物品存档格式无效；原存档未修改。');
    const original=state;state=clone(state);
    // Match persisted position size: ground height is implicit in snapshots.
    // Only the private validation clone is changed; live position references stay intact.
    for(const key of ['player','beast'])if(state[key]&&typeof state[key]==='object'&&!Array.isArray(state[key])&&state[key].z===0)delete state[key].z;
    if(state.craftingVersion!=null&&![1,2].includes(state.craftingVersion))throw Error('此存档的合成版本暂不受支持；原存档未修改。');
    if(state.inventory!=null&&!Array.isArray(state.inventory))throw Error('物品栏格式无法读取；原存档未修改。');
    if(state.inventory?.length>36)throw Error('物品栏超出 36 格；原存档未修改。');
    if(new TextEncoder().encode(JSON.stringify(state)).length>65000||state.inventory?.some(item=>item!=null&&(typeof item!=='string'&&(typeof item!=='object'||Array.isArray(item)||typeof item.id!=='string'||item.count!=null&&(!Number.isSafeInteger(item.count)||item.count<1)))))throw Error('物品存档格式无效；原存档未修改。');
    state.inventory=Array.from({length:36},(_,i)=>normalize(state.inventory?.[i]));
    if(state.equipment)for(const slot of Object.keys(state.equipment))state.equipment[slot]=normalize(state.equipment[slot]);
    if(state.craftingVersion==null)state.pendingStarterAxe=!state.inventory.some(isAxe);
    state.craftingVersion=2;
    if(state.pendingStarterAxe){const result=addItem(state.inventory,{id:'oak_axe'},capacity??(state.equipment?.backpack?36:9),{atomic:true});if(!result.remainder)state.pendingStarterAxe=false;}
    if(new TextEncoder().encode(JSON.stringify(state)).length>65000)throw Error('物品存档超出大小限制；原存档未修改。');
    original.inventory=state.inventory;if(state.equipment)original.equipment=state.equipment;original.craftingVersion=state.craftingVersion;original.pendingStarterAxe=state.pendingStarterAxe;return original;
  }
  function craft(state,recipeId,station='personal',capacity=36,grid=null){
    const recipe=RECIPES[recipeId];
    if(!recipe)return {ok:false,reason:'未知配方。'};
    if(recipe.station&&recipe.station!==station)return {ok:false,reason:recipe.name+'需要使用已放置的工作台。'};
    const next=state.inventory.map(clone);
    let ingredients=recipe.ingredients;
    if(grid){const size=Math.sqrt(grid.length);if(!Number.isInteger(size)||matchGrid(grid,size,station)!==recipeId)return {ok:false,reason:'材料格与配方不符。'};ingredients={};for(const id of grid)if(id)ingredients[id]=(ingredients[id]||0)+1;}
    else if(recipe.ingredients.any_wood){ingredients={};let left=recipe.ingredients.any_wood;for(const id of WOODS){ingredients[id]=Math.min(left,count(next,id,capacity));left-=ingredients[id];}if(left)return {ok:false,reason:'材料不足。'};}
    if(!consume(next,ingredients,capacity))return {ok:false,reason:'材料不足。'};
    if(addItem(next,recipe.output,capacity,{atomic:true}).remainder)return {ok:false,reason:'物品栏已满，请留出一个空格。'};
    state.inventory.splice(0,state.inventory.length,...next);
    return {ok:true,item:normalize(recipe.output)};
  }
  function matchGrid(grid,size,station='personal'){
    if(!Array.isArray(grid)||![2,3].includes(size)||grid.length!==size*size)return null;
    for(const recipe of Object.values(RECIPES)){
      if(recipe.station&&recipe.station!==station)continue;
      const h=recipe.pattern.length,w=recipe.pattern[0].length;
      for(let oy=0;oy<=size-h;oy++)for(let ox=0;ox<=size-w;ox++){
        let matches=true;
        for(let y=0;y<size;y++)for(let x=0;x<size;x++){
          const expected=y>=oy&&y<oy+h&&x>=ox&&x<ox+w?recipe.pattern[y-oy][x-ox]:null;
          if(expected==='any_wood'?!isWood(grid[y*size+x]):(grid[y*size+x]||null)!==expected)matches=false;
        }if(matches)return recipe.id;
      }
    }return null;
  }
  function icon(item){
    const shapes={
      wood:'<path fill="#533b28" d="M2 6h12v7H2z"/><path fill="#a87b42" d="M3 4h10v7H3z"/><path fill="#d1a464" d="M3 4h3v7H3z"/><path fill="#72512f" d="M8 5h1v5H8zm3 0h1v5h-1z"/>',
      stick:'<path fill="#553c27" d="M3 12h2v2H3zm2-2h2v2H5zm2-2h2v2H7zm2-2h2v2H9zm2-2h2v2h-2z"/><path fill="#ba8e50" d="M4 11h2v2H4zm2-2h2v2H6zm2-2h2v2H8zm2-2h2v2h-2zm2-2h2v2h-2z"/>',
      wood_axe:'<path fill="#503a26" d="M4 11h2v3H3v-2zm2-3h2v4H5V9zm2-3h2v4H7V6z"/><path fill="#b78b4c" d="M4 11h1v2H4zm2-3h1v3H6zm2-2h1v2H8z"/><path fill="#533e2d" d="M6 2h6v2h2v4h-3V6H8V5H6z"/><path fill="#c8a46b" d="M7 2h4v2h2v3h-2V5H8V4H7z"/>',
      workbench:'<path fill="#493525" d="M2 7h12v3H2zm1 3h3v5H3zm7 0h3v5h-3z"/><path fill="#ad7b44" d="M2 3h12v5H2z"/><path fill="#d7ab67" d="M3 3h10v2H3z"/><path fill="#79512c" d="M6 3h1v5H6zm4 0h1v5h-1z"/><path fill="#c49657" d="M4 10h1v4H4zm7 0h1v4h-1z"/>',
      wood_boat:'<path fill="#493522" d="M1 7h2v2h10V7h2v4h-2v2H3v-2H1z"/><path fill="#ad7b44" d="M2 7h2v3h8V7h2v4h-2v1H4v-1H2z"/><path fill="#d6ad6c" d="M3 6h10v2H3zm2 3h6v1H5z"/><path fill="#77502c" d="M7 3h2v7H7z"/><path fill="#d7b371" d="M8 2h1v7H8z"/>'
    };
    shapes.oak_wood=shapes.wood;shapes.oak_axe=shapes.wood_axe;shapes.oak_boat=shapes.wood_boat;
    shapes.pine_wood=shapes.wood.replaceAll('#a87b42','#c8ab73').replaceAll('#d1a464','#f3daa1')+'<path fill="#806849" d="M7 6h2v2H7zM10 9h2v1h-2z"/>';
    shapes.pine_axe=shapes.wood_axe.replaceAll('#c8a46b','#eed39a').replaceAll('#b78b4c','#c6ae79')+'<path fill="#eee1b3" d="M11 1h2v3h-2z"/>';
    shapes.pine_boat=shapes.wood_boat.replaceAll('#ad7b44','#c7ab73').replaceAll('#d6ad6c','#f1dfa8')+'<path fill="#8c7651" d="M3 4h2v3H3zm8 0h2v3h-2z"/>';
    shapes.cypress_wood='<path fill="#394b42" d="M2 5h12v9H2z"/><path fill="#788b6c" d="M3 4h10v8H3z"/><path fill="#c2c499" d="M3 4h3v8H3z"/><path fill="#4d6251" d="M8 5h1v6H8zm3 1h1v4h-1zM1 9h2v3H1z"/>';
    shapes.cypress_axe=shapes.wood_axe.replaceAll('#c8a46b','#a5b08c').replaceAll('#b78b4c','#718565')+'<path fill="#d4d5ac" d="M12 4h2v5h-2z"/><path fill="#4a6450" d="M3 13h3v2H3z"/>';
    shapes.cypress_boat=shapes.wood_boat.replaceAll('#ad7b44','#7f936e').replaceAll('#d6ad6c','#c3cba2')+'<path fill="#47674f" d="M1 5h2v4H1zm12 0h2v4h-2z"/><path fill="#bdc99b" d="M5 8h6v1H5z"/>';
    shapes.bamboo_wood='<path fill="#354e29" d="M3 2h4v12H3zm6 1h4v11H9z"/><path fill="#91aa47" d="M4 2h2v12H4zm6 1h2v11h-2z"/><path fill="#d5d782" d="M3 4h4v2H3zm0 6h4v2H3zm6-4h4v2H9zm0 5h4v2H9z"/><path fill="#617d30" d="M6 2h1v2H6zm6 1h1v3h-1z"/>';
    shapes.mangrove_wood='<path fill="#542e2f" d="M3 4h10v9H3zM1 11h3v3H1zm11-1h3v4h-3z"/><path fill="#ad6050" d="M4 3h8v9H4z"/><path fill="#e2a184" d="M4 3h3v8H4z"/><path fill="#783f39" d="M9 4h2v6H9zM3 10h2v4H3zm8-1h2v5h-2z"/><path fill="#c98565" d="M7 4h1v7H7z"/>';
    shapes.bamboo_axe=shapes.wood_axe.replaceAll('#c8a46b','#b5c562').replaceAll('#b78b4c','#8b9d43')+'<path fill="#e2df99" d="M4 11h2v1H4zm2-3h2v1H6zm4-5h3v1h-3z"/>';
    shapes.mangrove_axe=shapes.wood_axe.replaceAll('#c8a46b','#d18d73').replaceAll('#b78b4c','#a35d4d')+'<path fill="#7c403b" d="M3 13h4v2H3zM11 2h3v2h-3z"/><path fill="#efb294" d="M12 5h2v2h-2z"/>';
    shapes.bamboo_boat='<path fill="#3c552b" d="M1 7h14v6H1z"/><path fill="#9db350" d="M2 6h2v7H2zm3 0h2v8H5zm3 0h2v8H8zm3 0h3v7h-3z"/><path fill="#e0df99" d="M1 8h14v1H1zm0 3h14v1H1z"/><path fill="#6a7839" d="M7 2h2v8H7z"/><path fill="#d0cd79" d="M8 1h2v3H8z"/>';
    shapes.mangrove_boat=shapes.wood_boat.replaceAll('#ad7b44','#b86f59').replaceAll('#d6ad6c','#e1a184')+'<path fill="#713d39" d="M1 5h3v2H1zm11 0h3v2h-3zM4 12h2v2H4zm6 0h2v2h-2z"/>';
    const plankColors={oak:['#62432d','#b5844b','#e5b874'],pine:['#796044','#c8ae7e','#f3dba5'],cypress:['#42584c','#849678','#bfc9a0'],bamboo:['#42552b','#9aad55','#e0dc91'],mangrove:['#6c3d38','#b77460','#edb395']};
    for(const type of WOOD_TYPES){const [edge,face,light]=plankColors[type];shapes[type+'_plank']='<path fill="'+edge+'" d="M1 4h14v10H1z"/><path fill="'+face+'" d="M2 3h12v3H2zM2 7h12v2H2zM2 10h12v3H2z"/><path fill="'+light+'" d="M2 3h12v1H2zm0 4h12v1H2zm0 3h12v1H2z"/>';}
    shapes.oak_plank+='<path fill="#77502e" d="M5 4h3v1H5zm4 7h2v2H9z"/>';
    shapes.pine_plank+='<path fill="#947a4e" d="M3 5h5v1H3zm7 5h3v1h-3z"/>';
    shapes.cypress_plank+='<path fill="#4d6655" d="M11 4h2v2h-2zM4 8h1v1H4zm2 3h4v1H6z"/>';
    shapes.bamboo_plank+='<path fill="#667b35" d="M5 4h1v2H5zm5 0h1v2h-1zM3 8h1v1H3zm5 3h1v2H8zm4 0h1v2h-1z"/>';
    shapes.mangrove_plank+='<path fill="#834c42" d="M3 4h2v2H3zm4 4h3v1H7zm4 3h2v2h-2z"/>';
    shapes.any_wood='<g transform="translate(-1 2) scale(.75)">'+shapes.oak_wood+'</g><g transform="translate(6 -1) scale(.65)">'+shapes.bamboo_wood+'</g><path fill="#f5de9a" d="M11 10h2v2h2v2h-2v2h-2v-2H9v-2h2z"/>';
    shapes.recipe_book='<path fill="#3e332a" d="M1 2h6l1 1 1-1h6v12H9l-1 1-1-1H1z"/><path fill="#bc9454" d="M2 3h5v10H2zm7 0h5v10H9z"/><path fill="#f0dcaa" d="M3 3h4v9H3zm6 0h4v9H9z"/><path fill="#8d683d" d="M7 3h2v11H7z"/><path fill="#a38150" d="M4 5h2v1H4zm0 3h2v1H4zm6-3h2v1h-2zm0 3h2v1h-2z"/>';
    return shapes[idOf(item)]?'<svg class="be-item-art" data-item-art="'+idOf(item)+'" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">'+shapes[idOf(item)]+'</svg>':'';
  }
  function mountPanel({container,state,capacity=36,onChange=()=>{},onSelect=()=>{},station='personal',itemIcon}){
    const doc=container.ownerDocument||root.document,size=station==='workbench'?3:2,grid=Array(size*size).fill(null);
    let selected='oak_wood',message='',destroyed=false,bookOpen=false,bookRecipe=null;
    const cap=()=>typeof capacity==='function'?capacity():capacity;
    const make=(tag,className,text)=>{const el=doc.createElement(tag);el.className=className;if(text!==undefined)el.textContent=text;return el;};
    const shell=make('section','be-crafting-panel');container.appendChild(shell);
    const materialName=id=>id==='any_wood'?'任意木材':ITEMS[id]?.name||'空';
    function graphic(el,id,n=1){
      el.innerHTML=icon({id})||(itemIcon?itemIcon({id}):'');
      if(n>1)el.appendChild(make('span','be-crafting-count','×'+n));
      return el;
    }
    function button(className,label,action){const b=make('button',className);b.type='button';b.title=label;b.setAttribute('aria-label',label);b.onclick=action;return b;}
    function view(open,recipe=null){bookOpen=open;bookRecipe=recipe;update();shell.querySelector(open?'.be-recipe-back':'.be-recipe-book-toggle')?.focus?.();}
    function renderBook(){
      const recipe=RECIPES[bookRecipe],header=make('div','be-crafting-heading');
      header.appendChild(make('h3','be-crafting-title',recipe?'配方书 · '+recipe.name:'配方书'));
      const back=button('be-recipe-back',recipe?'返回配方目录':'返回合成',()=>view(recipe?true:false));back.textContent=recipe?'← 目录':'← 返回合成';header.appendChild(back);shell.appendChild(header);
      if(!recipe){
        shell.appendChild(make('p','be-recipe-hint','点击物品查看配方，记住后返回手动摆放。'));
        const list=make('div','be-recipe-list');list.setAttribute('role','group');list.setAttribute('aria-label','全部制作配方');
        for(const r of Object.values(RECIPES)){
          const b=button('be-recipe-choice','查看'+r.name+'配方，产出 '+quantity(r.output)+'，'+(r.station?'需要工作台':'可随身合成'),()=>view(true,r.id));
          graphic(b,r.output.id,quantity(r.output));b.appendChild(make('span','be-recipe-name',r.name));
          b.appendChild(make('small','be-recipe-station',r.station?'工作台':'随身'));b.dataset.recipeId=r.id;list.appendChild(b);
        }
        shell.appendChild(list);return;
      }
      const needsBench=recipe.station==='workbench',recipeSize=needsBench?3:2;
      shell.appendChild(make('p','be-recipe-requirement',needsBench?'制作地点：已放置的工作台 · 3×3':'制作地点：随身合成 · 2×2（工作台也可）'));
      const body=make('div','be-recipe-diagram'),pattern=make('div','be-recipe-pattern');pattern.style.gridTemplateColumns=`repeat(${recipeSize}, 1fr)`;
      pattern.setAttribute('role','group');pattern.setAttribute('aria-label',`${recipeSize}×${recipeSize} 配方示意，只供查看`);
      for(let y=0;y<recipeSize;y++)for(let x=0;x<recipeSize;x++){
        const id=recipe.pattern[y]?.[x]||null,cell=make('div','be-recipe-cell'+(id?' is-filled':''));cell.setAttribute('role','img');cell.setAttribute('aria-label',`第 ${y+1} 行第 ${x+1} 格：${materialName(id)}`);cell.title=materialName(id);if(id)graphic(cell,id);pattern.appendChild(cell);
      }
      body.appendChild(pattern);body.appendChild(make('span','be-crafting-arrow','→'));
      const result=make('div','be-recipe-result');result.setAttribute('role','img');result.setAttribute('aria-label',recipe.name+' ×'+quantity(recipe.output));graphic(result,recipe.output.id,quantity(recipe.output));result.appendChild(make('span','be-recipe-name',recipe.name));body.appendChild(result);shell.appendChild(body);
      if(recipe.ingredients.any_wood){
        shell.appendChild(make('p','be-recipe-note',recipe.id==='workbench'?'每格放 1 个木材，以下五种木材可以混用。':'放 1 个任意木材，得到 5 根木棍。以下五种任选一种。'));
        const variants=make('div','be-recipe-woods');for(const id of WOODS){const sample=make('span','be-recipe-wood');sample.title=ITEMS[id].name;sample.setAttribute('role','img');sample.setAttribute('aria-label',ITEMS[id].name);graphic(sample,id);variants.appendChild(sample);}shell.appendChild(variants);
      }else shell.appendChild(make('p','be-recipe-note',isPlank(recipe.output)?'同一种木材横放 2 个，得到 8 块对应木板。':'按照图示摆放，每格 1 个材料；木材必须是图示树种。'));
      shell.appendChild(make('p','be-recipe-hint','这里只查看配方。返回后按照记忆手动摆放，合成格中的材料会保留。'));
      const returnToCraft=button('be-recipe-return','返回手动合成',()=>view(false));returnToCraft.textContent='返回手动合成';shell.appendChild(returnToCraft);
    }
    function update(){
      if(destroyed)return;shell.replaceChildren();shell.classList.toggle('is-reading-book',bookOpen);
      if(bookOpen){renderBook();return;}
      const header=make('div','be-crafting-heading');header.appendChild(make('h3','be-crafting-title',station==='workbench'?'工作台 · 3×3 合成':'随身合成 · 2×2'));
      const book=button('be-recipe-book-toggle','打开配方书',()=>view(true));graphic(book,'recipe_book');book.appendChild(make('span','be-recipe-toggle-label','配方书'));header.appendChild(book);shell.appendChild(header);
      const palette=make('div','be-crafting-materials');palette.setAttribute('role','group');palette.setAttribute('aria-label','选择合成材料');
      for(const id of [...WOODS,'stick']){
        const n=count(state.inventory,id,cap()),b=button('be-crafting-material'+(selected===id?' is-selected':''),ITEMS[id].name+' ×'+n,()=>{selected=id;onSelect(id);message='';update();});
        graphic(b,id);b.appendChild(make('span','be-crafting-material-count','×'+n));b.setAttribute('aria-pressed',String(selected===id));b.dataset.materialId=id;palette.appendChild(b);
      }
      shell.appendChild(palette);
      const body=make('div','be-crafting-body'),inputs=make('div','be-crafting-grid');inputs.style.display='grid';inputs.style.gridTemplateColumns=`repeat(${size}, minmax(42px, 1fr))`;inputs.setAttribute('role','group');inputs.setAttribute('aria-label',`${size}×${size} 合成材料格`);
      grid.forEach((id,index)=>{
        const b=button('be-crafting-slot'+(id?' is-filled':''),`合成格 ${index+1}：${id?ITEMS[id].name:'空'}`,()=>{if(id){grid[index]=null;message='';}else if(grid.filter(v=>v===selected).length<count(state.inventory,selected,cap())){grid[index]=selected;message='';}else message='可用材料不足。';update();});
        if(id)graphic(b,id);else b.textContent='＋';b.dataset.gridIndex=String(index);inputs.appendChild(b);
      });
      body.appendChild(inputs);body.appendChild(make('span','be-crafting-arrow','→'));
      const recipeId=matchGrid(grid,size,station),recipe=RECIPES[recipeId],out=button('be-crafting-output',recipe?'制作'+recipe.name+' ×'+quantity(recipe.output):'尚未匹配配方',()=>{
        const result=craft(state,recipeId,station,cap(),grid);message=result.ok?'已制作'+recipe.name+' ×'+quantity(recipe.output)+'。':result.reason;if(result.ok){grid.fill(null);onChange(result);}update();
      });out.disabled=!recipe;
      if(recipe){graphic(out,recipe.output.id,quantity(recipe.output));out.appendChild(make('span','be-crafting-output-label','合成'));}else out.textContent='合成结果';body.appendChild(out);shell.appendChild(body);
      const status=make('p','be-crafting-status',message||'选择上方材料，再点击空格摆放；点击已放材料可移除。');status.setAttribute('aria-live','polite');shell.appendChild(status);
    }
    shell.addEventListener('keydown',event=>{if(event.key==='Escape'&&bookOpen){event.preventDefault();event.stopPropagation();view(bookRecipe?true:false);}});
    update();return {update,closeBook(){if(!bookOpen)return false;view(bookRecipe?true:false);return true;},destroy(){destroyed=true;shell.remove();},selectItem(index){const id=idOf(state.inventory[index]);if(isWood(id)||id==='stick'){selected=id;update();return true;}return false;}};
  }
  const api=Object.freeze({ITEMS,RECIPES,WOOD_TYPES,isAxe,isBoat,isWood,isPlank,idOf,info,quantity,normalize,durability,wear,icon,addItem,count,consume,restore,craft,matchGrid,mountPanel});
  root.BeastCrafting=api;if(typeof module==='object'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
