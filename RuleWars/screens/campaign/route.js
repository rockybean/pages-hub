import {artwork} from '../../core/navigation/release.js';
import {countPair, escapeMarkup, pageHeading, pixelIcon, actionButton, energyMeter} from '../../ui/components/controls.js';
import {localizedSpan as txt,localizedText as t,number} from '../../i18n.js';
import {levelTextKey} from '../../locale-codes.js';
import {levels} from '../../data.js';
import {gradeOf} from '../../evaluation.js';

const destinations=['origin','expansion','defense','foundry','crystal','grid','abyss','hive','citadel','nexus'];
const points=[
 [10,14],[28,14],[46,14],[65,14],[84,14],
 [84,66],[65,66],[46,66],[28,66],[10,66],
];
const sectorKey=i=>'arena.'+(i+1)+'.name';
export const currentSector=progress=>Math.min(destinations.length-1,Math.floor(progress/10));
const recordBadge=grade=>'<img class="route-grade" src="/RuleWars/assets/station/grade-'+grade+'.png" alt="'+grade+'">';

export function campaignMap({progress,records},selected=currentSector(progress)) {
 const start=selected*10;
 const complete=Math.max(0,Math.min(10,progress-start));
 const route=levels.slice(start,start+10);
 const regionButtons=destinations.map((id,index)=>
  '<button type="button" data-action="route-sector" data-id="'+index+'" aria-pressed="'+(selected===index)+'">'+
  '<img src="'+artwork+'route/'+id+'.webp" alt="" '+(selected===index?'':'loading="lazy"')+'><span><b>'+number(index+1,{minimumIntegerDigits:2})+'</b>'+txt(sectorKey(index))+'</span></button>').join('');
 const mapNodes=route.map((stage,index)=>{
  const done=stage.number<=progress,locked=stage.number>progress+1;
  const status=stage.number===100?'final':stage.boss?'boss':stage.elite?'elite':'standard';
  const record=done&&records?.[stage.number];
  const best=record?t('evaluation.best',{grade:gradeOf(record.score),score:record.score,time:t('time.seconds',{n:number(record.timeMs/1000,{maximumFractionDigits:2})})}):null;
  return '<button type="button" class="level route-node '+(locked?'locked':done?'done':'current')+' route-'+status+'" aria-disabled="'+locked+'"'+
   (stage.number===progress+1?' aria-current="step"':'')+' data-action="select-level" data-id="'+stage.number+'" data-sfx="choose-stage"'+
   (best?' title="'+escapeMarkup(best)+'"':'')+' style="--x:'+points[index][0]+'%;--y:'+points[index][1]+'%">'+
   '<span class="route-symbol">'+pixelIcon(locked?'lock':stage.boss?'boss':stage.elite?'elite':done?'check':'flag')+
   '<b class="number">'+number(stage.number,{minimumIntegerDigits:2,useGrouping:false})+'</b>'+(record?recordBadge(gradeOf(record.score)):'')+'</span>'+
   '<strong>'+txt(levelTextKey(stage.number,'name'))+'</strong></button>';
 }).join('');
 const nav=(step,id)=>actionButton({action:'route-sector',id:String(id),icon:step<0?'back':'launch',type:'icon',extra:'aria-label="'+escapeMarkup(t(step<0?'interstellar.previous':'interstellar.next'))+'"'+(id<0||id>=destinations.length?' disabled':'')});
 return '<div class="campaign-atlas">'+pageHeading(txt('chapter.001.title'),{back:'levels',icon:'flag',summary:txt('chapter.001.progress',{completed:progress,total:levels.length})})+
  '<div class="atlas-layout"><nav class="atlas-destinations" aria-label="'+escapeMarkup(t('interstellar.sectors'))+'">'+regionButtons+'</nav>'+
  '<section class="atlas-panel"><header><div><h2>'+txt(sectorKey(selected))+'</h2><p>'+txt('arena.'+(selected+1)+'.description')+'</p></div>'+
  '<div>'+countPair(complete,10)+energyMeter(complete,10,'trial.progress')+'</div></header>'+
  '<div class="atlas-chart" style="--chart:url('+artwork+'route/'+destinations[selected]+'.webp)">'+
  '<svg class="route-cables" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">'+
  '<path d="M10 14H22L25 17L28 14H40L43 10L46 14H59L62 18L65 14H77L80 10L84 14H90L95 22V55L90 66H77L74 62L70 66H52L49 70L46 66H33L31 62L28 66H10" pathLength="100"/>'+
  '<path class="route-energized" d="M10 14H22L25 17L28 14H40L43 10L46 14H59L62 18L65 14H77L80 10L84 14H90L95 22V55L90 66H77L74 62L70 66H52L49 70L46 66H33L31 62L28 66H10" pathLength="100" style="--route-charge:'+Math.min(100,complete*10)+'"/>'+
  '</svg>'+mapNodes+'</div><footer>'+nav(-1,selected-1)+actionButton({action:'route-locate',key:'interstellar.locate',icon:'search'})+nav(1,selected+1)+'</footer></section></div></div>';
}
