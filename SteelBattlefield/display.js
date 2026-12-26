// Browser display controls stay outside the battle HUD, so they work in every mode.
export function initDisplay({doc=document,win=window}={}){
 const root=doc.documentElement,button=doc.getElementById('fullscreenToggle'),label=doc.getElementById('fullscreenLabel'),help=doc.getElementById('fullscreenHelp'),close=doc.getElementById('closeFullscreenHelp'),viewport=doc.querySelector('meta[name="viewport"]');
 const policy='width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=1, viewport-fit=cover, user-scalable=no';
 let pending=false;
 const nativeActive=()=>!!(doc.fullscreenElement||doc.webkitFullscreenElement);
 const standalone=()=>!!(win.navigator?.standalone||win.matchMedia?.('(display-mode: standalone)').matches||win.matchMedia?.('(display-mode: fullscreen)').matches);
 function resetViewport(){viewport?.setAttribute('content',policy);}
 function dock(){let slot=doc.getElementById(doc.body?.classList.contains('in-control')?'directDisplaySlot':doc.body?.classList.contains('in-menu')?'menuDisplaySlot':'battleDisplaySlot');if(slot?.appendChild&&button.parentNode!==slot)slot.appendChild(button);}
 function sync(){let active=nativeActive(),app=standalone();label.textContent=active?'退出全屏':app?'独立窗口':'全屏';button.setAttribute('aria-label',active?'退出全屏':app?'独立窗口说明':'进入全屏');button.setAttribute('aria-pressed',String(active||app));button.classList.toggle('active',active||app);button.disabled=pending;button.setAttribute('title',active?'退出全屏':app?'独立窗口说明':'进入全屏');button.querySelector?.('use')?.setAttribute('href','assets/ui-icons.svg#'+(active?'contract':'expand'));dock();}
 function showHelp(message){doc.getElementById('fullscreenHelpMessage').textContent=message;help.classList.remove('hidden');close.focus?.();}
 function hideHelp(){help.classList.add('hidden');button.focus?.({preventScroll:true});}
 async function toggle(){
  if(pending)return;
  resetViewport();
  if(!nativeActive()&&standalone()){showHelp('当前已从主屏幕以独立窗口运行，没有 Safari 地址栏。可用系统手势返回主屏幕。');return;}
  const active=nativeActive(),method=active?(doc.exitFullscreen||doc.webkitExitFullscreen):(root.requestFullscreen||root.webkitRequestFullscreen);
  if(!method){showHelp('此 Safari 版本不支持网页全屏。请点 Safari「共享」，再选择「添加到主屏幕」，然后从主屏幕图标打开游戏。');return;}
  pending=true;sync();
  try{
   // Invoke immediately within the click gesture: iPad Safari requires user activation.
   await method.call(active?doc:root);
   sync();
  }catch{showHelp('浏览器未允许全屏。请在 Safari 中直接打开游戏后重试；也可以通过「共享」，再选择「添加到主屏幕」以独立窗口运行。');}
  finally{pending=false;sync();}
 }
 function changed(){resetViewport();sync();win.dispatchEvent(new win.Event('resize'));}
 button.onclick=toggle;close.onclick=hideHelp;
 doc.addEventListener('fullscreenchange',changed);doc.addEventListener('webkitfullscreenchange',changed);
 doc.addEventListener('fullscreenerror',()=>{pending=false;sync();});doc.addEventListener('webkitfullscreenerror',()=>{pending=false;sync();});
 // Safari's legacy pinch gestures bypass touch-action on some releases. Prevent
 // browser zoom while leaving Pointer Events and the game's two-finger camera intact.
 for(const name of ['gesturestart','gesturechange','gestureend','dblclick'])doc.addEventListener(name,e=>{if(e.cancelable)e.preventDefault();},{passive:false});
 doc.addEventListener('touchmove',e=>{if(e.touches?.length>1&&e.cancelable)e.preventDefault();},{passive:false});
 doc.addEventListener('keydown',e=>{if(e.key==='Escape'&&!help.classList.contains('hidden')){hideHelp();e.stopPropagation?.();}});
 win.addEventListener('pageshow',()=>{resetViewport();sync();});
 if(win.MutationObserver&&doc.body)new win.MutationObserver(dock).observe(doc.body,{attributes:true,attributeFilter:['class']});
 resetViewport();sync();return {toggle,sync,nativeActive};
}
