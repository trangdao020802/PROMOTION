// The Windows program (reference/desktop/promotion-lay-bao-cao.ps1) that opens
// Hub pages in the user's own browser and saves them for Promotion. The page
// starts it through a link; the program accepts only the two forms built here.
import {hubDocumentCode} from './hub-document.mjs';

// Same number as $Edition in the program.
export const REPORT_PROGRAM_EDITION=4;
export const REPORT_PROGRAM_FILE='downloads/promotion-lay-bao-cao.ps1';
// Most monthly lists one start may ask for.
export const LIST_LIMIT=24;
const SCHEME='promotion-hub:v'+REPORT_PROGRAM_EDITION;
const DIGITS={transfer:'1',export:'2',payment:'3'};

/** Link that saves the chosen reports, or '' when the choice is incomplete. */
export function reportProgramLink(month,history,reports){
 const digits=[...new Set((reports??[]).map(r=>DIGITS[r]).filter(Boolean))].sort().join('');
 if(!/^20\d{2}-(?:0[1-9]|1[0-2])$/.test(month??'')||![0,1,2].includes(history)||!digits)return '';
 return SCHEME+'/bao-cao/'+month+'/'+history+'/'+digits;
}

/**
 * Hub lists one contract or deposit list per month; the month is the YYMM in
 * the code. Lists not received yet come first, then those with most codes.
 * Returns {lists:[{key,kind,month,codes}], unknown: codes without a month}.
 */
export function hubListMonths(codes,received=new Set()){
 const lists=new Map(),unknown=[];
 for(const value of new Set(codes??[])){
  const ct=hubDocumentCode(value);if(!ct)continue;
  const m=/(\d{2})(0[1-9]|1[0-2])-(CT|DEP)-/.exec(ct);if(!m){unknown.push(ct);continue;}
  const key=(m[3]==='CT'?'c':'d')+m[1]+m[2];
  if(!lists.has(key))lists.set(key,{key,kind:m[3]==='CT'?'contract':'deposit',month:'20'+m[1]+'-'+m[2],codes:[]});
  lists.get(key).codes.push(ct);
 }
 return {unknown,lists:[...lists.values()].sort((a,b)=>received.has(a.key)-received.has(b.key)||b.codes.length-a.codes.length||(a.key<b.key?1:-1))};
}
export const listProgramLink=lists=>lists?.length?SCHEME+'/danh-sach/'+lists.slice(0,LIST_LIMIT).map(l=>l.key).join('.'):'';

/** The list a saved file holds, from the name the program gives it; else null. */
export function hubListFile(name){
 const m=/^Hub_(Contract|Deposit)List_20(\d{2})-(0[1-9]|1[0-2])\.html?$/i.exec(name??'');
 return m&&{key:(m[1].toLowerCase()==='contract'?'c':'d')+m[2]+m[3],kind:m[1].toLowerCase(),month:'20'+m[2]+'-'+m[3]};
}
