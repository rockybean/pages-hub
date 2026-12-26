// Original 16-step score charts. Motifs, harmonic loops and beat arrangements
// are written for each scene. Every duration ends on a bar boundary.
const major=[0,4,7,11,14],minor=[0,3,7,10,14],suspended=[0,5,7,10,14];
const takes={
 home:['First Light on the Ring',150,96,38,'harp','cloud','0m 8M 3M am 0m 5m 8M 7s','7--.a.c---h-.e.. / 5--.7---.a.-e... / 0--.3-7.a--.5--- / e-.-c-7---3-----','K...h.s.k.h.S...','0---..2.3-..2...','0..2.1..4..2.1..','AABACDBAABCD'],
 chart:['Astral Cartography',100,108,41,'flute','celesta','0M 7s 2m 5M 9m 4m 2m 7s','c-7-.e.g-l--h... / 7...9--.c-e-7... / 9-.e.c---7-9-e.. / 5---7--.b---7---','K...s..hK...s..h','0-------2---1...','0..1..2.4..3.2..','ABCADCBACD'],
 build:['Assembly Rail',120,104,36,'coral','steel','0m 5m 3M 7s am 8M 3M 7s','0.7.a--7-3.5.7.. / c-.a.g---7-.a... / 3..5-7-.a--.5--. / 7-.3--5-7---a...','K.h.S.h.k.h.S.hh','0..2..1.0...3...','0.2..1..3.2..4..','ABCBDAACABCD'],
 routine:['Glancing Orbit',150,128,40,'reed','harp','0m 3M 8M 7s 0m 5m aM 7s','a--.c.7-3-a-.5.. / 0.3-7.a.c--7.... / c.a-7.e.g---a-7- / 7.a--e--b--7....','K.h.S.khK.h.S.hh','0.0.2..1.0..3.1.','0.1.2..3..4.2.1.','ABACDBCABDBCAD'],
 elite:['Signal Red',120,136,38,'spark','steel','0m 1M 5m 7s 0m 8M 1M 7s','0.7-aha-g-f-7-3- / 1.8-ac-8-.5-8-5- / 5.c-8f-h-c8.5-8- / 7.eb-72.e-b-7---','K.hhSKh.K.hhSkh.','0.03..10.20.1.3.','0.23.1.3.4.2.1.4','ABACDBCBADACDB'],
 boss:['Mass Driver',180,112,33,'grit','organ','0m 1M 8M 7s 0m 6m 3M 7s','0-7----a-8-7.3-- / 1--8-c---8--5-1. / 8-f--c--8---3-8. / 7-e--a-.7-e-a---','K.hkS.hhKkhhS.h.','0---.2.0.0..1.3.','0.2..3..4.2.1...','ABCCDBACBADCBAD'],
 genesis:['Last Transit of the Crown',240,120,38,'brass','organ','0m 8M 1m 7s 0m 6m 3M 7s am 5m 1M 7s','0-3-7-a-c---e--- / 8--c-g-h-e-.c--. / 1-5-8-9-f---8--- / 7--e-a-e-l--e...','K.hhS.k.K.hhS.Kh','0.0.2...3.3.1...','0.2.1.3.0.4.2.3.','ACBDAACDBBCABAD'],
 endless:['Perihelion Drift',180,124,36,'hollow','pick','0m 5m 3M aM 0m 8M 5m 7s','0.7-.a-f-c.g.h-- / 5.8-c---k--f-c-- / 3-a.e.g-h.g-a--- / a.h.e--h-j---e..','K.h.S.hhK.khS.h.','0..0.2.1.0.3.1..','0..2.3..1.4.0.2.','ABCACDBCBACAD'],
 arena:['Dual Beacon',120,110,40,'harp','reed','0M 9m 5M 7s 2m 4m 5M 7s','7.c---g-.e.9.7-- / 9-e.h---l-h-.e-- / 5.c.h----g-9.... / 7--e-d--a--7-5--','K.h.S..hK.h.S...','0---..2.0-1.3...','0.2..1.3..4.2...','ABCBADACBDAD'],
 duel:['Opposition Vector',150,144,37,'spark','steel','0m 3M 1M 7s 0m 8M aM 7s','0.7.ac-.j-h.e-c- / 3.a.fh-.m.k.h-a- / 1.8.c.f-hf.c8--- / 7.e.b-hk-a.eg---','K.khS.hhKkhhSKhh','0.0.2.1.3.0.2.1.','0.2.1.3.4.2.1.0.','ABBDACABCCBDABCD'],
 shop:['Source Crystal',90,96,43,'celesta','harp','0M 2m 9m 5M 0M 4m 5M 7s','c--e-.j-l---e... / e-g--e.c--9--7.. / 9e--h-g---ec-9.. / 5--c-hf---e--c..','K.....s.h...S..h','0-------1---2...','0.2.3..1..4.2...','ABADBCAACD'],
 glory:['Collected Sigils',100,96,41,'coral','cloud','0M 5M 2m 7s 9m 4m 5M 7s','0-4--7-c--h---g- / 5---c--h--l-eh-- / 2-5-9--e---c-9-- / 7e-7.a--e----.7.','K..h..s.k...S...','0---1---2---3...','0..1..2..3..4.1.','AABCDBAACD']
};
export const rebirthScores=Object.fromEntries(Object.entries(takes).map(([key,entry])=>{
 const [title,seconds,bpm,tonic,lead,keys,harmony,motif,drums,bass,arp,form]=entry;
 const chords=harmony.split(' ').map(([note,quality])=>[parseInt(note,36),quality==='M'?major:quality==='s'?suspended:minor]);
 return [key,{key,title,seconds,bpm,tonic,lead,keys,chords,motif:motif.split(' / '),drums,bass,arp,form}];
}));
const hz=n=>440*2**((n-69)/12);

function hold(line,at){
 let length=1;
 while(line[at+length]==='-')length++;
 return length;
}

export function tickRebirth(score,step,stage,play){
 const {key,bpm,chords,tonic,motif,lead,keys,bass,arp,drums,form}=score;
 const bar=step>>4,beat=step%16,phrase=Math.floor(bar/4),u=15/bpm;
 const bars=Math.round(score.seconds*bpm/240),end=bar>=bars-2,opening=bar<4;
 const section=form[phrase%form.length],rear=section==='D',bridge=section==='C',lift=section==='B'||rear;
 const finale=key==='genesis',prep=key==='endless'&&!stage;
 const [root,pitches]=chords[(bar+(bridge?2:0))%chords.length];
 const low=tonic+root-(root>6?12:0),base=low+12;
 const rhythmic=!end&&!prep&&(!finale||stage>=2);
 const note=(voice,midi,span,gain,pan=0)=>play(voice,hz(midi),span*u,gain,pan);
 const silence=marker=>marker===undefined||marker==='-'||marker==='.';
 if(beat===0&&(!finale||stage>=2)){
  const harmony=end?[0,5,7]:pitches.slice(0,3);
  harmony.forEach((value,i)=>note('cloud',(end?tonic+12:base)+value,opening?16:15.6,bridge?.065:.048,i-1));
 }
 if(!silence(bass[beat])&&(!bridge||beat%4===0)){
  note('sub',(end?tonic:low)+pitches[Number(bass[beat])],hold(bass,beat)*.98,end?.11:.145);
 }
 const drum=drums[beat];
 if(rhythmic&&('Kk'.includes(drum))){
  play('round',drum==='K'?130:99,.208,drum==='K'?.29:.18,0,41);
  play('dust',1830,.032,.107,0,310);
 }
 if(rhythmic&&('Ss'.includes(drum))){
  play('dust',drum==='S'?4800:3860,.123,drum==='S'?.16:.103,beat<8?-1:1,1340);
  play('coral',189,.108,.103,0,106);
 }
 if(rhythmic&&(drum==='h'||lift&&beat%4===3)){
  play('dust',8200,beat===14?.105:.05,bridge?.048:.073,beat%4===2?-1:1,5130);
 }
 const line=motif[(bar+(rear?1:0))%motif.length];
 const melody=line[beat];
 if(!silence(melody)&&(!end||beat<10)){
  const pitch=tonic+24+parseInt(melody,36)-(bridge?12:0);
  const length=hold(line,beat);
  note(bridge||prep?keys:lead,pitch,length*.94,prep?.086:.119,bridge?-1:0);
  if(lift&&length>=2&&(!finale||stage>=3))note('coral',pitch+12,length*.88,.038,1);
 }
 if(!prep&&!end&&!silence(arp[beat])&&(!finale||stage>=3)){
  note(keys,base+pitches[Number(arp[beat])]+(lift?12:0),bridge?2.65:1.8,.072,beat<8?-1:1);
 }
 if(finale&&stage>=4&&[0,3,6,10,12].includes(beat))note('organ',base+pitches[(beat>>1)%3],2.3,.077,-1);
 if(finale&&stage>=5&&beat%2===0)note('celesta',base+12+pitches[(bar+beat/2)%5],2.4,.082,1);
 if(!end&&bar%4===3&&beat===14&&rhythmic)play('dust',1900,.155,.092,1,6450);
}
