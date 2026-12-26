import {localizedSpan as txt,number} from '../../i18n.js';
import {pixelIcon} from '../../ui/components/controls.js';
import {levelTextKey} from '../../locale-codes.js';

const fieldTabs=[['shop','coin','glossary.shop'],['work','work','glossary.workshop'],['code','pulse','glossary.programming']];
export function workbenchLayout({level,trial,tab,budget,points,count,limit,headcount,meters,brief,content,waveSummary,step,repair,confirmLabel,button,currency}){
 const campaign=!trial&&!level.competitive;
 const heading=campaign?number(level.number,{minimumIntegerDigits:2})+' / '+txt(levelTextKey(level.number,'name')):trial?txt('trial.wave',{wave:trial.wave}):txt('competition.builds');
 return '<section class="page prep-console orbital-workbench'+(trial?' trial-prep':'')+'">'+
  '<header class="page-head prep-head"><div class="workbench-id">'+pixelIcon(campaign?'flag':trial?'wave':'rank')+'<div><h1>'+heading+'</h1><small>'+
  (campaign?txt('chapter.001.title'):trial?txt('trial.title'):txt('competition.title'))+'</small></div></div>'+
  '<div class="prep-meters"><span id="field-points">'+currency(points)+'</span><small>'+(trial?txt('glossary.prepBlocks'):'初始 '+number(budget))+
  '</small><strong>'+meters('blockCapacity',headcount,limit)+'</strong><strong class="'+(count===level.cap?'at-cap':'')+'">'+meters('ruleCapacity',count,level.cap)+'</strong>'+
  button(pixelIcon('close'),'exit','','close','aria-label="退出准备"')+'</div></header>'+waveSummary+
  '<div class="prep-grid"><nav class="prep-nav">'+fieldTabs.map(([id,art,label])=>button(pixelIcon(art)+txt(label),'tab',id,tab===id?'active':'')).join('')+
  (!step?button(pixelIcon('archive')+txt('weapon.guide'),'guide','','guide-link'):'')+'</nav>'+
  '<section class="panel prep-main">'+content+'</section>'+brief+'</div>'+
  '<footer class="prep-actions">'+(repair?button(pixelIcon('shield')+txt('trial.repair'),'repair','','trial-repair'):'')+
  (level.competitive?'':button(pixelIcon('work')+'测试战斗结构','test','build')+button(pixelIcon('pulse')+'测试规则程序','test','program'))+
  button(pixelIcon('launch')+(confirmLabel||(trial?txt('trial.launch'):'开始战斗')),'confirm','','primary')+'</footer></section>';
}
