// Display only. Expand Number's shortest round-trip decimal without inventing precision.
// The simulation retains its existing IEEE-754 precision and never reads this text.
export function formatCombat(value){
 if(!Number.isFinite(value))return '—';
 if(value<=0)return '0';
 const text=String(value);
 if(!/[eE]/.test(text))return text;
 const [mantissa,exponent]=text.toLowerCase().split('e');
 const digits=mantissa.replace('.',''),point=(mantissa.indexOf('.')<0?mantissa.length:mantissa.indexOf('.'))+Number(exponent);
 if(point<=0)return '0.'+'0'.repeat(-point)+digits;
 if(point>=digits.length)return digits+'0'.repeat(point-digits.length);
 return digits.slice(0,point)+'.'+digits.slice(point);
}
export function combatLines(text,width=18){return text.match(new RegExp('.{1,'+width+'}','g'))||['0'];}
