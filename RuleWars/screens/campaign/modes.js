import {scene,actionButton} from '../../ui/components/controls.js';
import {localizedSpan as txt,number} from '../../i18n.js';
import {levelTextKey} from '../../locale-codes.js';
import {levels} from '../../data.js';

export function modeSelection(progress) {
 const current=progress<levels.length?txt(levelTextKey(levels[progress].number,'name')):txt('chapter.001.complete');
 const facts=(values,loading=false)=>'<dl '+(loading?'data-trial-score aria-busy="true"':'')+'>'+values.map(([key,value])=>'<div><dt>'+txt(key)+'</dt><dd>'+value+'</dd></div>').join('')+'</dl>';
 const modes=[
  {art:'campaign',title:'trial.chapter',copy:'trial.chapterDesc',facts:facts([['trial.progress',number(progress)+' / '+number(levels.length)],['trial.nextStage',current]]),buttons:actionButton({action:'chapter',key:'trial.continue',type:'primary',icon:'flag'})},
  {art:'trial',title:'trial.title',copy:'trial.modeDesc',facts:facts([['trial.best','…'],['trial.rank','…']],true),buttons:actionButton({channel:'trial',action:'begin',key:'trial.begin',type:'primary',icon:'wave'})+actionButton({channel:'trial',action:'rank',key:'trial.leaderboard'})},
  {art:'arena',title:'competition.title',copy:'competition.modeText',facts:'',buttons:actionButton({action:'arena',key:'competition.lobby',type:'primary',icon:'rank'})},
  {art:'lab',title:'lab.title',copy:'interstellar.labDesc',facts:'',buttons:actionButton({channel:'trial',action:'lab',key:'interstellar.openLab',type:'primary',icon:'work'})}
 ];
 return '<div class="flight-modes">'+modes.map(({art,title,copy,facts,buttons})=>
  '<article class="flight-mode mode-'+art+'"><div class="flight-mode-art">'+scene(art)+'</div><div class="flight-mode-content">'+
  '<h2>'+txt(title)+'</h2><p>'+txt(copy)+'</p>'+facts+'<footer>'+buttons+'</footer></div></article>').join('')+'</div>';
}
