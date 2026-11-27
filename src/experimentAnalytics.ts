/** Pure, bounded comparison reporting. Customer costs must never be merged with terminal revenue. */
export function parseUserRate(raw:string):number|null{
  const n=Number(raw);
  return raw.trim()!==''&&Number.isFinite(n)&&n>=0&&n<=1e12?n:null;
}
export function exposureDelta(reference:number|null,selected:number|null,rate:number|null):number|null{
  if(reference===null||selected===null||rate===null||!Number.isFinite(reference)||!Number.isFinite(selected)||!Number.isFinite(rate)||reference<0||selected<0||rate<0)return null;
  const result=(selected-reference)*rate;
  return result===0?0:result;
}
export function csvCell(raw:unknown):string{
  if(raw===null||raw===undefined)return '';
  if(typeof raw==='number')return Number.isFinite(raw)?String(raw):'';
  let s=String(raw);
  if(/^\s*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;
  return '"'+s.replace(/"/g,'""')+'"';
}
export function csv(lines:unknown[][]):string{return lines.map(line=>line.map(csvCell).join(',')).join('\r\n');}
