// Each entry is the target combat time in seconds for its chapter stage.
// Targets use the V2.0.8 legal-build timings with headroom for manual movement.
export const referenceTimes=Object.freeze([
 15,15,20,30,40,15,20,50,55,100,
 40,20,15,20,20,20,35,15,25,85,
 20,55,40,25,20,60,20,25,50,50,
 15,20,20,25,20,15,15,65,20,65,
 55,20,15,15,20,40,15,15,15,50,
 15,25,15,30,25,15,15,20,75,50,
 20,20,20,25,20,40,15,35,30,50,
 15,15,15,25,15,30,15,30,15,45,
 20,15,15,20,15,30,15,20,15,50,
 15,15,15,15,15,35,15,30,15,25
]);
const ratio=(n,d)=>Math.max(0,Math.min(1,d>0?n/d:0));
export const gradeOf=score=>score>=90?'S':score>=75?'A':score>=60?'B':score>=40?'C':'D';

export function evaluateBattle(level,result,totalBlocks){
 const time=referenceTimes[level-1];
 if(!time||result.exit||!Number.isFinite(result.coreMax)||!Number.isInteger(result.blocksLeft)||!Number.isFinite(result.time))return null;
 const victory=result.win?40:0;
 const health=Math.round(25*ratio(result.hp,result.coreMax));
 const efficiency=result.win?Math.round(20*ratio(time,Math.max(result.time,1))):0;
 const integrity=Math.round(15*ratio(result.blocksLeft,totalBlocks));
 const score=Math.min(result.win?100:59,victory+health+efficiency+integrity);
 return {score,grade:gradeOf(score),reference:time,victory,health,efficiency,integrity};
}

export function recordEvaluation(save,level,result,evaluation){
 const scores=save.chapterScores??={};
 const previous=scores[level];
 const timeMs=Math.round(result.time*1000);
 const score=Math.max(previous?.score??0,evaluation.score);
 const bestTime=Math.min(previous?.timeMs??Infinity,timeMs);
 scores[level]={score,timeMs:bestTime};
 return !previous||score>previous.score||bestTime<previous.timeMs;
}
