// Detail links of contracts and deposits on a saved Hub page. An ID is only
// ever taken from the page, next to its code; it is never worked out.
import {hubDocumentId} from './hub-document.mjs';

const HUB='https://hub24.apollo.vn:7777';
const CODES=/\b[A-Z0-9]+-(?:CT|DEP)-\d{4,20}\b/g;
// The link may sit in href or in onclick, with or without the address of Hub.
const DETAIL=/["'(=;](?:https?:\/\/hub24\.apollo\.vn(?::7777)?)?\/(contract\/detail|deposit\/detail|deposit\/view)(\/|\?(?:id|depositId)=)(\d{1,15})(?!\d)/gi;
const kindOf=code=>code.includes('-DEP-')?'deposit':'contract';

const codesIn=text=>[...new Set(String(text??'').toUpperCase().match(CODES)??[])];
function linksIn(html){
 const found={contract:new Map(),deposit:new Map()};
 for(const [,path,mark,id] of String(html??'').matchAll(DETAIL)){
  const kind=path.toLowerCase().startsWith('deposit')?'deposit':'contract';
  if(!found[kind].has(id))found[kind].set(id,HUB+'/'+path+mark+id);
 }
 return found;
}

/**
 * rows: [{text,html,cells:[{text,html}]}]. A code and a link belong together
 * when they are alone in the same cell. On a contract or deposit list
 * (wholeRow) the link may also be elsewhere in the row, such as on a button.
 * A code with two IDs, or an ID with two codes, is left out as a conflict.
 */
export function detailLinks(rows,{wholeRow=false}={}){
 const ids=new Map(),owners=new Map(),urls=new Map();
 const pair=(text,html,skip)=>{
  const codes=codesIn(text);if(!codes.length)return;
  const links=linksIn(html);
  for(const kind of ['contract','deposit']){
   const own=codes.filter(c=>kindOf(c)===kind);
   if(own.length!==1||links[kind].size!==1||skip.has(own[0]))continue;
   const [[id,url]]=links[kind],ct=own[0];if(hubDocumentId(url,ct)!==id)continue;
   if(!ids.has(ct))ids.set(ct,new Set());ids.get(ct).add(id);
   if(!owners.has(kind+id))owners.set(kind+id,new Set());owners.get(kind+id).add(ct);
   if(!urls.has(ct))urls.set(ct,url);skip.add(ct);
  }
 };
 const codes=new Set();
 for(const row of rows??[]){
  const paired=new Set();
  for(const cell of row.cells??[])pair(cell.text,cell.html,paired);
  if(wholeRow)pair(row.text,row.html,paired);
  for(const ct of codesIn(row.text))codes.add(ct);
 }
 const links=[],conflicts=[];
 for(const [ct,own] of ids){
  const [id]=own;
  if(own.size>1||owners.get(kindOf(ct)+id).size>1)conflicts.push(ct);else links.push({ct,url:urls.get(ct)});
 }
 return {links,conflicts,codes:[...codes]};
}
