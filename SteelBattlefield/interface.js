const $=id=>document.getElementById(id);
export const difficultyBriefs=[{code:'RECRUIT',title:'新兵训练',text:'较慢的敌军增援给你观察与部署的时间。学习圈选、接管与据点争夺。'},{code:'REGULAR',title:'前线交锋',text:'敌军采用均衡的兵种编队。掌握三条战线，保持你的补给与进攻节奏。'},{code:'VETERAN',title:'钢铁攻势',text:'敌军会根据你的部署调整增援，积极争夺据点。利用装甲、步兵与炮火的协同。'}];
export function createInterface(api){let shownResources=1000,last=-1,returnPaused=false;
 const write=(id,text)=>{const e=$(id),s=String(text);if(e.textContent!==s)e.textContent=s;};
 function pulse(id,name){const e=$(id);e.classList.remove(name);void e.offsetWidth;e.classList.add(name);}
 function difficulty(index){const b=difficultyBriefs[index];write('difficultyCode',b.code);write('difficultyBriefTitle',b.title);write('difficultyBrief',b.text);$('difficultyScreen').dataset.difficulty=index;}
 $('dossierOverview').onclick=()=>{$('unitDossier').dataset.tab='overview';$('dossierOverview').classList.add('active');$('dossierRecords').classList.remove('active');};
 $('dossierRecords').onclick=()=>{$('unitDossier').dataset.tab='records';$('dossierRecords').classList.add('active');$('dossierOverview').classList.remove('active');};
 $('audioToggle').onclick=()=>{$('quickAudio').classList.toggle('hidden');$('quickMaster').value=Math.round(api.levels.master*100);$('quickMaster').style.setProperty?.('--range',$('quickMaster').value+'%');write('quickMasterValue',$('quickMaster').value+'%');};
 $('quickMaster').oninput=e=>{api.setLevel('master',+e.target.value/100);$('masterVolume').value=e.target.value;$('masterVolume').style.setProperty?.('--range',e.target.value+'%');e.target.style?.setProperty?.('--range',e.target.value+'%');write('masterValue',e.target.value+'%');write('quickMasterValue',e.target.value+'%');};
 $('battleMenu').onclick=()=>{returnPaused=api.paused();api.setPaused(true);$('returnConfirm').classList.remove('hidden');};
 $('cancelReturn').onclick=()=>{$('returnConfirm').classList.add('hidden');api.setPaused(returnPaused);};
 $('confirmReturn').onclick=()=>{$('returnConfirm').classList.add('hidden');api.mainMenu();};
 $('openGuide').onclick=()=>$('guide').classList.remove('hidden');$('closeGuide').onclick=()=>$('guide').classList.add('hidden');
 $('leaveGame').onclick=()=>window.location.assign('about:blank');
 document.addEventListener('pointerdown',e=>{let b=e.target.closest?.('button');if(b?.id!=='audioToggle'&&!e.target.closest?.('#quickAudio'))$('quickAudio').classList.add('hidden');if(!b||b.disabled)return;let sound=b.dataset.sound||'click';if(sound==='none')return;api.unlock().then(()=>api.sound(sound));},{passive:true});
 function frame(dt){const s=api.state();if(!s.running&&s.view==='menu'){shownResources=1000;return;}if(s.resources<shownResources)shownResources=s.resources;else if(Math.abs(s.resources-shownResources)>.5){shownResources+=(s.resources-shownResources)*(1-Math.exp(-dt*13));}else shownResources=s.resources;const value=Math.floor(shownResources);if(value!==last){write('resources',value.toLocaleString());last=value;}write('availableSlots',s.free);}
 function warning(){pulse('logisticsPanel','warning');}
 difficulty(1);return {frame,difficulty,warning,pulse};
}
