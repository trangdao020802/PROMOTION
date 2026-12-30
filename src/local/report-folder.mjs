// A folder on the user's computer where Hub reports are saved as .html. The
// user picks it once; Promotion only reads it, and only while a page is open.
export const RECENT_MS=2*3600_000;

/**
 * The next file to read. A file is read once per saved version, and only when
 * two scans in a row see the same size and time (it is no longer being written).
 * files: [{name,size,lastModified}]; seen: Map kept between scans; since: files
 * saved before this time are left alone.
 */
export function nextFolderFile(files,seen,since){
 const ready=[];
 for(const file of files){
  if(!/^[^.~].*\.html?$/i.test(file.name)||!file.size||file.lastModified<since)continue;
  const version=file.size+':'+file.lastModified,known=seen.get(file.name);
  if(known?.version!==version)seen.set(file.name,{version,read:false});
  else if(!known.read)ready.push(file);
 }
 return ready.sort((a,b)=>a.lastModified-b.lastModified)[0]??null;
}
export const markFolderFile=(seen,file)=>{seen.set(file.name,{version:file.size+':'+file.lastModified,read:true});};

export async function folderFiles(folder){
 const files=[];
 for await(const entry of folder.values())if(entry.kind==='file'&&/\.html?$/i.test(entry.name)){
  // A file replaced between listing and opening is picked up by the next scan.
  try{files.push(await entry.getFile());}catch(e){if(e?.name!=='NotFoundError')throw e;}
 }
 return files;
}

const store=(mode,run)=>new Promise((resolve,reject)=>{
 const open=indexedDB.open('promotion-report-folder',1);
 open.onupgradeneeded=()=>open.result.createObjectStore('folder');
 open.onerror=()=>reject(open.error);
 open.onsuccess=()=>{const db=open.result,request=run(db.transaction('folder',mode).objectStore('folder'));request.onsuccess=()=>{resolve(request.result);db.close();};request.onerror=()=>{reject(request.error);db.close();};};
});
export const rememberFolder=folder=>store('readwrite',s=>s.put(folder,'reports')).catch(()=>{});
export const rememberedFolder=()=>store('readonly',s=>s.get('reports')).catch(()=>null);
