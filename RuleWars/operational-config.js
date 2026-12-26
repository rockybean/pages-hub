export const defaults=Object.freeze({lootPrice:300,renamePrice:1000,worldInterval:5,dmInterval:2,maintenance:false,stages:null,weapons:null});
let current=defaults,revision=0;
export const gameConfigVersion=()=>revision;
export const gameConfig=()=>current;
export const useGameConfig=next=>{
 const values={...defaults,...next?.values};revision=next?.version??0;
 if(Object.keys(defaults).some(key=>values[key]!==current[key])){
  current=values;
  globalThis.dispatchEvent?.(new Event('rw-config'));
 }
};
