// Money columns of Hub's Contract list (/contract/list, GetAllContracts).
// The field holding each amount is recognised from its name, so the result
// always carries the Hub field it came from. When no paid field is found the
// result lists the numeric field names (names only) for diagnosis.
import {hubDocumentCode} from './hub-document.mjs';

export const AMOUNT_ROWS_LIMIT=10_000;
const LIMIT=1e13;
const plain=v=>!!v&&typeof v==='object'&&!Array.isArray(v);
const safeKey=k=>typeof k==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,59}$/.test(k)&&!/token|session|pass|auth|secret|credential/i.test(k);
const fold=v=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[đĐ]/g,'d').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const contractCode=v=>{const ct=hubDocumentCode(v);return ct?.includes('-CT-')?ct:null;};

// A money value from Hub JSON or a table cell: 1234567, "1234567",
// "1.234.567", "1,234,567", "1.234.567 ₫" or "1,234,567.00".
export function hubMoney(value){
 if(typeof value==='number')return Number.isFinite(value)&&Math.abs(value)<=LIMIT?Math.round(value*100)/100:null;
 if(typeof value!=='string')return null;
 let s=value.replace(/\s|₫|đ|vnd|VND|VNĐ/g,'');
 if(!/^-?[\d.,]{1,24}$/.test(s)||!/\d/.test(s))return null;
 const negative=s.startsWith('-');s=s.replace(/^-/,'');
 // One or two trailing digits after the last separator are decimals.
 const decimal=/[.,](\d{1,2})$/.exec(s);
 const whole=(decimal?s.slice(0,decimal.index):s).replace(/[.,]/g,'');
 if(!/^\d+$/.test(whole))return null;
 const n=Number(whole)+(decimal?Number(decimal[1].padEnd(2,'0'))/100:0);
 return Number.isFinite(n)&&n<=LIMIT?(negative?-n:n):null;
}

const ROLES={
 paid:{names:['PaidAmount','TotalPaidAmount','TotalPaid','AmountPaid','PaidMoney','TotalPaidMoney','MoneyPaid','PaidTotal','Paid'],
  pattern:/paid/i,exclude:/unpaid|remain|debt|need|must|before|percent|rate|date|time|status|^is|count|type|hour|id$/i},
 total:{names:['FinalAmount','FinalPayAmount','FinalPaymentAmount','TotalFinalAmount','FinalPrice','ContractAmount','TotalAmount','TotalMoney','AmountAfterDiscount','TotalPrice'],
  pattern:/^(?:final|total|contract)\w*(?:amount|money|price)$/i,exclude:/paid|remain|debt|discount|before|percent|rate|hour|count|gift/i},
 remaining:{names:['RemainAmount','RemainingAmount','RemainMoney','DebtAmount','TotalDebt','Debt','UnpaidAmount','OwedAmount','TotalRemain','Remain','Remaining'],
  pattern:/remain|debt|unpaid|owe/i,exclude:/date|time|status|^is|count|percent|rate|hour|day/i},
};
const STUDENT=['StudentCode','KidCode','StudentNo','KidNo','LearnerCode'],STUDENT_NAME=['StudentName','KidName','FullName','KidFullName','StudentFullName','LearnerName'];
const studentCode=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(v.trim())?v.trim():typeof v==='number'&&Number.isSafeInteger(v)&&v>0?String(v):'';
const name=v=>typeof v==='string'?v.trim().replace(/\s+/g,' ').slice(0,200):'';

function records(value){
 for(let depth=0;depth<4;depth++){
  if(Array.isArray(value))return value.length<=AMOUNT_ROWS_LIMIT?value:null;
  if(!plain(value))return null;
  value=value.Data??value.data??value.Result??value.result??value.ListData??value.Items??value.items;
 }
 return null;
}
function pick(keys,role){
 const lower=new Map(keys.map(k=>[k.toLowerCase(),k]));
 for(const n of role.names){const k=lower.get(n.toLowerCase());if(k)return k;}
 const found=keys.filter(k=>role.pattern.test(k)&&!role.exclude.test(k));
 return found.length===1?found[0]:null;
}

// The amounts of every CT in one GetAllContracts response.
export function projectContractAmounts(value){
 const list=records(value);if(!list)return null;
 const numeric=new Set(),strings=new Set();
 for(const r of list.slice(0,200)){
  if(!plain(r))continue;
  for(const [k,v]of Object.entries(r)){if(!safeKey(k))continue;if(hubMoney(v)!==null&&typeof v!=='boolean')numeric.add(k);else if(typeof v==='string')strings.add(k);}
 }
 const keys=[...numeric];
 const fields={paid:pick(keys,ROLES.paid),total:pick(keys,ROLES.total),remaining:pick(keys,ROLES.remaining)};
 for(const role of ['paid','total','remaining'])if(fields[role]&&Object.entries(fields).some(([other,k])=>other!==role&&k===fields[role]))fields[role]=null;
 const all=[...new Set([...numeric,...strings])],lower=new Map(all.map(k=>[k.toLowerCase(),k]));
 fields.student=STUDENT.map(n=>lower.get(n.toLowerCase())).find(Boolean)??null;
 fields.studentName=STUDENT_NAME.map(n=>lower.get(n.toLowerCase())).find(Boolean)??null;
 // Without a paid field, total − remaining is the paid amount Hub shows.
 const derived=!fields.paid&&!!fields.total&&!!fields.remaining;
 const rows=[];
 for(const r of list){
  if(!plain(r))continue;const ct=contractCode(r.ContractNo);if(!ct)continue;
  const total=fields.total?hubMoney(r[fields.total]):null,remaining=fields.remaining?hubMoney(r[fields.remaining]):null;
  const paid=fields.paid?hubMoney(r[fields.paid]):derived&&total!==null&&remaining!==null?Math.round((total-remaining)*100)/100:null;
  rows.push({ct,paid,total,remaining,student:fields.student?studentCode(r[fields.student]):'',studentName:fields.studentName?name(r[fields.studentName]):''});
 }
 return {source:'network',fields,derived,rows,numericKeys:keys.slice(0,40),count:list.length};
}

// Several responses (pages) of the same month: later rows win.
export function mergeContractAmounts(a,b){
 if(!a)return b??null;if(!b)return a;
 const better=b.fields.paid||b.derived?b:a;
 const rows=new Map([...a.rows,...b.rows].map(r=>[r.ct,r]));
 return {...better,rows:[...rows.values()].slice(0,AMOUNT_ROWS_LIMIT),numericKeys:[...new Set([...a.numericKeys,...b.numericKeys])].slice(0,40),count:a.count+b.count};
}

// The rendered Contract list table: headers and cell texts.
const TABLE={
 paid:/^(?:total )?paid(?: amount| money)?$|^amount paid$|^(?:so )?tien da (?:dong|thu|thanh toan)$|^da (?:dong|thu|thanh toan)$|^tong (?:tien )?da (?:dong|thu|thanh toan)$/,
 total:/^(?:final )?(?:total )?(?:amount|money|price)(?: after discount)?$|^final pay(?:ment)? amount(?: contract)?$|^(?:gia tri|tong tien) (?:hop dong|ct)$|^contract amount$/,
 remaining:/^(?:remain|remaining|debt|unpaid)(?: amount| money)?$|^(?:so tien )?con (?:lai|no|thieu)$/,
 student:/^student (?:code|id|no)$|^ma (?:hoc vien|hv)$/,
 studentName:/^student(?: full)? name$|^(?:ten |ho ten |ho va ten )?hoc vien$|^full name$/,
};
export function amountsFromTable(table){
 const headers=(table?.headers??[]).map(fold);if(!headers.length||!Array.isArray(table.rows))return null;
 const col=role=>{const found=headers.map((h,i)=>TABLE[role].test(h)?i:-1).filter(i=>i>=0);return found.length===1?found[0]:-1;};
 const index={paid:col('paid'),total:col('total'),remaining:col('remaining'),student:col('student'),studentName:col('studentName')};
 const derived=index.paid<0&&index.total>=0&&index.remaining>=0,raw=table.headers;
 const fields={paid:index.paid>=0?String(raw[index.paid]).trim().slice(0,60):null,total:index.total>=0?String(raw[index.total]).trim().slice(0,60):null,remaining:index.remaining>=0?String(raw[index.remaining]).trim().slice(0,60):null,
  student:index.student>=0?String(raw[index.student]).trim().slice(0,60):null,studentName:index.studentName>=0?String(raw[index.studentName]).trim().slice(0,60):null};
 const rows=[];
 for(const cells of table.rows.slice(0,AMOUNT_ROWS_LIMIT)){
  if(!Array.isArray(cells))continue;
  const codes=[...new Set(cells.map(c=>String(c??'').match(/[A-Z0-9]+-CT-\d{4,20}/i)?.[0]).map(contractCode).filter(Boolean))];if(codes.length!==1)continue;
  const at=i=>i>=0?hubMoney(String(cells[i]??'')):null,total=at(index.total),remaining=at(index.remaining);
  const paid=index.paid>=0?at(index.paid):derived&&total!==null&&remaining!==null?Math.round((total-remaining)*100)/100:null;
  rows.push({ct:codes[0],paid,total,remaining,student:index.student>=0?studentCode(String(cells[index.student]??'')):'',studentName:index.studentName>=0?name(String(cells[index.studentName]??'')):''});
 }
 return {source:'table',fields,derived,rows,numericKeys:[],headers:raw.map(h=>String(h).trim().slice(0,60)).filter(Boolean).slice(0,40),count:rows.length};
}

// Validated amounts limited to the requested CTs. Used at every hop.
export function filterContractAmounts(value,codes){
 if(!plain(value)||!['network','table'].includes(value.source)||!plain(value.fields)||!Array.isArray(value.rows)||value.rows.length>AMOUNT_ROWS_LIMIT)return null;
 const label=v=>v===null||v===undefined?null:typeof v==='string'&&v.length<=60&&!/[<>]/.test(v)?v:undefined;
 const fields={};for(const k of ['paid','total','remaining','student','studentName']){const v=label(value.fields[k]);if(v===undefined)return null;fields[k]=v;}
 const wanted=codes?new Set(codes.map(contractCode).filter(Boolean)):null,money=v=>v===null||typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=LIMIT;
 const rows=new Map();
 for(const r of value.rows){
  if(!plain(r))return null;const ct=contractCode(r.ct);if(!ct||!money(r.paid)||!money(r.total)||!money(r.remaining))return null;
  if(typeof r.student!=='string'||r.student&&!studentCode(r.student)||typeof r.studentName!=='string'||r.studentName.length>200)return null;
  if(wanted&&!wanted.has(ct))continue;
  rows.set(ct,{ct,paid:r.paid,total:r.total,remaining:r.remaining,student:r.student,studentName:r.studentName});
 }
 const names=list=>Array.isArray(list)?list.filter(v=>typeof v==='string'&&v.length<=60&&!/[<>]/.test(v)).slice(0,40):[];
 return {source:value.source,fields,derived:value.derived===true,rows:[...rows.values()],numericKeys:names(value.numericKeys),headers:names(value.headers),count:Number.isSafeInteger(value.count)&&value.count>=0?Math.min(value.count,1e6):0};
}
export const contractAmountsReadable=value=>!!value&&(!!value.fields?.paid||value.derived===true);
