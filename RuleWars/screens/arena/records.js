import {rankLabel,arenaMaps,arenaRules,awardFor,rankTiers} from '../../competitive.js';
import {localizedSpan as txt, localizedUserText, localizedText, number,currentLanguage} from '../../i18n.js';
import {artwork} from '../../core/navigation/release.js';
import {energyMeter,metric,pixelIcon,scene,emptyScene} from '../../ui/components/controls.js';
import {entityLabel} from '../../game-text.js';

export const label=(key,args)=>txt('competition.'+key,args);
const roman=['','I','II','III','IV','V'];

export function rankName(rank) {
 const {key,division}=rankLabel(rank);
 return label(key)+(key==='sovereign'?'':' '+roman[division]);
}

export function rankCrest(rank,klass='') {
 return '<img class="competition-crest '+klass+'" src="'+artwork+'ranks/'+rankLabel(rank).key+'.png" alt="">';
}

const count=(n)=>number(n??0,{maximumFractionDigits:1});
const formats={time:'timeout',exit:'exit',disconnect:'disconnect',fault:'fault',core:'core'};
export function outcomeReason(reason){
 const key=formats[reason];
 return key?txt('interstellar.reason_'+key):'';
}

function performance(data,key) {
 return '<section class="arena-scorecard"><h3>'+txt('interstellar.'+key)+'</h3><dl>'+
  [['flag','played',data.matches],['star','win',data.wins],['shield','loss',data.losses],['wave','draw',data.draws]]
   .map(([icon,labelKey,value])=>metric(icon,label(labelKey),count(value))).join('')+
  metric('rank',txt('interstellar.winRate'),data.matches?number(data.wins/data.matches,{style:'percent',maximumFractionDigits:1}):'—')+
  metric('damage',txt('interstellar.totalDamage'),count(data.totalDamage))+
  metric('timer',label('seconds'),count(data.totalDuration))+'</dl></section>';
}

// In a public profile only aggregate data is passed. Room IDs and participant
// details are kept by the authenticated history endpoint.
export function arenaRecord(data,{details,avatar=()=>''}={}) {
 const {rank,aggregate,synthetic,items,parts,rules}=data;
 const peak={step:rank.peak,stars:rank.peakStars};
 const needed=rankLabel(rank).need;
 const rows=items?.map(row=>'<article class="arena-report outcome-'+row.outcome+'">'+
  '<div class="arena-report-peer">'+avatar(row)+'<div><strong>'+(row.ai?label('system'):row.opponent?localizedUserText(row.opponent):label('human'))+'</strong>'+
  '<small>'+label(row.ai?'system':'human')+' · '+label(row.mode)+' · '+label(arenaMaps[row.map].id)+'</small></div></div>'+
  '<div class="arena-report-outcome"><strong>'+label(row.outcome)+'</strong><small>'+outcomeReason(row.reason)+'</small></div>'+
  '<div class="arena-report-reward">'+pixelIcon('coin')+count(row.coins)+'</div>'+
  '<time datetime="'+new Date(row.created).toISOString()+'">'+new Date(row.created).toLocaleDateString(currentLanguage())+'</time>'+
  (details?details(row):'')+'</article>').join('');
 return '<div class="arena-record-detail"><section class="arena-record-overview">'+rankCrest(rank)+'<div><h2>'+rankName(rank)+'</h2>'+
  '<p>'+label('peak')+' · '+rankName(peak)+'</p><p>'+label('stars',{n:rank.stars})+' · '+label('bestStreak')+' '+count(rank.bestStreak)+'</p>'+
  (Number.isFinite(needed)?energyMeter(rank.stars,needed,'interstellar.rankDesc'):'')+'</div></section>'+
  '<div class="arena-record-scorecards">'+performance(aggregate,'humanMatches')+performance(synthetic||{},'botMatches')+'</div>'+
  (parts?.length?'<p>'+label('commonBlocks')+' · '+parts.map(id=>entityLabel('block',id)).join(' / ')+'</p>':'')+
  (rules?.length?'<p>'+label('commonRules')+' · '+rules.map(id=>entityLabel('rule',id)).join(' / ')+'</p>':'')+
  (items?'<section class="arena-history-list"><h3>'+label('history')+'</h3>'+(rows||emptyScene('arena','interstellar.noMatch'))+'</section>':'')+'</div>';
}

export function arenaSplash(mode,rank,{buttons,edit,footer,recent,modeNote}) {
 const peak={step:rank.peak,stars:rank.peakStars};
 const limited=rankLabel(rank).need;
 return '<div class="arena-launchpad theme-'+mode+'"><section class="arena-console">'+
  '<div class="arena-console-tabs">'+buttons+'</div><div class="arena-rankplate">'+rankCrest(rank)+
  '<div><h2>'+rankName(rank)+'</h2><p>'+label('stars',{n:rank.stars})+'</p>'+
  (Number.isFinite(limited)?energyMeter(rank.stars,limited,'interstellar.rankDesc'):'')+'</div></div>'+
  '<dl>'+metric('rank',label('peak'),rankName(peak))+metric('shield',label('protection'),count(rank.protection))+
  metric('pulse',label('protectionPoints'),count(rank.points))+'</dl>'+recent+'</section>'+
  '<section class="arena-simulator">'+scene(mode==='ranked'?'arena':'campaign')+
  '<canvas width="430" height="258" aria-label="'+localizedText('competition.builds')+'"></canvas><div>'+edit+'</div></section>'+
  '<section class="arena-departure">'+footer+'<p>'+modeNote+'</p></section></div>';
}

export function arenaRegulations(fallback) {
 const seconds=n=>txt('time.seconds',{n:number(n/1000)});
 const amount=(id,n)=>txt(id,{n:number(n)});
 const line=(k,v)=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>';
 const block=(title,icon,content)=>'<section><h3>'+pixelIcon(icon)+title+'</h3>'+content+'</section>';
 const unlock=block(label('title'),'flag','<p>'+label('unlockCasual')+'</p><p>'+label('unlockRank')+'</p>');
 const build=block(label('builds'),'work','<dl>'+line(txt('glossary.points'),count(arenaRules.budget))+
  line(txt('glossary.block'),count(arenaRules.limit))+line(label('rules'),count(arenaRules.cap))+
  line(label('preparing'),seconds(arenaRules.prep))+line(label('seconds'),seconds(arenaRules.combat))+'</dl>');
 const queue=block(label('matchmaking'),'network',fallback?.closed?'<p>'+label('closed')+'</p>':
  '<dl>'+line(label('system'),pixelIcon(fallback?.ai?'check':'lock'))+
  (fallback?.ai?line(label('casual'),seconds(fallback.casual))+line(label('ranked'),seconds(fallback.ranked)):'')+'</dl>');
 const rank=block(label('ranked'),'rank','<p>'+label('rankedDesc')+'</p><div class="regulation-tiers">'+
  rankTiers.map(([key])=>'<span>'+label(key)+'</span>').join('')+'</div>');
 const rewards=block(label('reward'),'coin','<dl>'+['casual','ranked'].flatMap(mode=>[false,true].map(ai=>
  line(label(mode)+' · '+label(ai?'system':'human'),['win','draw','loss'].map(outcome=>
   '<span>'+label(outcome)+' '+amount('economy.coinAmount',awardFor(mode,ai,outcome))+'</span>').join(' · '))
 )).join('')+'</dl>');
 const exits=block(label('leaveMatch'),'close','<p>'+label('exitConfirm')+'</p><dl>'+
  line(txt('net210.reconnect'),seconds(arenaRules.disconnect))+'</dl>');
 return '<div class="arena-regulations">'+unlock+build+queue+rank+rewards+exits+'</div>';
}
