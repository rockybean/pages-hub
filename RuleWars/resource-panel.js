import {version,artwork} from './core/navigation/release.js';
import {levels} from './data.js';
import {preparation} from './run-data.js';
import {trialWave,trialInitial} from './trial-data.js';
import {startBattle} from './battle.js';
import {catalog,cosmeticAsset} from './cosmetics.js';
import {languages} from './locale-codes.js';
import {localizedText as t,number,matchesCatalog} from './i18n.js';
import {music,playEffect,playScore,scoreNames,effectNames,unlock} from './audio.js';

export function resourcePanel(parent,test){
 const root=document.createElement('details');root.className='resource-panel';parent.append(root);
 const add=(tag,key)=>{const node=document.createElement(tag);if(key){node.dataset.i18n=key;node.textContent=t(key);}root.append(node);return node;};
 add('summary','world.resources');
 const check=add('button','world.check'),status=add('output'),info=add('div');status.ariaLive='polite';
 const range=n=>Array.from({length:n},(_,i)=>i);
 let closed=false,engine,raf=0,view;
 const abort=new AbortController();
 const output=(key,value)=>{const row=document.createElement('p');row.textContent=t(key)+' · '+value;info.append(row);};
 check.onclick=async()=>{
  check.disabled=true;info.replaceChildren();
  const resources=[
   ['interstellar.release',[artwork+'scenes/nebula.webp',artwork+'ranks/sovereign.png',artwork+'honors/medal-100.png',artwork+'supplies/chest-lid.png']],
   ['world.maps',[...range(22).map(i=>'world/zone-'+i),...range(11).map(i=>'world/props-'+i),...range(20).map(i=>'boss206/'+(i+1)),'world/dais','world/lava','world/water','world/gear','world/rift'].map(s=>'/RuleWars/assets/'+s+'.png')],
   ['glossary.block',['/RuleWars/assets/arsenal.png','/RuleWars/weapon-engine.js','/RuleWars/skin-fx.js','/RuleWars/assets/refit/muzzle-stroke.png','/RuleWars/assets/refit/shield-fracture.png']],
   ['glossary.skin',[...catalog.map(s=>'/'+cosmeticAsset(s.id)),'/RuleWars/assets/fx/finish.png']],
   ['settings.audio',['/RuleWars/audio.js','/RuleWars/scores.js','/RuleWars/core/audio/station-cues.js']],['settings.language',Object.keys(languages).map(k=>'/RuleWars/locales/'+k+'.json')]];
  const errors=[];
  for(const [key,files] of resources){
   let n=0,ok=0;
   const pending=[...files];
   async function verify(){
    while(pending.length&&!closed){
     const path=pending.shift();
     try{
      const r=await fetch(path,{signal:abort.signal});if(!r.ok)throw Error(r.status);
      if(path.endsWith('.json')){
       const o=await r.json();if(!matchesCatalog(o))throw Error(t('settings.languageError'));
      }else if(/\.(png|webp)$/.test(path)){
       const blob=await r.blob(),img=new Image();img.src=URL.createObjectURL(blob);
       try{await img.decode();}finally{URL.revokeObjectURL(img.src);}
      }else if(!(await r.text()).length)throw Error(path);
      ok++;
     }catch(e){if(!closed)errors.push(path+' · '+e.message);}
     status.textContent=t(key)+' '+number(++n)+' / '+number(files.length);
    }
   }
   await Promise.all(range(6).map(verify));
   if(closed)return;
   output(key,'V'+version+' · '+number(ok)+' / '+number(files.length));
  }
  status.textContent=errors.length?errors.join(' · '):'✓';check.disabled=false;
 };
 if(test){
  const pick=(key,items,fn)=>{
   const label=add('label'),caption=document.createElement('span'),select=document.createElement('select');caption.dataset.i18n=key;caption.textContent=t(key);label.append(caption,select);
   items.forEach((text,i)=>select.add(new Option(text,i)));
   const button=add('button','honor.test');
   button.onclick=async()=>{stop();try{if(!unlock())throw Error(t('world.audioError'));if(!closed)fn(select.selectedIndex);}catch(e){status.textContent=t('world.audioError')+' '+e.message;}};
  };
  function stop(){engine?.dispose();engine=null;cancelAnimationFrame(raf);if(view)view.hidden=true;music('');}
  pick('ui.3c3638bb300c',scoreNames.map((_,i)=>number(i+1)),i=>playScore(i,i===9?5:1));
  pick('ui.dc4dc6db508d',effectNames.map((_,i)=>number(i+1)),i=>playEffect(i));
  const bosses=range(20).map(i=>i<10?levels[i*10+9]:trialWave((i-9)*10));
  pick('lab.boss',bosses.map(l=>l.trial?t('trial.title')+' · '+t('trial.boss.'+l.trial.roster[0].id):number(l.number)+' · '+t('level.'+String(l.number).padStart(3,'0')+'.name')),i=>{
   const level=bosses[i],build=level.trial?trialInitial().build:preparation(level).build;
   view.hidden=false;
   engine=startBattle(canvas,level,build,[],{opening:'full',showcase:0,quality:'high',debug:{},result:stop});
   let start=performance.now(),frames=0;
   function sample(now){
    if(!engine)return;
    frames++;if(now-start>=1000){status.textContent=t('world.samples')+' · '+number(Math.round(frames*1000/(now-start)));frames=0;start=now;}
    raf=requestAnimationFrame(sample);
   }
   raf=requestAnimationFrame(sample);
  });
  add('button','lab.stop').onclick=stop;
  view=add('div');view.className='scene-test';view.hidden=true;
  const canvas=document.createElement('canvas');canvas.width=640;canvas.height=360;view.append(canvas);
  root.ontoggle=()=>{if(!root.open)stop();};
  return ()=>{closed=true;abort.abort();stop();};
 }
 return ()=>{closed=true;abort.abort();};
}
