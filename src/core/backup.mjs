import {zipWriter,unzip} from './zip.mjs';

// One ZIP holds everything a browser keeps for Promotion: a manifest, the
// records of each store as JSON, and every original file unchanged. Saved
// calculations (recordSnapshots) are left out: the page rebuilds them.
export const BACKUP_VERSION=1;
export const BACKUP_STORES=['datasets','files','edits','vouchers','links','evidence','settings','courseSources'];
const APP='promotion-studio',HUB='https://hub24.apollo.vn:7777',BLOB_FOLDERS={files:'source-files',evidence:'evidence'};
// A source bundle can be tens of MB of JSON, so each one gets its own part.
const PART_SIZE={datasets:1},DEFAULT_PART_SIZE=1000;
const BROWSER_KEY=/^promotion-hub-paid:v1:/;
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const number=(n,size=4)=>String(n).padStart(size,'0');
const safeName=value=>String(value||'file').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').slice(-120);
const isRecord=value=>!!value&&typeof value==='object'&&!Array.isArray(value);

export async function createBackup(stores,{createdAt,browser={}}){
 const zip=zipWriter(),counts={},parts={},unreadable=[];
 for(const store of BACKUP_STORES){
  const list=[];
  for(const [index,record]of (stores[store]??[]).entries()){
   if(!(store in BLOB_FOLDERS)){list.push(record);continue;}
   const {blob,...rest}=record,name=rest.name||rest.fileName||rest.id;let bytes=null;
   if(blob)try{bytes=new Uint8Array(await blob.arrayBuffer());}catch{}
   if(!bytes){unreadable.push(name);list.push(rest);continue;}
   const entry=BLOB_FOLDERS[store]+'/'+number(index+1)+'-'+safeName(name);
   await zip.add(entry,bytes);list.push({...rest,blob:{entry,type:blob.type}});
  }
  counts[store]=list.length;parts[store]=[];
  const size=PART_SIZE[store]??DEFAULT_PART_SIZE;
  for(let from=0;from<list.length;from+=size){
   const entry='data/'+store+'-'+number(parts[store].length+1)+'.json';
   await zip.add(entry,encoder.encode(JSON.stringify(list.slice(from,from+size))));parts[store].push(entry);
  }
 }
 const manifest={app:APP,kind:'backup',version:BACKUP_VERSION,createdAt,counts,parts,unreadable,browser:Object.fromEntries(Object.entries(browser).filter(([key])=>BROWSER_KEY.test(key)))};
 await zip.add('manifest.json',encoder.encode(JSON.stringify(manifest,null,1)));
 return {blob:zip.finish('application/zip'),createdAt,counts,unreadable};
}

const NOT_BACKUP='File này không phải bản sao lưu của Promotion, hoặc file chưa tải xong.';
async function read(entries,name){
 const entry=entries.get(name);if(!entry)throw Error('Bản sao lưu bị thiếu một phần dữ liệu. Hãy dùng bản khác.');
 try{return await entry.bytes();}catch{throw Error('Bản sao lưu bị hỏng, không đọc được đầy đủ. Hãy dùng bản khác.');}
}
function problem(store,record){
 if(!isRecord(record)||typeof record.id!=='string'||!record.id)return true;
 if(store==='datasets')return !isRecord(record.bundle)||!Array.isArray(record.bundle.records)||typeof record.createdAt!=='string';
 // The page opens these addresses, so nothing outside Hub may come in.
 if(store==='links')try{return new URL(record.url).origin!==HUB;}catch{return true;}
 return false;
}
// Reads and checks the whole file before anything in the browser changes.
export async function readBackup(blob){
 let entries,manifest;
 try{entries=await unzip(blob);}catch{throw Error(NOT_BACKUP);}
 if(!entries.has('manifest.json'))throw Error(NOT_BACKUP);
 try{manifest=JSON.parse(decoder.decode(await read(entries,'manifest.json')));}catch{throw Error(NOT_BACKUP);}
 if(manifest?.app!==APP||manifest.kind!=='backup'||!Number.isSafeInteger(manifest.version))throw Error(NOT_BACKUP);
 if(manifest.version>BACKUP_VERSION)throw Error('Bản sao lưu được tạo từ phiên bản mới hơn của trang. Hãy tải lại trang rồi thử lại.');
 const invalid=()=>Error('Bản sao lưu có dữ liệu không hợp lệ. Hãy dùng bản khác.');
 if(!isRecord(manifest.counts)||!isRecord(manifest.parts)||!Number.isFinite(Date.parse(manifest.createdAt)))throw invalid();
 const stores={},counts={};
 for(const store of BACKUP_STORES){
  const list=[],ids=new Set(),names=manifest.parts[store];if(!Array.isArray(names))throw invalid();
  for(const name of names){
   const bytes=await read(entries,name);let part;try{part=JSON.parse(decoder.decode(bytes));}catch{throw invalid();}
   if(!Array.isArray(part))throw invalid();
   for(const record of part){
    if(problem(store,record)||ids.has(record.id))throw invalid();ids.add(record.id);
    if(store in BLOB_FOLDERS&&record.blob){const type=String(record.blob.type??'');record.blob=new Blob([await read(entries,record.blob.entry)],{type});}
    list.push(record);
   }
  }
  if(list.length!==manifest.counts[store])throw invalid();
  stores[store]=list;counts[store]=list.length;
 }
 const browser=Object.fromEntries(Object.entries(manifest.browser??{}).filter(([key,value])=>BROWSER_KEY.test(key)&&typeof value==='string'));
 return {createdAt:manifest.createdAt,counts,stores,browser,unreadable:Array.isArray(manifest.unreadable)?manifest.unreadable.map(String):[]};
}
