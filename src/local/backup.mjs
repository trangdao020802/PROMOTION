import {BACKUP_STORES,createBackup,readBackup} from '../core/backup.mjs';
import {readAll,countAll,replaceAll} from './db.mjs';

const PAID='promotion-hub-paid:v1:',LAST='promotion-last-backup';
// localStorage can be blocked by the browser; the backup itself does not need it.
const attempt=(action,fallback=null)=>{try{return action()??fallback;}catch{return fallback;}};
const paidKeys=()=>attempt(()=>Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(key=>key?.startsWith(PAID)),[]);
const two=n=>String(n).padStart(2,'0');
export const backupFileName=(date,{beforeRestore=false}={})=>'Promotion_'+(beforeRestore?'truoc-khoi-phuc':'sao-luu')+'_'+[date.getFullYear(),two(date.getMonth()+1),two(date.getDate())].join('-')+'_'+two(date.getHours())+'h'+two(date.getMinutes())+'.zip';
export const lastBackup=()=>attempt(()=>localStorage.getItem(LAST));
export const rememberBackup=at=>attempt(()=>localStorage.setItem(LAST,at));
export const storedCounts=()=>countAll(BACKUP_STORES);

export async function makeBackup({beforeRestore=false}={}){
 const now=new Date(),browser=Object.fromEntries(paidKeys().map(key=>[key,localStorage.getItem(key)]));
 const result=await createBackup(await readAll(BACKUP_STORES),{createdAt:now.toISOString(),browser});
 // Reads the new file back in full: a bad backup must show up now, not later.
 try{await readBackup(result.blob);}catch(e){throw Error('Bản sao lưu vừa tạo không đọc lại được nên trang chưa tải về. Hãy thử lại.',{cause:e});}
 return {...result,fileName:backupFileName(now,{beforeRestore})};
}

// Other open tabs still show the data from before the restore, so they reload.
let channel;
const restored=()=>channel??=typeof BroadcastChannel==='function'?new BroadcastChannel('promotion-restored'):null;
export function onRestoredElsewhere(callback){const c=restored();if(c)c.onmessage=callback;}

export async function restoreBackup(backup){
 try{await replaceAll(backup.stores);}
 catch(e){throw Error((e?.name==='QuotaExceededError'?'Trình duyệt không đủ chỗ trống để khôi phục.':'Chưa khôi phục được.')+' Dữ liệu cũ vẫn còn nguyên.',{cause:e});}
 for(const key of paidKeys())attempt(()=>localStorage.removeItem(key));
 let paidSaved=true;
 for(const [key,value]of Object.entries(backup.browser))try{localStorage.setItem(key,value);}catch{paidSaved=false;}
 restored()?.postMessage('restored');
 return {paidSaved};
}
