import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {RECENT_MS,folderFiles,markFolderFile,nextFolderFile,rememberFolder,rememberedFolder} from './report-folder.mjs';

// One folder for the whole app: choosing it in any panel serves all of them.
type Shared={folder:any,known:any,chosen:boolean,stamp:number,error:string};
let shared:Shared={folder:null,known:null,chosen:false,stamp:0,error:''};
const listeners=new Set<()=>void>();
const share=(next:Partial<Shared>)=>{shared={...shared,...next};listeners.forEach(f=>f());};
const subscribe=(f:()=>void)=>{listeners.add(f);return ()=>{listeners.delete(f);};};

export const canPickFolder=()=>typeof (globalThis as any).showDirectoryPicker==='function';
const open=(folder:any,chosen:boolean)=>share({folder,known:null,chosen,stamp:shared.stamp+1,error:''});
let remembered:Promise<void>|null=null;
// A folder of an earlier visit: the browser may ask for permission again.
const recall=()=>remembered??=(async()=>{
 const saved:any=canPickFolder()?await rememberedFolder():null;if(!saved||shared.folder)return;
 if(await saved.queryPermission?.({mode:'read'})==='granted')open(saved,false);else share({known:saved});
})();
export async function pickFolder(){
 try{const picked=await (window as any).showDirectoryPicker({id:'promotion-hub',mode:'read',startIn:'documents'});await rememberFolder(picked);open(picked,true);}
 catch(e:any){if(e?.name!=='AbortError')share({error:'Trình duyệt không cho web đọc thư mục. Vẫn nhận được báo cáo bằng cách chọn file .html hoặc sao chép bảng trong mục Tải bộ nguồn.'});}
}
export async function resumeFolder(){
 const folder=shared.known;if(!folder)return;
 if(await folder.requestPermission({mode:'read'}).catch(()=>'denied')==='granted')open(folder,true);else share({known:null});
}

// The page is an inert document: no script runs, no image or link loads.
const CONTROLS='script,style,input,select,button,form,iframe,svg';
const clean=(s:string|null|undefined)=>(s??'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
// Words of separate elements stay apart, so a code never runs into its neighbour.
function words(node:Element){
 const parts:string[]=[],walk=node.ownerDocument.createTreeWalker(node,4);
 while(walk.nextNode())parts.push(walk.currentNode.nodeValue??'');
 return clean(parts.join(' '));
}
export function htmlPage(html:string){
 const doc=new DOMParser().parseFromString(html,'text/html');
 const text=(cell:Element)=>{let node:any=cell;if(cell.querySelector(CONTROLS)){node=cell.cloneNode(true);for(const e of node.querySelectorAll(CONTROLS))e.remove();}return clean(node.textContent);};
 const rows=/\b(?:contract|deposit)\/(?:detail|view)\b/i.test(html)?[...doc.querySelectorAll('tr')].filter(r=>!r.querySelector('tr')).map(r=>{
  const cells=[...r.cells].map(c=>({text:words(c),html:c.outerHTML}));return {text:cells.map(c=>c.text).join(' | '),html:r.outerHTML,cells};
 }):[];
 const tables=[...doc.querySelectorAll('table')].map(table=>[...table.rows].map(row=>({section:row.parentElement?.tagName==='THEAD'?'head':row.parentElement?.tagName==='TFOOT'?'foot':'body',cells:[...row.cells].map(c=>({text:text(c),colSpan:c.colSpan,rowSpan:c.rowSpan}))})));
 for(const e of doc.querySelectorAll('table,script,style'))e.remove();
 return {tables,outside:doc.body?.textContent??'',rows};
}
// Several panels read the same file: it is parsed once, then let go.
let last:{key:string,page:Promise<any>}|null=null;
export function readHubPage(file:File){
 const key=[file.name,file.size,file.lastModified].join('|');
 if(last?.key!==key){
  const entry={key,page:(async()=>{
   if(file.size>104857600)throw Error(file.name+': vượt 100 MB. Chọn khoảng ngày nhỏ hơn trên Hub.');
   const text=await file.text();if(!/<table[\s>]/i.test(text))throw Error(file.name+': không phải trang web có bảng. Nếu là file Excel, mở bằng Excel, lưu thành .xlsx rồi thả vào khung file nguồn bên dưới.');
   return htmlPage(text);
  })()};
  last=entry;const forget=()=>setTimeout(()=>{if(last===entry)last=null;},5000);entry.page.then(forget,forget);
 }
 return last!.page;
}

/**
 * Hands each new Hub file of the folder to take(file), which handles its own
 * errors and returns true when it used the file. wants(name) picks the files.
 * A folder chosen now also gives the files of the last two hours; one that was
 * already open gives only newer ones, unless recent is set.
 */
export function useHubFolder({locked=false,recent=false,wants=()=>true,take}:{locked?:boolean,recent?:boolean,wants?:(name:string)=>boolean,take:(file:File)=>Promise<boolean>}){
 const state=useSyncExternalStore(subscribe,()=>shared,()=>shared),[count,setCount]=useState(0);
 const first=useRef(state.stamp),files=useRef<any>(null),scan=useRef<()=>Promise<void>>(async()=>{});
 const restart=(since:number)=>{files.current={seen:new Map(),since,busy:false};setCount(0);};
 useEffect(()=>{void recall();},[]);
 useEffect(()=>{restart(Date.now()-(recent||state.chosen&&state.stamp!==first.current?RECENT_MS:0));},[state.stamp]);
 scan.current=async()=>{
  const folder=state.folder,mine=files.current;if(!folder||locked||!mine||mine.busy)return;mine.busy=true;
  let file:any=null;
  try{file=nextFolderFile((await folderFiles(folder)).filter(f=>wants(f.name)),mine.seen,mine.since);}
  catch{if(shared.folder===folder)share({folder:null,known:folder,error:'Không đọc được thư mục “'+folder.name+'” nữa. Bấm nút tiếp tục, hoặc chọn lại thư mục.'});}
  try{if(file&&files.current===mine){markFolderFile(mine.seen,file);if(await take(file))setCount(n=>n+1);}}
  finally{mine.busy=false;}
  // The next file waits only for the page to draw.
  if(file)setTimeout(()=>void scan.current(),50);
 };
 useEffect(()=>{
  if(!state.folder)return;const look=()=>void scan.current(),timer=setInterval(look,1500);
  window.addEventListener('focus',look);return ()=>{clearInterval(timer);window.removeEventListener('focus',look);};
 },[state.folder]);
 return {name:(state.folder??state.known)?.name??'',watching:!!state.folder,waiting:!state.folder&&!!state.known,error:state.error,count,again:(ms=RECENT_MS)=>restart(Date.now()-ms)};
}
export type HubFolder=ReturnType<typeof useHubFolder>;
