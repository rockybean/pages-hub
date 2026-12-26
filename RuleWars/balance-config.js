// Snapshot these values with each official run. Historical tuning records can
// still be replayed exactly because they do not contain a chapter preset.
const chapterBands=[
 [.70,.65,40],[.75,.70,35],[.80,.75,30],[.82,.78,28],[.85,.80,25],
 [.87,.83,23],[.90,.85,20],[.91,.88,18],[.93,.90,15],[.95,.92,12]
];

// These layouts were run with the same seed and ordinary legal test build on
// both engines. Their shorter corridors and close-range bursts need extra room.
const chapterAdjustments={
 11:[.70,.65],15:[.62,.56],24:[.67,.61],60:[.82,.78],
 79:[.88,.88],90:[.90,.90],96:[.86,.84]
};

export function chapterBalance(number){
 if(!Number.isInteger(number)||number<1||number>100)return null;
 const [hp,damage,targetReduction]=number===100?[.96,.94,10]:chapterBands[Math.floor((number-1)/10)];
 const [life,attack]=chapterAdjustments[number]??[hp,damage];
 return {hp:life,damage:attack,targetReduction,finale:number===100};
}

export function activeTuning(number, values){
 const stage=values?.stages?.[number]??null;
 const weapons=values?.weapons??{};
 const chapter=chapterBalance(number);
 return chapter||stage||Object.keys(weapons).length?{stage,weapons,chapter}:null;
}
export function configuredLevel(level,tuning){
 if(!tuning)return level;
 return {...level,cap:tuning.stage?.cap??level.cap,runtime:tuning};
}
