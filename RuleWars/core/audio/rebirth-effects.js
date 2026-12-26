// Each entry is a material response: event, attack in Hz, body in Hz and decay in ms.
// Group recipes add authored transients, early reflections and material tails.
const recipes={
 ui:['pick','coral','harp',.72,1.3,.17],
 panel:['steel','round','dust',.61,.54,.26],
 build:['steel','round','celesta',.82,.74,.36],
 fire:['dust','grit','steel',.37,.46,.32],
 impact:['steel','round','dust',.42,.67,.32],
 rupture:['dust','round','grit',.29,.43,.45],
 shield:['flute','organ','celesta',1.53,.88,.38],
 prize:['celesta','coral','harp',1.26,1.18,.3],
 honor:['harp','organ','celesta',1.12,1.52,.46],
 ambient:['dust','hollow','cloud',.77,.74,.52],
 resolve:['brass','organ','harp',1.26,1.76,.34]
};
const chart={
 ui:'click/720/158/66 confirm/1080/212/115 back/860/165/106 tab/610/149/73 search/768/191/91 checked/914/238/101 unchecked/490/184/98 hover/530/120/49 select/1020/252/96 disabled/391/112/76 coin/1320/298/135 message/640/206/142 receive/710/220/166 more/370/137/107 copy/782/167/91 focus/820/236/62 fullscreen/595/224/161 reconnect/807/269/185 unread/1110/208/143 invalid/294/119/148',
 panel:'open/619/157/169 close/683/137/151 nav/917/245/172 ranks/840/236/218 profile/637/169/181 drawer/448/132/124 shop/620/202/187 cargo/386/123/158 settings/798/187/191 modal/460/148/153',
 build:'pick/477/179/105 place/680/142/157 rotate/590/164/127 remove/464/118/154 sell/1120/164/134 buy/990/263/169 connect/766/178/142 detach/482/110/144 drag/309/147/76 anchor/398/134/86 edit/679/218/112 invalid-fit/237/97/143 scan/775/193/164 polish/917/247/138 spawn-lock/718/157/171',
 fire:'shot/2380/124/125 rapid/2590/162/79 spread/2170/148/154 pulse/1425/213/149 bounce/1810/282/140 charge/1228/96/386 cannon/2550/65/325 missile/1880/118/247 laser/1970/288/292 laser-off/974/139/194 prism/2890/408/265 sweep/1290/338/235 focus/2640/455/282 blade/2384/200/179 lance/2687/197/167 hammer/2125/74/259 crawler/1180/145/168 magnet/946/183/268 summon/1580/256/291 satellite/2178/278/221',
 impact:'metal/1530/195/125 armor/1910/119/176 energy/2240/282/162 laser/2975/357/162 slash/1890/168/129 ricochet/2510/311/105 block/1133/154/97 bell/2028/246/151 dent/793/99/127 splinter/1620/132/136 graze/1684/214/94 crack/1441/101/148 rapid/1845/209/87 beam/2477/260/152 melee/1785/151/155 blast/2165/86/174 thrust/860/139/105 siege/2203/109/187',
 rupture:'small/2560/98/244 medium/2200/78/391 large/2380/52/524 block/1650/126/216 weapon/1941/110/243 fracture/2005/126/239 core/1810/62/590 hulk/1400/54/602 boss/2890/50/665 chain/2139/103/303 ring/967/68/276 fire/1788/77/400 brittle/2513/134/218 reactor/2624/56/717 scout/1403/142/185',
 shield:'start/692/218/217 hit/1570/224/170 break/2460/216/357 repair/1045/280/306 thrust/741/125/232 jam/1098/228/188 buffer/794/147/226 overdrive/1518/179/297 react/563/118/216 light/1090/260/151 crest/1388/276/245 phase/1812/330/339',
 prize:'platform/515/130/248 latch/1190/117/154 crystal/932/251/290 unlock/1600/142/191 steam/2420/137/260 lid/820/110/266 pixels/1122/220/287 common/784/246/340 uncommon/932/294/446 rare/1180/330/580 duplicate/1180/233/321 shard/1420/263/279 fusion/880/165/555 wardrobe/842/220/268 restore/1022/173/206',
 honor:'medal/784/246/428 uncommon/932/277/489 rare/1050/330/647 title/842/260/334 frame/740/246/363 mark/1305/366/376 bronze/659/194/296 silver/786/234/373 gold/1050/293/501 master/1178/374/633 crown/1319/392/728 peak/1560/493/641',
 ambient:'warning/1500/197/317 elite/1300/189/349 dock/700/124/299 charge/1760/147/427 phase/1272/219/368 shock/1890/89/374 jump/1332/134/216 gravity/918/81/335 ember/1498/98/338 frost/2493/167/375 abyss/862/86/455 voltage/1760/113/359 rain/1861/103/545 ring/1049/138/488 void/941/78/519',
 resolve:'victory/982/196/493 loss/551/143/461 retry/584/146/260 record/1162/262/498 rankup/1137/297/519 rankdown/611/164/376 draw/767/209/418 chapter/1234/308/762',
};
const buses={ui:'ui',panel:'ui',build:'ui',fire:'attack',impact:'hit',rupture:'hit',shield:'hit',prize:'honor',honor:'honor',ambient:'ambient',resolve:'honor'};

export const effects=Object.fromEntries(Object.entries(chart).flatMap(([group,row])=>row.split(' ').map(token=>{
 const [name,attack,body,decay]=token.split('/');
 return [group+'/'+name,{group,name,attack:+attack,body:+body,decay:+decay,bus:buses[group]}];
})));

const substitutions={
 ui:['pick','celesta','coral','steel'],panel:['steel','pick','dust','coral'],
 build:['steel','grit','coral','dust'],fire:['dust','brass','steel','grit'],
 impact:['steel','dust','grit','brass'],rupture:['dust','grit','steel','brass'],
 shield:['flute','organ','hollow','coral']
};
const pitched=new Set(['prize','honor','resolve']);

export function effectPatch(definition,take=0){
 const {group,attack,body,decay}=definition;
 const [transient,material,tail,drop,bloom,echo]=recipes[group];
 const variant=((take%4)+4)%4;
 const attackVoice=variant&&substitutions[group]?substitutions[group][variant]:transient;
 const offset=[0,6,13,3][variant];
 const decayScale=[1,.84,.94,1.12][variant];
 const instant=['fire','impact','rupture','build'].includes(group);
 const notes=[
  [attackVoice,attack,attack*drop,Math.max(23,decay*(instant?.18:.32)*decayScale),0,instant?.46:.33],
  [material,body,body*(instant?.55:.94),decay*decayScale,offset,instant?.57:.36],
  [tail,attack*.62,attack*bloom*.49,decay*.53,decay*echo+offset,.23],
  ['round',body*.54,body*(instant?.27:.59),decay*.72,1+offset,instant?.39:.13]
 ];
 if(pitched.has(group)){
  [0,7,12].forEach((delta,i)=>notes.push(['celesta',body*2**(delta/12),body*2**(delta/12),decay*.71,decay*(.28+i*.14),.21-i*.037]));
 }else if(group==='ambient'||group==='shield'){
  notes.push(['cloud',body,body*1.24,decay*.84,decay*.16,.20]);
 }else if(variant===2){
  notes.push(['dust',attack*.38,body*.76,decay*.31,decay*.22,.17]);
 }
 return notes;
}

const indexed=(
 'ui/click ui/confirm ui/back panel/open panel/close ui/tab ui/search ui/checked ui/unchecked build/pick build/place build/rotate build/remove build/buy build/connect ui/invalid '+
 'fire/shot fire/rapid fire/spread fire/pulse fire/bounce fire/charge fire/cannon fire/missile fire/laser fire/laser-off fire/prism fire/sweep fire/focus fire/blade fire/lance fire/hammer fire/crawler fire/magnet fire/summon fire/satellite '+
 'impact/metal impact/armor impact/energy impact/laser impact/slash rupture/small rupture/medium rupture/large rupture/block rupture/weapon rupture/fracture rupture/core '+
 'shield/light shield/react shield/start shield/hit shield/break shield/repair shield/thrust shield/jam shield/buffer shield/overdrive '+
 'ambient/warning ambient/elite ambient/dock ambient/charge ambient/phase ambient/shock ambient/jump ambient/gravity ambient/ember ambient/frost ambient/abyss ambient/voltage '+
 'honor/medal honor/uncommon honor/rare honor/title honor/frame prize/common prize/uncommon prize/rare prize/pixels resolve/chapter'
).split(' ');

// The indexed callers predate material tags. Related sounds rotate within each
// event family so sustained UI or combat events do not repeat one waveform.
const alternatives={
 0:['ui/select','ui/focus'],1:['build/polish'],3:['panel/drawer','panel/profile'],5:['ui/hover'],6:['build/scan'],
 9:['build/drag'],10:['build/anchor'],11:['build/edit'],12:['build/sell','build/detach'],15:['build/invalid-fit','ui/disabled'],
 36:['impact/block','impact/graze','impact/rapid'],37:['impact/dent','impact/crack','impact/splinter'],
 38:['impact/ricochet','impact/bell'],39:['impact/beam'],40:['impact/melee','impact/thrust'],
 41:['rupture/scout','rupture/brittle'],42:['impact/blast','rupture/fire'],43:['rupture/reactor','impact/siege'],
 44:['rupture/hulk'],45:['rupture/chain'],46:['rupture/ring'],47:['rupture/boss'],50:['shield/crest'],52:['shield/phase'],
 70:['honor/mark','honor/bronze'],71:['honor/silver'],72:['honor/gold','honor/master','honor/crown'],78:['honor/peak'],
};
export function fromEffectIndex(index,take=0){
 const group=alternatives[index];
 if(!group)return indexed[index];
 const next=take%(group.length+1);
 return next?group[next-1]:indexed[index];
}

export const fromEvent={
 'lobby-start':'ui/confirm','lobby-vault':'panel/shop','lobby-inventory':'panel/cargo','lobby-rank':'panel/ranks','lobby-community':'panel/nav',
 'lobby-mail':'ui/unread','lobby-settings':'panel/settings','lobby-friends':'ui/receive',
 'arm-shot':'fire/shot','arm-pulse':'fire/pulse','arm-ricochet':'fire/bounce','arm-siege':'fire/cannon','arm-missile':'fire/missile',
 'arm-prism':'fire/prism','arm-focus':'fire/focus','arm-sweep':'fire/sweep','arm-orbit':'fire/blade','arm-lance':'fire/lance',
 'arm-hammer':'fire/hammer','arm-crawler':'fire/crawler','arm-magnet':'fire/magnet','arm-detonator':'fire/summon','arm-satellite':'fire/satellite',
 'arm-amplifier':'shield/start','arm-cool':'fire/laser-off','laserEnd':'fire/laser-off',
  'lobby-account':'panel/profile','flight-window':'panel/open','flight-close':'panel/close','flight-tab':'ui/tab',
 'chatSend':'ui/message','chatReceive':'ui/receive','chat-transmit':'ui/message','chat-arrival':'ui/receive',
 'message-menu':'ui/more','report-sent':'ui/confirm','mailNew':'ui/unread','mailClaim':'ui/coin',
 'rank-locate':'panel/ranks','network-recovered':'ui/reconnect','trialStart':'build/scan',
 'trialRepair':'shield/repair','trialCoreRepair':'shield/crest','trialRecord':'resolve/record','trialRank':'honor/peak',
 'arena-load':'build/anchor','arena-win':'resolve/victory','arena-loss':'resolve/loss','arena-up':'resolve/rankup',
 'arena-down':'resolve/rankdown','arena-promotion':'honor/master','arena-protect':'honor/silver','arena-retry':'resolve/retry',
 'arena-draw':'resolve/draw','rating-record':'honor/peak','rating':'honor/mark','rating-s':'honor/gold',
 'chat-send':'ui/message' ,'chat-receive':'ui/receive','chat-more':'ui/more','copy':'ui/copy','fullscreen':'ui/fullscreen',
 'vaultShard':'prize/shard','vaultExchange':'prize/fusion','vaultNew':'prize/pixels','dress':'prize/wardrobe','undress':'prize/restore',
 'leader-locate':'panel/ranks','arena-ready':'build/spawn-lock','arena-match':'resolve/record','arena-countdown':'panel/modal',
 'arena-stellar':'ambient/rain','arena-magma':'ambient/ember','arena-frost':'ambient/frost','arena-derelict':'ambient/void','arena-quantum':'ambient/ring'
};
