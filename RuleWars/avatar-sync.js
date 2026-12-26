import {api} from './account-service.js';

export const avatarSource=(avatar,size)=>{
 if(avatar?.kind!=='custom')return '/RuleWars/assets/accounts/avatar-'+(avatar?.id??0)+'.png';
 if(!avatar.url)return '/RuleWars/assets/accounts/avatar-0.png';
 if(!size)return avatar.url;
 return avatar.url+(avatar.url.includes('?')?'&':'?')+'size='+size;
};

// One batch for the current visible surfaces, including old chat rows. The
// account's own pending preview is handled separately from public portraits.
export function syncAvatarViews({viewer,onOwn}){
 let busy=false,known=new Map(),previousViewer,cursor=0;
 let reviewKey='';
 async function refresh(){
  const owner=viewer();
  if(!owner||busy||document.hidden||!navigator.onLine)return;
  if(owner!==previousViewer){known.clear();reviewKey='';cursor=0;previousViewer=owner;}
  const nodes=[...document.querySelectorAll('img[data-avatar-player]')].filter(node=>node.getClientRects().length);
  const ids=[...new Set(nodes.map(node=>node.dataset.avatarPlayer))];
  const requested=ids.slice(cursor,cursor+59);
  cursor=cursor+59>=ids.length?0:cursor+59;
  const tags=requested.filter(id=>Number.isInteger(known.get(id)?.version)).map(id=>id+':'+known.get(id).version);
  busy=true;
  try{
   const {players,review}=await api('avatar/status?'+new URLSearchParams({ids:requested.join(','),v:tags.join(',')}),undefined,{quiet:true});
   if(owner!==viewer())return;
   for(const p of players)known.set(p.id,p.avatar);
   for(const node of nodes){
    const fresh=known.get(node.dataset.avatarPlayer);
    if(fresh){
     const src=avatarSource(fresh,Number(node.dataset.avatarSize)||0);
     if(node.getAttribute('src')!==src){
      node.src=src;
      if(!matchMedia('(prefers-reduced-motion: reduce)').matches)node.animate([{opacity:.65},{opacity:1}],200);
     }
    }
   }
   const own=known.get(owner),key=JSON.stringify([review,own]);
   if(onOwn&&key!==reviewKey){reviewKey=key;onOwn(review,own);}
  }catch{/* The currently rendered public versions remain usable offline. */}
  finally{busy=false;}
 }
 const loop=setInterval(refresh,2200);
 window.addEventListener('online',refresh);
 document.addEventListener('visibilitychange',refresh);
 window.addEventListener('pagehide',event=>{if(!event.persisted)clearInterval(loop);});
 window.addEventListener('pageshow',event=>{if(event.persisted)void refresh();});
 return refresh;
}
