export const messageReasons=Object.freeze(['abuse','harassment','ads','fraud','hate','sexual','extremism','other']);
export const emotes=['微笑核心','开心方块','加油','胜利','惊讶','疑惑','思考','无奈','哭泣','生气','点赞','握手','庆祝','谢谢','晚安','佩服'];
export const presets=['大家好！','加油！','谢谢！','这关怎么打？','试试激光和连锁。','我过关了！','再试一次。','晚安！'];
export const reasons=['恶意辱骂','骚扰','恶意刷屏','不当名称','不当头像','游戏作弊','违规构筑','广告与诈骗','泄露个人隐私','威胁他人','其他不当内容'];
const token=/\[:(0?[1-9]|1[0-6]):\]/g;
const displayToken=/\[:(0?[1-9]|1[0-6]|98):\]/g;
export function chatParts(text,{legacy=false}={}){
 const parts=[];let start=0;
 for(const match of text.matchAll(legacy?displayToken:token)){
  if(match.index>start)parts.push(text.slice(start,match.index));
  parts.push(Number(match[1]));start=match.index+match[0].length;
 }
 if(start<text.length)parts.push(text.slice(start));
 return parts;
}
export function presetMessage(text){
 return chatParts(text).every(part=>typeof part==='number'||!part.trim()||presets.some(text=>text.normalize('NFKC')===part.normalize('NFKC').trim()));
}
