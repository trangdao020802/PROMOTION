// A record is identified by CT/student. Its outcome is bound to every relevant
// saved input, policy, source ledger, voucher and condition/dependency patch.
import {voucherForStudent} from './vouchers.mjs';
import {rowIndex,groupsById,groupsByContract} from './row-index.mjs';
export const CALCULATION_REVISION=typeof __CALC_REVISION__==='string'?__CALC_REVISION__:'contract-memory-v1';
export const sourceKey=(ct,student)=>String(ct)+'|'+String(student);
export const snapshotKey=(datasetId,row)=>'record:'+String(datasetId||'policy-2026')+':'+sourceKey(row.ct||row.cells?.contractTotal||row.paymentCode,row.cells?.F);
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().filter(k=>value[k]!==undefined).map(k=>[k,canonical(value[k])])):value;
const policyFingerprints=new WeakMap();
async function digest(value){const text=JSON.stringify(canonical(value));if(!globalThis.crypto?.subtle)return text;const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');}
function policyFingerprint(policy){if(!policy||typeof policy!=='object')return digest(policy);let saved=policyFingerprints.get(policy);if(!saved||saved.revision!==policy.policyRevision){saved={revision:policy.policyRevision,pending:digest(policy)};policyFingerprints.set(policy,saved);}return saved.pending;}
export function sourceMemory(sources){
 const map=new Map();for(const source of sources??[]){const key=sourceKey(source.ct,source.student),prior=map.get(key);if(!prior||source.id===key&&prior.id!==key||source.id===prior.id&&String(source.updatedAt??'')>String(prior.updatedAt??''))map.set(key,source);}return [...map.values()];
}
const partnerOf=patch=>String(patch?.verification?.partnerContract??'').toUpperCase();
/** Which edits name a partner CT. Build it once for all rows that are saved or checked together. */
export const editsByPartner=patches=>rowIndex(Object.keys(patches??{}),id=>partnerOf(patches[id]));
function relevantEdits(data,row,group,patches,partners){
 const named=Object.values(patches[row.id]?.verification??{}),ids=new Set([row.id,...partners.get(group.ct??undefined)]);
 if(named.includes(undefined))for(const id of Object.keys(patches))if(groupsById(data.contractGroups).get(id)[0]?.ct===undefined)ids.add(id);
 for(const ct of named)for(const g of groupsByContract(data.contractGroups).get(ct))ids.add(g.id);
 return [...ids].filter(id=>Object.hasOwn(patches,id)).map(id=>[id,patches[id]]).sort(([a],[b])=>a.localeCompare(b));
}
export async function calculationSignature(data,row,patches={},partners=editsByPartner(patches)){
 const group=groupsById(data.contractGroups).get(row.id)[0];if(!group)return '';
 const dependencies=relevantEdits(data,row,group,patches,partners);
 const partner=patches[row.id]?.verification?.partnerContract,related=(partner?groupsByContract(data.contractGroups).get(partner):[]).map(g=>({ct:g.ct,cells:g.cells,raw:g.raw,account:g.account,hubPolicy:g.hubPolicy}));
 const code=String(patches[row.id]?.K??group.cells.K??'').trim().toUpperCase(),vouchers=voucherForStudent(data.extensions?.customVouchers,code,group.cells.F,group.cells.G);
 // Published/imported policy packs are immutable. Share their digest across all
 // rows; hashing the full price catalogue for every CT made refresh quadratic.
 return digest({revision:CALCULATION_REVISION,dataset:data.dataset?.id??data.hash??'policy-2026',cutoff:data.cutoff,policy:await policyFingerprint(data.policy),ct:group.ct,student:String(group.cells.F),name:group.cells.G,cells:group.cells,raw:group.raw,account:group.account,courseInfo:group.courseInfo,hubPolicy:group.hubPolicy,hubContract:group.hubContract,hubReadMissing:group.hubReadMissing,patches:dependencies,related,vouchers});
}
export async function validSnapshot(snapshot,data,row,patches,partners){return !!snapshot&&snapshot.schema==='contract-snapshot/v1'&&snapshot.id===snapshotKey(data.dataset?.id??data.hash,row)&&snapshot.ct===String(row.ct||row.cells?.contractTotal||row.paymentCode)&&snapshot.student===String(row.cells?.F)&&snapshot.row?.id===row.id&&String(snapshot.row.cells?.F)===String(row.cells?.F)&&snapshot.signature===await calculationSignature(data,row,patches,partners);}
export async function makeSnapshot(data,row,patches,partners){return {id:snapshotKey(data.dataset?.id??data.hash,row),schema:'contract-snapshot/v1',ct:String(row.ct||row.cells?.contractTotal||row.paymentCode),student:String(row.cells?.F),studentName:String(row.cells?.G??''),center:String(row.cells?.B??''),signature:await calculationSignature(data,row,patches,partners),row,updatedAt:new Date().toISOString()};}
export function progressNote(value,run){
 if(!value||!['running','paused','complete','error'].includes(value.state)||typeof value.message!=='string'||value.message.length>1200||value.ct&&(!run.targets.some(t=>t.ct===value.ct&&t.student===value.student)))return null;
 return {state:value.state,message:value.message,ct:value.ct??null,student:value.student??null,studentName:String(value.studentName??'').slice(0,200),index:Number.isSafeInteger(value.index)?value.index:null,total:run.targets.length,updatedAt:new Date().toISOString()};
}
export const progressStorageKey=dataset=>'promotion-input-progress:'+String(dataset);
export function rememberProgress(dataset,note){try{globalThis.localStorage?.setItem(progressStorageKey(dataset),JSON.stringify(note));}catch{}}
export function recalledProgress(dataset){try{return JSON.parse(globalThis.localStorage?.getItem(progressStorageKey(dataset))||'null');}catch{return null;}}
