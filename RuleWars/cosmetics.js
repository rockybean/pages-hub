import {trophies} from './honors.js';
import {cosmetics,themes} from './cosmetic-catalog.js';

export {cosmetics,themes};
export const catalog=[...cosmetics,...trophies];
export const skinById=Object.fromEntries(catalog.map(item=>[item.id,item]));
export const allThemes=[...themes,{id:'honor'}];
export const themeById=Object.fromEntries(allThemes.map(item=>[item.id,item]));
export const vaultConfig=Object.freeze({price:300,exchange:5});
export const cosmeticAsset=(id,thumb=false)=>(skinById[id]?'assets/rebirth/cosmetics/':'assets/cosmetics/')+id+(thumb?'-thumb':'')+'.png';
export const tiers=Object.freeze(['common','uncommon','rare']);
export const rates=Object.freeze([65,25,10]);
export const pools=tiers.map((tier,i)=>{
 const items=cosmetics.filter(s=>s.tier===tier);
 if(items.length!==[150,75,25][i]||rates.reduce((a,b)=>a+b,0)!==100||Object.keys(skinById).length!==260)throw Error('Invalid vault');
 return Object.freeze(items);
});
export const odds=skin=>rates[tiers.indexOf(skin.tier)]/pools[tiers.indexOf(skin.tier)].length;
export function collection(save){
 const c=save.cosmetics||{};
 return {pity:c.pity||0,owned:c.owned||{},equipped:c.equipped||{},shards:c.shards||0,history:c.history||[],seen:c.seen||{}};
}
export function randomIndex(size){
 const random=new Uint32Array(1),limit=0x100000000-(0x100000000%size);
 do{crypto.getRandomValues(random);}while(random[0]>=limit);
 return random[0]%size;
}
export function rewardCosmetic(save,kind,{choose=randomIndex,time=Date.now,price=vaultConfig.price}={}){
 const original=collection(save),owned=original.owned,missing=cosmetics.filter(s=>!Object.hasOwn(owned,s.id)),cost=price;
 if(!missing.length)return {error:'已集齐全部 250 款外观。'};
 if(kind!=='open'&&kind!=='exchange')return {error:'未知兑换方式。'};
 if(kind==='open'&&save.coins<cost)return {error:'还差 '+(cost-save.coins)+' 金币。'};
 if(kind==='exchange'&&original.shards<vaultConfig.exchange)return {error:'兑换需要 5 个重复兑换碎片。'};
 const opening=kind==='open',guaranteed=opening&&original.pity>=19;
 const roll=opening&&!guaranteed?choose(100):99;
 const pool=opening?pools[roll<rates[0]?0:roll<rates[0]+rates[1]?1:2]:missing;
 const item=pool[choose(pool.length)];
 if(!item)return {error:'抽取失败，余额和收藏已保留。'};
 const duplicate=Object.hasOwn(owned,item.id),at=time();
 const pity=opening?(item.tier==='rare'?0:original.pity+1):original.pity;
 const result={id:item.id,tier:item.tier,pityBefore:original.pity,pity,guaranteed,duplicate,at,kind,price:kind==='open'?cost:0};
 const updated={...original,pity,owned:duplicate?owned:{...owned,[item.id]:at},shards:original.shards+(duplicate?1:0)-(kind==='exchange'?vaultConfig.exchange:0),
  history:[...original.history,result]};
 return {save:{...save,coins:save.coins-(kind==='open'?cost:0),cosmetics:updated},result,item};
}
export function dressCosmetic(save,id,attach){
 const state=collection(save),skin=skinById[id];
 if(!skin||!Object.hasOwn(state.owned,id))return null;
 if(!attach&&state.equipped[skin.weapon]!==id)return null;
 const equipped={...state.equipped};
 if(attach)equipped[skin.weapon]=id;
 else delete equipped[skin.weapon];
 return {...save,cosmetics:{...state,equipped}};
}
