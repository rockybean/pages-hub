import {artwork} from '../../core/navigation/release.js';
import {actionButton, escapeMarkup, countPair, energyMeter, metric, pixelIcon} from '../../ui/components/controls.js';
import {localizedSpan as txt, localizedText, number} from '../../i18n.js';
import {levelTextKey} from '../../locale-codes.js';
import {levels} from '../../data.js';

const access=[
 ['vault','shop','menu.shop','','interstellar.shopDesc'],
 ['inventory','inventory','glossary.inventory','','interstellar.inventoryDesc'],
 ['rank','rank','glossary.leaderboard','','interstellar.rankDesc'],
 ['community','community','interstellar.community','','interstellar.communityDesc']
];

function entry([id, art, title, plain, caption],i,count) {
 const route=i<2?'data-action="'+id+'"':'data-social="open" data-id="'+id+'"';
 return '<button type="button" class="deck-access access-'+art+'" '+route+' data-sfx="lobby-'+id+'">'+
  '<img src="'+artwork+'scenes/'+art+'.webp" width="320" height="172" alt="" decoding="async" draggable="false">'+
  '<span class="access-moving" style="--motion:url('+artwork+'motion/'+art+'.png)" aria-hidden="true"></span><i class="access-signal" aria-hidden="true"></i><div><strong>'+(plain||txt(title))+'</strong><small>'+txt(caption)+'</small></div>'+
  (id==='inventory'?'<span class="lobby-unread" data-unseen-skins '+(count?'':'hidden')+'>'+number(count)+'</span>':'')+'</button>';
}

function projection(build,stats,editorLink) {
 return '<section class="deck-projection"><header><h2>'+txt('interstellar.blueprint')+'</h2>'+
  actionButton({action:'history',key:'interstellar.archive',icon:'archive'})+'</header>'+
  '<div class="projection-display"><canvas id="preview" width="400" height="160" aria-label="'+escapeMarkup(localizedText('ui.e84b63536c68'))+'"></canvas></div>'+
  '<dl>'+metric('work',txt('glossary.block'),number(build.length))+metric('shield',txt('menu.health'),number(stats.hp))+
  metric('damage',txt('interstellar.weapons'),number(stats.attack))+'</dl>'+editorLink+'</section>';
}

function title(){
 return '<div class="bridge-title"><h1><span>'+txt('game.title')+'</span>'+
  '<img class="deck-logo simplified" src="'+artwork+'logos/simplified.png" alt="" aria-hidden="true">'+
  '<img class="deck-logo traditional" src="'+artwork+'logos/traditional.png" alt="" aria-hidden="true"></h1>'+
  '<img class="deck-wordmark" src="'+artwork+'logos/brand.png" alt="RULE WARS"></div>';
}

export function commandDeck({build, stats, progress, unseen}) {
 const next=levels[progress];
 const layers=['nebula','stars','moons','worlds','city','docks','gantry'].map((key,index)=>
  '<img class="observation-layer layer-'+key+'" src="'+artwork+'scenes/'+key+'.webp" alt="" aria-hidden="true" '+(index?'decoding="async"':'fetchpriority="high"')+'>').join('');
 return '<aside id="official-notice" hidden><img src="/RuleWars/assets/social/official.png" alt=""><strong></strong><span data-user-text></span>'+
  '<button type="button" aria-label="关闭公告">'+pixelIcon('close')+'</button></aside>'+
  '<div class="command-deck lobby-hero"><section class="bridge-main">'+
  '<div class="bridge-console">'+title()+
  '<div class="bridge-chapter"><header><span>'+txt('chapter.001.title')+'</span>'+countPair(progress,levels.length)+'</header>'+
  energyMeter(progress,levels.length,'trial.progress')+'<small>'+txt(next?'trial.nextStage':'chapter.001.complete')+
  (next?' · '+txt(levelTextKey(next.number,'name')):'')+'</small></div>'+
  actionButton({action:'levels',key:'interstellar.launch',icon:'launch',type:'launch',extra:'data-sfx="lobby-start"'})+'</div>'+
  '<div class="bridge-window" aria-hidden="true">'+layers+'<canvas class="hero-fx" width="768" height="256"></canvas>'+
  '<img class="bridge-crane" src="'+artwork+'motion/arm.png" alt=""><i class="bridge-satellite"></i><i class="orbit-transit"></i><i class="bridge-pilot-lights"></i></div></section>'+
  '<div class="bridge-lower"><nav class="deck-access-grid" aria-label="主菜单">'+access.map((item,i)=>entry(item,i,unseen)).join('')+'</nav>'+
  projection(build,stats,next?actionButton({action:'select-level',id:next.number,key:'interstellar.build',icon:'work'}):'')+
  '</div></div>';
}

export function commandAccess(booting) {
 return '<section class="command-access">'+sceneLogin()+'<div>'+title()+
  '<p>'+(booting?'正在读取设备账户…':txt('ui.7080260a9238'))+'</p>'+
  (booting?'':actionButton({action:'auth',channel:'account',icon:'launch',type:'primary',key:'ui.7890fe0d5d49'})+'<p><a class="legacy-link" href="/legacy/">V1.6 本地存档入口</a></p>')+'</div></section>';
}

function sceneLogin(){
 return '<img class="command-access-scene" src="'+artwork+'scenes/command.webp" alt="" fetchpriority="high">';
}
