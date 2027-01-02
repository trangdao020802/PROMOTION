const NAME='promotion-installment-local-v2';
const STORES=['datasets','files','edits','vouchers','links','evidence','settings','courseSources','recordSnapshots'];
let pending;
export function database(){
 if(!pending)pending=new Promise((resolve,reject)=>{
  const r=indexedDB.open(NAME,2);
  r.onupgradeneeded=()=>{for(const s of STORES)if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s,{keyPath:'id'})};
  r.onerror=()=>{pending=null;reject(r.error)};
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};
 });
 return pending;
}
export async function get(store,id){const d=await database();return new Promise((resolve,reject)=>{const r=d.transaction(store,'readonly').objectStore(store).get(id);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function all(store){const d=await database();return new Promise((resolve,reject)=>{const r=d.transaction(store,'readonly').objectStore(store).getAll();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
export async function put(store,value){const d=await database();return new Promise((resolve,reject)=>{const tx=d.transaction(store,'readwrite');tx.objectStore(store).put(value);tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Chưa lưu được dữ liệu.'))})}
export async function putAll(store,values){const d=await database();return new Promise((resolve,reject)=>{const tx=d.transaction(store,'readwrite'),s=tx.objectStore(store);for(const value of values)s.put(value);tx.oncomplete=()=>resolve(values);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Chưa lưu được dữ liệu.'))})}
export async function versioned(store,id,version,create){
 const d=await database();return new Promise((resolve,reject)=>{
  const tx=d.transaction(store,'readwrite'),s=tx.objectStore(store);let result,error;
  const r=s.get(id);r.onsuccess=()=>{try{const old=r.result;if((old?.version||0)!==version){error=Object.assign(Error('Dữ liệu đã được thay đổi ở tab khác. Tải lại để tránh ghi đè.'),{conflict:true});tx.abort();return}result={...create(old),id,version:version+1,updatedAt:new Date().toISOString()};s.put(result)}catch(e){error=e;tx.abort()}};
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(error||tx.error);tx.onabort=()=>reject(error||tx.error||Error('Chưa lưu được dữ liệu.'));
 });
}
// One transaction for many records: create(id,old) gives the new content, or
// null to leave the record as it is. Returns the records written.
export async function fillEach(store,ids,create){
 const d=await database();return new Promise((resolve,reject)=>{
  const tx=d.transaction(store,'readwrite'),s=tx.objectStore(store),written=[],now=new Date().toISOString();let error;
  tx.oncomplete=()=>resolve(written);tx.onerror=()=>reject(error||tx.error);tx.onabort=()=>reject(error||tx.error||Error('Chưa lưu được dữ liệu.'));
  for(const id of ids){const r=s.get(id);r.onsuccess=()=>{try{const value=create(id,r.result);if(!value)return;const record={...value,id,version:(r.result?.version||0)+1,updatedAt:now};s.put(record);written.push(record);}catch(e){error=e;tx.abort();}};}
 });
}
// Backup reads every store in one transaction, so no record changes halfway.
async function readEach(stores,method){
 const d=await database();return new Promise((resolve,reject)=>{
  const tx=d.transaction(stores,'readonly'),result={};
  for(const s of stores){const r=tx.objectStore(s)[method]();r.onsuccess=()=>{result[s]=r.result;};}
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Chưa đọc được dữ liệu.'));
 });
}
export const readAll=stores=>readEach(stores,'getAll');
export const countAll=stores=>readEach(stores,'count');
// Replaces the content of every store in one transaction: either all of the new
// data is saved, or the old data stays exactly as it was.
export async function replaceAll(values){
 const d=await database();return new Promise((resolve,reject)=>{
  const tx=d.transaction(STORES,'readwrite');let error;
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(error||tx.error);tx.onabort=()=>reject(error||tx.error||Error('Chưa lưu được dữ liệu.'));
  try{for(const name of STORES){const s=tx.objectStore(name);s.clear();for(const value of values[name]??[])s.put(value);}}catch(e){error=e;tx.abort();}
 });
}

// Pointer + immutable version are committed together; an interrupted save
// cannot leave a half-applied price book. The lease also covers other tabs.
export async function activatePolicy(pack,version,{restore=false}={}){
 const d=await database();return new Promise((resolve,reject)=>{
  const tx=d.transaction('settings','readwrite'),s=tx.objectStore('settings');let result,error;
  const request=s.get('policy-active');request.onsuccess=()=>{
   if((request.result?.version??0)!==version){error=Object.assign(Error('Chính sách đã đổi ở tab khác. Xem trước lại để tránh ghi đè.'),{conflict:true});tx.abort();return;}
   if(!restore)s.put(pack);
   result={id:'policy-active',packId:pack?.id??null,version:version+1,updatedAt:new Date().toISOString()};s.put(result);
  };
  tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(error||tx.error);tx.onabort=()=>reject(error||tx.error||Error('Chưa áp dụng được chính sách.'));
 });
}
