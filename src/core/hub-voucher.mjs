export const HUB_VOUCHERS='https://hub24.apollo.vn:7777/giftcode/manage';
const HUB='https://hub24.apollo.vn:7777';
const text=value=>String(value??'').trim().replace(/\s+/g,' ');
const fold=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
export const giftcodeKey=value=>text(value).toUpperCase();
export function voucherRequest(value){
 if(!value||typeof value!=='object'||Object.keys(value).some(k=>!['code','url'].includes(k))||typeof value.code!=='string')return null;
 const code=giftcodeKey(value.code),url=value.url===undefined?null:voucherDetailURL(value.url);
 if(!code||code==='0'||code.length>150||/[\x00-\x1f\x7f]/.test(value.code)||value.url!==undefined&&!url)return null;
 return {code,...(url?{url}:{})};
}
export function voucherSearchFields(value){
 if(!value||typeof value!=='object'||Object.keys(value).some(key=>!['keyword','dateRange','separator','join','start','end'].includes(key)))return null;
 const name=value=>typeof value==='string'&&/^[A-Za-z][A-Za-z0-9_]{0,49}$/.test(value)&&!/token|session|pass|auth|secret|credential/i.test(value);
 if(!name(value.keyword))return null;
 if(value.dateRange){
  if(!name(value.dateRange)||value.keyword===value.dateRange||!['-','/'].includes(value.separator)||![' to ',' - '].includes(value.join)||value.start||value.end)return null;
  return {keyword:value.keyword,dateRange:value.dateRange,separator:value.separator,join:value.join};
 }
 if(value.start||value.end){
  if(!name(value.start)||!name(value.end)||new Set([value.keyword,value.start,value.end]).size!==3||value.separator||value.join)return null;
  return {keyword:value.keyword,start:value.start,end:value.end};
 }
 return Object.keys(value).length===1?{keyword:value.keyword}:null;
}
export function voucherSearchURL(expected,fields){
 const request=voucherRequest(expected),observed=voucherSearchFields(fields);
 if(!request||!observed)return null;
 const url=new URL(HUB_VOUCHERS);url.searchParams.set(observed.keyword,request.code);
 if(observed.dateRange){const s=observed.separator;url.searchParams.set(observed.dateRange,`01${s}01${s}2000${observed.join}31${s}12${s}2099`);}
 if(observed.start){url.searchParams.set(observed.start,'2000-01-01');url.searchParams.set(observed.end,'2099-12-31');}
 return url.href;
}
export function observedVoucherSearch(input,url){
 const form=input?.form||input?.closest?.('form');if(!form)return null;
 try{
  const action=new URL(form.getAttribute('action')||url,url);
  if((form.getAttribute('method')||'get').toLowerCase()!=='get'||action.origin!==HUB||action.pathname.toLowerCase()!=='/giftcode/manage'||action.username||action.password||action.hash)return null;
 }catch{return null;}
 const fields={keyword:input.name};
 const inputs=[...form.querySelectorAll('input')].filter(control=>control!==input&&['text','date'].includes(control.type)&&!/token|session|pass|auth|secret|credential/i.test(control.name));
 const range=inputs.map(control=>({control,match:/^\s*\d{2}([-\/])\d{2}\1\d{4}( to | - )\d{2}\1\d{2}\1\d{4}\s*$/.exec(control.value??'')})).filter(item=>item.match);
 if(range.length>1)return null;
 if(range.length===1)return voucherSearchFields({...fields,dateRange:range[0].control.name,separator:range[0].match[1],join:range[0].match[2]});
 const starts=inputs.filter(control=>/^(?:startDate|fromDate)$/i.test(control.name)),ends=inputs.filter(control=>/^(?:endDate|toDate)$/i.test(control.name));
 if(starts.length||ends.length){
  if(starts.length!==1||ends.length!==1||![starts[0],ends[0]].every(control=>control.type==='date'||/^\d{4}-\d{2}-\d{2}$/.test(control.value)))return null;
  return voucherSearchFields({...fields,start:starts[0].name,end:ends[0].name});
 }
 return voucherSearchFields(fields);
}
export function voucherDetailURL(value){
 try{
  const url=new URL(value,HUB),pairs=[...url.searchParams];
  const path=/^\/giftcode\/(?:detail|view|edit|update)\/[1-9]\d{0,14}\/?$/i.test(url.pathname)&&!url.search;
  const query=/^\/giftcode\/(?:detail|view|edit|update)\/?$/i.test(url.pathname)&&pairs.length===1&&/^(?:id|giftcodeId|voucherId)$/i.test(pairs[0][0])&&/^[1-9]\d{0,14}$/.test(pairs[0][1]);
  return url.origin===HUB&&!url.username&&!url.password&&!url.hash&&(path||query)?url.href:null;
 }catch{return null;}
}
export function voucherCodesURL(value,parent){
 try{
  const detail=voucherDetailURL(parent);if(!detail)return null;
  const p=new URL(detail),parentId=p.pathname.match(/\/(\d+)\/?$/)?.[1]||[...p.searchParams.values()][0],url=new URL(value,HUB),pairs=[...url.searchParams];
  const path=url.pathname.match(/^\/giftcode\/(?:listgiftcodes?|giftcodelist|codelist|codes|list)\/([1-9]\d{0,14})\/?$/i);
  const query=/^\/giftcode\/(?:listgiftcodes?|giftcodelist|codelist|codes|list)\/?$/i.test(url.pathname)&&pairs.length===1&&/^(?:id|giftcodeId|voucherId|parentId)$/i.test(pairs[0][0])&&/^[1-9]\d{0,14}$/.test(pairs[0][1]);
  const id=path&&!url.search?path[1]:query?pairs[0][1]:null;
  return url.origin===HUB&&!url.username&&!url.password&&!url.hash&&id===parentId?url.href:null;
 }catch{return null;}
}
export const VOUCHER_LABELS=Object.freeze({
 'voucher name':'label','ten voucher':'label','code prefix':'prefix','giftcode no':'code','giftcode no.':'code','gift code':'code','giftcode':'code',
 'discount amount':'discount','discount type':'discountType','minimum':'minimum','maximum':'maximum','start date':'startDate','end date':'endDate',
 'center':'center','center code':'centerCode','region':'region','status':'status','description':'description','created by':'creator',
 'student id':'studentId','student code':'studentId','student name':'studentName','ten hoc vien':'studentName'
});
export const voucherLabel=value=>VOUCHER_LABELS[fold(value).replace(/\s*[:*]\s*$/,'').trim()]??null;
const present=value=>!!text(value)&&!/^choose\b|^select\b|^chọn\b|^[-—]+$/i.test(text(value));
export function hubDate(value){
 const s=text(value);let match=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T].*)?$/),ymd;
 if(match)ymd=match.slice(1,4).join('-');else{match=s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})(?:\s.*)?$/);if(match)ymd=[match[3],match[2],match[1]].join('-');}
 if(!ymd)return '';const date=new Date(ymd+'T00:00:00Z');return Number.isFinite(+date)&&date.toISOString().slice(0,10)===ymd?ymd:'';
}
export function hubNumber(value){
 let s=text(value).replace(/(?:VND|VNĐ|₫|đ|%)/gi,'').replace(/\s/g,'');if(!s||!/^\d[\d.,]*$/.test(s))return null;
 if(/^\d{1,3}(?:[.,]\d{3})+$/.test(s))s=s.replace(/[.,]/g,'');else if(s.includes(',')&&!s.includes('.'))s=s.replace(',','.');
 const n=Number(s);return Number.isFinite(n)&&n>=0&&n<=1e13?n:null;
}
export function hubDiscountType(value){
 const s=text(value),normalized=fold(s);
 const percent=/%|\bpercent(?:age)?\b|\bphan tram\b/.test(normalized);
 const amount=/[₫đĐ]/.test(s)||/\bvnd\b|\bdong\b|\bfixed(?: amount)?\b|\bamount\b|\bso tien\b/.test(normalized)||/^(?:\(?\s*)d(?:\s*\)?)$/i.test(s);
 return percent&&amount?'conflict':percent?'percent':amount?'amount':'';
}
// Only a literal displayed suffix can be discovered from an adjacent node.
// In particular, the word "amount" in a label is not a currency suffix.
export function hubDiscountUnit(value){
 const s=text(value).replace(/^[([]\s*|\s*[)\]]$/g,'');
 return s==='%'?'%':/^(?:đ|₫|vnd|vnđ)$/iu.test(s)?'VND':'';
}
export function hubPercentNumber(value){
 const s=text(value).replace(/\s*%\s*$/,'').trim();
 if(!/^\d+(?:[.,]\d+)?$/.test(s))return null;
 const n=Number(s.replace(',','.'));return Number.isFinite(n)&&n>=0?n:null;
}
export function readHubDiscountUnit(control,group,visible=()=>true){
 if(!control)return '';
 const textOf=e=>text(e?.tagName==='SELECT'?[...(e.selectedOptions??[])].map(o=>o.textContent).join(' '):e?.textContent);
 const suffixOf=e=>e&&visible(e)?hubDiscountUnit(textOf(e)):'';
 const adjacent=suffixOf(control.nextElementSibling);if(adjacent)return adjacent;
 let root=control.closest?.('.input-group')||control.parentElement;
 for(let depth=0;root&&depth<6;depth++,root=root.parentElement){
  const controls=[...root.querySelectorAll('input:not([type="hidden"]),select,textarea')];
  if(controls.some(e=>e!==control&&!(e.tagName==='SELECT'&&suffixOf(e))))break;
  // Never cross another labeled value, including read-only Minimum/Maximum.
  const otherLabels=[...root.querySelectorAll('label,dt')].filter(e=>voucherLabel(textOf(e))&&voucherLabel(textOf(e))!=='discount');
  if(otherLabels.length)break;
  const candidates=[...root.querySelectorAll('.input-group-addon,.input-group-text,.input-group-append,span,small,b,strong,em,select')];
  for(let cursor=control;cursor&&cursor!==root;cursor=cursor.parentElement)if(cursor.nextElementSibling)candidates.push(cursor.nextElementSibling);
  const units=[...new Set(candidates.filter(e=>!control.compareDocumentPosition||(control.compareDocumentPosition(e)&4)!==0).map(suffixOf).filter(Boolean))];
  if(units.length)return units.join(' '); // conflicting suffixes stay a conflict
  if(root===group)break;
 }
 return '';
}
export function hubVoucherStatus(value){
 const s=fold(value);if(/^(?:inactive|disabled|cancelled|canceled|rejected|not applied|khong ap dung)$/.test(s))return 'INACTIVE';
 if(/^(?:active|being applied|approved|dang ap dung)$/.test(s))return 'ACTIVE';
 if(/^(?:closed|used|da dong|da su dung)$/.test(s))return 'CLOSED';
 return 'UNKNOWN';
}
export function voucherListChoice(rows){
 const candidates=(rows??[]).filter(row=>voucherDetailURL(row.url));
 const urls=[...new Set(candidates.map(row=>voucherDetailURL(row.url)))];
 return urls.length===1?{url:urls[0],record:candidates.find(row=>voucherDetailURL(row.url)===urls[0])}:null;
}
const payloadFields=new Set(['code','url','label','center','startDate','endDate','type','amount','rate','minimum','maximum','status','creator','description','studentId','studentName','checkedAt']);
export function voucherPayload(value,expected,url){
 const request=voucherRequest(expected),detail=voucherDetailURL(value?.url);
 if(!request||!value||typeof value!=='object'||Object.keys(value).some(k=>!payloadFields.has(k))||giftcodeKey(value.code)!==request.code||!detail||request.url&&detail!==request.url||url&&detail!==voucherDetailURL(url))return null;
 for(const key of ['label','center','startDate','endDate','creator','description','studentId','studentName','checkedAt'])if(typeof value[key]!=='string'||value[key].length>(key==='center'?2000:key==='description'?1500:200))return null;
 if(value.startDate&&hubDate(value.startDate)!==value.startDate||value.endDate&&hubDate(value.endDate)!==value.endDate||value.startDate&&value.endDate&&value.startDate>value.endDate)return null;
 if(!['','amount','percent'].includes(value.type)||!['ACTIVE','CLOSED','INACTIVE','UNKNOWN'].includes(value.status))return null;
 for(const key of ['amount','rate','minimum','maximum'])if(value[key]!==null&&(typeof value[key]!=='number'||!Number.isFinite(value[key])||value[key]<0||value[key]>(key==='rate'?1:1e13)))return null;
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(value.checkedAt)||!Number.isFinite(Date.parse(value.checkedAt)))return null;
 return {...value,code:request.code,url:detail};
}
export function parseVoucherDetail(page,expected){
 const request=voucherRequest(expected),url=voucherDetailURL(page?.url);if(!request||!url||request.url&&request.url!==url)return {error:'identity'};
 const pairs=page.pairs??[],values={};
 for(const pair of pairs){const key=voucherLabel(pair.label);if(key&&present(pair.value))(values[key]??=[]).push(text(pair.value));}
 const unique=key=>[...new Set(values[key]??[])];
 if(['label','discount','discountType','minimum','maximum','startDate','endDate','studentId','studentName'].some(k=>unique(k).length>1))return {error:'conflict'};
 // A matching search field or Code prefix is never proof of a full Giftcode.
 const exact=(page.giftcodes??[]).filter(row=>giftcodeKey(row.code)===request.code),explicit=unique('code').includes(request.code);
 if(!explicit&&!exact.length)return {error:'code_unconfirmed'};
 if(exact.some(row=>exact.some(other=>['studentId','studentName','status'].some(k=>present(row[k])&&present(other[k])&&fold(row[k])!==fold(other[k])))))return {error:'conflict'};
 const list=page.list??{},row=exact[0]??{},one=key=>unique(key)[0]??'',conditions=text(list.conditions);
 const observed=conditions.match(/discount amount\s*:\s*([\d.,]+)\s*(%|VND|VNĐ|₫|đ)?/i);
 const discount=one('discount')||observed?.[1]||'',unit=pairs.filter(p=>voucherLabel(p.label)==='discount').map(p=>p.unit??'').join(' ');
 // Only the displayed unit/type can select percent versus VND. A bare number,
 // Code prefix, voucher title, Minimum and Maximum do not establish a unit.
 const inline=/^\s*[\d.,]+\s*(%|VND|VNĐ|₫|đ)\s*$/iu.exec(discount)?.[1];
 const suffixTypes=[unit,inline,...(!one('discount')?[observed?.[2]]:[])].map(hubDiscountType).filter(Boolean);
 const types=[...new Set(suffixTypes.length?suffixTypes:[hubDiscountType(one('discountType'))].filter(Boolean))];
 const amount=types[0]==='percent'?hubPercentNumber(discount):hubNumber(discount);
 if(discount&&amount===null)return {error:'amount'};
 if(amount!==null&&(types.length!==1||types[0]==='conflict'))return {error:'unit'};
 const type=amount===null?'':types[0];if(type==='percent'&&amount>100)return {error:'amount'};
 const rowCenters=[...new Set(exact.map(r=>text(r.centerCode)).filter(Boolean))];
 const scope=rowCenters.join(', ')||unique('centerCode').join(', ')||unique('center').join(', ')||unique('region').join(', ')||text(list.center);
 const payload={code:request.code,url,label:one('label')||text(list.label),center:scope,startDate:hubDate(one('startDate')||list.startDate),endDate:hubDate(one('endDate')||list.endDate),
  type,amount:type==='amount'?amount:null,rate:type==='percent'?amount/100:null,minimum:hubNumber(one('minimum')||list.minimum),maximum:hubNumber(one('maximum')||list.maximum),
  status:hubVoucherStatus(row.status||one('status')||list.status),creator:one('creator')||text(list.creator),description:one('description'),
  studentId:text(row.studentId)||one('studentId'),studentName:text(row.studentName)||one('studentName'),checkedAt:page.checkedAt||new Date().toISOString()};
 return voucherPayload(payload,request,url)?{payload}:{error:'invalid'};
}
export function withVoucherProfile(value,profile={}){
 const result={...value},student=text(profile.studentId);
 if(student){if(text(result.studentId)&&giftcodeKey(result.studentId)!==giftcodeKey(student))result.status='PENDING';result.studentId=student;result.studentName=text(profile.studentName)||result.studentName;}
 if(!text(result.center))result.center=text(profile.center);
 return result;
}
export {SKIPPABLE_VOUCHER_ERRORS,skippableVoucherError} from './voucher-errors.mjs';
export const INFERRED_NOTE='[Suy từ tên mã]';
// The month a Contract is carried out in, from its code (YYMM-CT-…), else now.
export function voucherMonth(ct,now=new Date()){
 const match=/(\d{2})(\d{2})-(?:CT|DEP)-\d{4,20}\s*$/i.exec(text(ct)),month=match?Number(match[2]):0,fromCode=month>=1&&month<=12;
 const year=fromCode?2000+Number(match[1]):now.getFullYear(),m=fromCode?month:now.getMonth()+1,mm=String(m).padStart(2,'0');
 const last=String(new Date(Date.UTC(year,m,0)).getUTCDate()).padStart(2,'0');
 return {start:`${year}-${mm}-01`,end:`${year}-${mm}-${last}`,label:`${mm}/${year}`,source:fromCode?'ct':'today'};
}
// A Giftcode No that names one percentage, e.g. 20%DACQUYEN… or CEO30%EC…,
// gives the discount when Hub cannot confirm the code. Validity defaults to
// the month of the Contract. The values stay PENDING with a visible note.
export function inferVoucherFromCode(code,{ct='',now=new Date()}={}){
 const values=[...giftcodeKey(code).matchAll(/(\d{1,3}(?:[.,]\d{1,2})?)\s*%/g)].map(m=>Number(m[1].replace(',','.')));
 const rates=[...new Set(values)];
 if(rates.length!==1||!(rates[0]>0&&rates[0]<=100))return null;
 const month=voucherMonth(ct,now);
 return {type:'percent',percent:rates[0],rate:Math.round(rates[0]*100)/10000,startDate:month.start,endDate:month.end,month:month.label,monthSource:month.source};
}
// Fill only missing discount, dates and name from an inference.
export function withInferredVoucher(value,guess,{reason=''}={}){
 if(!guess)return null;
 const result={...value},filled=[];
 const hasDiscount=result.type==='percent'?result.rate>0:result.type==='amount'?result.amount>0:false;
 if(!hasDiscount){result.type='percent';result.rate=guess.rate;result.amount=null;filled.push('type','rate');}
 if(!result.startDate&&!result.endDate){result.startDate=guess.startDate;result.endDate=guess.endDate;filled.push('startDate','endDate');}
 if(!filled.length)return {voucher:value,filled};
 if(!text(result.label)){result.label='Giảm '+guess.percent+'% (suy từ tên mã)';filled.push('label');}
 const fmt=d=>d.split('-').reverse().join('/'),why=text(reason).replace(/[[\]]/g,'').slice(0,300);
 const note=`${INFERRED_NOTE} Giảm ${guess.percent}% theo ký hiệu % trong Giftcode No; hiệu lực tạm ${fmt(result.startDate)} – ${fmt(result.endDate)} theo ${guess.monthSource==='ct'?'tháng của CT':'tháng hiện tại'}. Chưa xác minh trên Hub${why?' ('+why+')':''}. Cần đối chiếu trước khi duyệt.`;
 result.approvalNote=[text(result.approvalNote).replace(/\s*\[Suy từ tên mã\][^[]*/g,''),note].filter(Boolean).join('\n').slice(0,2000);
 result.status=result.status==='INACTIVE'||result.status==='REJECTED'?result.status:'PENDING';result.inferredFrom='code';
 return {voucher:result,filled};
}
export function mergeHubVoucher(value,source,profile={}){
 const payload=voucherPayload(source,{code:value.code});if(!payload)throw Error('Kết quả Hub không xác nhận đúng Giftcode đầy đủ.');
 // Values guessed from the code name give way to what Hub confirms.
 const base=value.inferredFrom==='code'?{...value,label:'',startDate:'',endDate:'',type:'',amount:null,rate:null}:value;
 let result=withVoucherProfile(base,profile);result.inferredFrom='';
 for(const key of ['label','center','startDate','endDate','type'])if(payload[key])result[key]=payload[key];
 for(const key of ['amount','rate','minimum','maximum'])if(payload[key]!==null)result[key]=payload[key];
 if(!payload.type){result.type='';result.amount=null;result.rate=null;}
 // Student assignment is the current Contract/profile. A voucher catalogue's
 // creator/last-used student is not the owner of every Contract using the code.
 if(!profile.studentId&&payload.studentId)result.studentId=payload.studentId;if(!profile.studentName&&payload.studentName)result.studentName=payload.studentName;
 if(profile.centerName&&fold(result.center)===fold(profile.centerName)&&profile.center)result.center=profile.center;
 if(result.type==='percent')result.amount=null;else if(result.type==='amount')result.rate=null;
 const changed=['code','studentId','studentName','center','startDate','endDate','type','amount','rate','minimum','maximum'].some(k=>JSON.stringify(value[k]??null)!==JSON.stringify(result[k]??null));
 result.status=payload.status==='INACTIVE'?'INACTIVE':changed||!['APPROVED','CLOSED'].includes(value.status)?'PENDING':value.status;
 result.hubUrl=payload.url;result.hubCheckedAt=payload.checkedAt;result.hubStatus=payload.status;
 const note=text(value.approvalNote).replace(/\s*\[Hub voucher\][\s\S]*$/,'').replace(/\s*\[Suy từ tên mã\][^[]*/g,'');
 const evidence=`[Hub voucher] ${payload.code} · ${payload.url} · ${payload.checkedAt} · trạng thái: ${payload.status}${payload.creator?' · tạo bởi: '+payload.creator:''}${payload.description?' · '+payload.description:''}`;
 result.approvalNote=[note,evidence].filter(Boolean).join('\n').slice(0,2000);
 return result;
}
export function voucherRecordProfile(row){
 const c=row?.cells;if(!c)return {};
 return {ct:text(c.contractTotal||row.ct||c.C),studentId:text(c.F),studentName:text(c.G),center:text(c.B),centerName:text(c.A)};
}
export function profileForVoucherCode(records,code){
 const request=voucherRequest({code});if(!request)return {};
 const matches=(records??[]).filter(row=>giftcodeKey(row.cells?.K)===request.code);
 return matches.length===1?voucherRecordProfile(matches[0]):{};
}
