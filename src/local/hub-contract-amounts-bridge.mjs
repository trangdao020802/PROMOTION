// Reads paid amounts of CTs from Hub's Contract list through the bridge, one
// month of CT codes (at most 2,000) per request.
import {filterContractAmounts,contractAmountsReadable} from '../core/hub-contract-amounts.mjs';
import {hubDocumentCode} from '../core/hub-document.mjs';
import {HUB_BRIDGE_VERSION,bridgeVersionAtLeast} from '../core/hub-bridge-version.mjs';
const CHANNEL='promotion-hub/v1';
export const AMOUNTS_BRIDGE_VERSION=HUB_BRIDGE_VERSION;
const fail=(message,code)=>Object.assign(Error(message),{code});
const randomId=prefix=>prefix+'-'+Array.from(crypto.getRandomValues(new Uint8Array(12)),b=>b.toString(16).padStart(2,'0')).join('');
// Errors after which the remaining months are not tried.
const STOP=['cancelled','bridge','hub_login','hub_tab_missing','hub_busy'];

// Same grouping as the bridge: kind and month of the CT code.
export function amountGroups(codes){
 const groups=new Map();
 for(const value of codes??[]){
  const ct=hubDocumentCode(value);if(!ct?.includes('-CT-'))continue;
  const m=/(\d{2})(\d{2})-CT-/.exec(ct),month=m&&Number(m[2])>=1&&Number(m[2])<=12?'20'+m[1]+'-'+m[2]:'';
  if(!groups.has(month))groups.set(month,new Set());groups.get(month).add(ct);
 }
 return [...groups].sort(([a],[b])=>a.localeCompare(b)).flatMap(([month,set])=>{const list=[...set],out=[];for(let i=0;i<list.length;i+=2000)out.push({month,codes:list.slice(i,i+2000)});return out;});
}
function exchange(w,message,{signal,onProgress,timeoutMs,final}){
 return new Promise((resolve,reject)=>{
  const id=randomId('amounts');let timer;
  const cleanup=()=>{clearTimeout(timer);w.removeEventListener('message',listen);signal?.removeEventListener('abort',abort);};
  const cancel=()=>w.postMessage({channel:CHANNEL,direction:'request',action:'cancel',id},w.location.origin);
  const abort=()=>{if(message.action!=='ping')cancel();cleanup();reject(fail('Đã dừng đọc Hub.','cancelled'));};
  const expire=()=>{if(message.action!=='ping')cancel();cleanup();reject(message.action==='ping'?fail('Chưa kết nối cầu nối Hub '+HUB_BRIDGE_VERSION+'. Cài hoặc bật tiện ích rồi tải lại Promotion.','bridge'):fail('Hub chưa trả danh sách CT; bấm đọc lại.','timeout'));};
  const listen=event=>{
   const m=event.data;if(event.source!==w||event.origin!==w.location.origin||m?.channel!==CHANNEL||m.direction!=='response'||m.id!==id)return;
   if(m.type==='progress'){if(typeof m.message==='string')onProgress?.(m.message);clearTimeout(timer);timer=setTimeout(expire,timeoutMs);return;}
   if(m.type==='error'){cleanup();reject(fail(typeof m.message==='string'?m.message:'Chưa đọc được danh sách CT trên Hub.',m.code||'hub_unavailable'));return;}
   if(m.type===final){cleanup();resolve(m);}
  };
  w.addEventListener('message',listen);signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted){abort();return;}
  timer=setTimeout(expire,timeoutMs);
  w.postMessage({channel:CHANNEL,direction:'request',id,...message},w.location.origin);
 });
}
export async function checkAmountsBridge({window:w=globalThis.window,signal}={}){
 const ready=await exchange(w,{action:'ping'},{signal,timeoutMs:1600,final:'ready'});
 if(!bridgeVersionAtLeast(ready.version,AMOUNTS_BRIDGE_VERSION)||!Array.isArray(ready.capabilities)||!ready.capabilities.includes('contract-amounts'))
  throw fail('Cần cập nhật cầu nối Hub '+(ready.version||'cũ')+' → '+AMOUNTS_BRIDGE_VERSION+' để đọc số tiền đã đóng.','bridge');
 return ready;
}
// {rows: Map ct → {paid,total,remaining,student,studentName,month,field}, reads: per month}
export async function readContractAmounts(codes,{window:w=globalThis.window,signal,onProgress,timeoutMs=150_000}={}){
 const groups=amountGroups(codes);if(!groups.length)throw fail('Không có mã CT hợp lệ trong danh sách đang lọc.','invalid');
 await checkAmountsBridge({window:w,signal});
 const rows=new Map(),reads=[];
 for(const [i,group] of groups.entries()){
  const step=`(${i+1}/${groups.length})`,month=group.month?group.month.split('-').reverse().join('/'):'không rõ tháng';
  onProgress?.(`Đang đọc danh sách CT tháng ${month} trên Hub ${step}…`);
  try{
   const result=await exchange(w,{action:'index',codes:group.codes,amounts:true},{signal,timeoutMs,final:'index-result',onProgress:m=>onProgress?.(m+' '+step)});
   const amounts=filterContractAmounts(result.amounts,group.codes);
   if(!amounts)throw fail('Cầu nối chưa trả số tiền của danh sách CT. Cập nhật cầu nối rồi thử lại.','bridge');
   const readable=contractAmountsReadable(amounts),field=amounts.derived?`${amounts.fields.total} − ${amounts.fields.remaining}`:amounts.fields.paid;
   if(readable)for(const r of amounts.rows)rows.set(r.ct,{...r,month:group.month,field,source:amounts.source});
   reads.push({month:group.month,requested:group.codes.length,found:readable?amounts.rows.length:0,readable,field,source:amounts.source,numericKeys:amounts.numericKeys,headers:amounts.headers,listed:amounts.count});
  }catch(e){
   if(STOP.includes(e.code))throw e;
   reads.push({month:group.month,requested:group.codes.length,found:0,readable:false,error:e.message});
  }
 }
 return {rows,reads,capturedAt:new Date().toISOString()};
}
