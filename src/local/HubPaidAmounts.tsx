import React,{useEffect,useMemo,useRef,useState} from 'react';
import {hubDocumentCode} from '../core/hub-document.mjs';
import {amountsFromTable,filterContractAmounts,contractAmountsReadable} from '../core/hub-contract-amounts.mjs';
import {flattenHeaders} from '../core/hub-report-rules.mjs';
import {hubListFile,hubListMonths,LIST_LIMIT,listProgramLink} from '../core/hub-program.mjs';
import {readHubPage,useHubFolder} from './hub-folder.ts';
import {HubFolderLine,HubProgramButton} from './HubProgram.tsx';

// Paid amounts of the filtered students, read from Hub's Contract list and
// compared with the collected/allocated total Promotion computes per CT.
const storageKey=(datasetId:string)=>'promotion-hub-paid:v1:'+(datasetId||'default');
const money=(v:any)=>typeof v==='number'&&Number.isFinite(v)?Math.round(v).toLocaleString('vi-VN'):'—';
const text=(v:any)=>String(v??'').trim();
const day=(iso:string)=>{try{return new Date(iso).toLocaleString('vi-VN');}catch{return iso;}};
const monthLabel=(m:string)=>m?m.split('-').reverse().join('/'):'không rõ tháng';
function load(datasetId:string){
 try{const v=JSON.parse(globalThis.localStorage?.getItem(storageKey(datasetId))??'null');if(!v||!Array.isArray(v.rows))return null;return {rows:new Map(v.rows),reads:Array.isArray(v.reads)?v.reads:[],capturedAt:text(v.capturedAt)};}catch{return null;}
}
function store(datasetId:string,value:any){
 try{globalThis.localStorage?.setItem(storageKey(datasetId),JSON.stringify({rows:[...value.rows],reads:value.reads,capturedAt:value.capturedAt}));}catch{}
}
// Amounts on a saved Contract list page: the table that names most contracts.
export function savedListAmounts(tables:any[]){
 let best:any=null;
 for(const rows of tables??[]){
  const at=rows.findIndex((r:any)=>r.section==='head'),head=at>=0?rows.filter((r:any)=>r.section==='head').slice(0,8):rows.slice(0,1),body=rows.filter((r:any)=>r.section==='body'&&!head.includes(r));
  let headers;try{headers=flattenHeaders(head.map((r:any)=>r.cells));}catch{continue;}
  const found=filterContractAmounts(amountsFromTable({headers,rows:body.map((r:any)=>r.cells.map((c:any)=>c.text))}));
  if(found&&found.rows.length>(best?.rows.length??0))best=found;
 }
 return best;
}
// One line per CT of the filtered list: Promotion's student and collected total.
export function paidRecords(rows:any[]){
 const seen=new Map();
 for(const r of rows??[]){
  const ct=hubDocumentCode(r?.ct||r?.cells?.contractTotal);if(!ct)continue;
  const student=text(r.cells?.F),key=ct+'|'+student;if(seen.has(key))continue;
  seen.set(key,{ct,student,name:text(r.cells?.G),collected:typeof r.cells?.W==='number'&&Number.isFinite(r.cells.W)?r.cells.W:null,contract:ct.includes('-CT-')});
 }
 return [...seen.values()];
}
// Totals per student. A CT not found on the Hub list is counted separately.
export function paidSummary(records:any[],hub:Map<string,any>){
 const students=new Map();
 for(const r of records){
  const h=hub.get(r.ct),key=r.student||'CT:'+r.ct;
  if(!students.has(key))students.set(key,{student:r.student,name:r.name||h?.studentName||'',cts:[],paid:0,collected:0,collectedKnown:0,missing:[],notContract:[]});
  const s=students.get(key);s.cts.push(r.ct);
  if(!r.contract)s.notContract.push(r.ct);else if(h&&typeof h.paid==='number')s.paid+=h.paid;else s.missing.push(r.ct);
  if(r.collected!==null){s.collected+=r.collected;s.collectedKnown++;}
 }
 const list=[...students.values()].sort((a,b)=>a.student.localeCompare(b.student)||a.cts[0].localeCompare(b.cts[0]));
 const total={students:list.length,cts:records.length,paid:list.reduce((n,s)=>n+s.paid,0),collected:list.reduce((n,s)=>n+s.collected,0),missing:list.reduce((n,s)=>n+s.missing.length,0),notContract:list.reduce((n,s)=>n+s.notContract.length,0)};
 return {list,total};
}
const csvCell=(v:any)=>{const s=String(v??'');return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;};
export function paidCSV(records:any[],hub:Map<string,any>){
 const head=['Student ID','Học viên','Contract tổng (CT)','Đã đóng (Hub)','Giá trị CT (Hub)','Còn lại (Hub)','Tổng thu / phân bổ CT (Promotion)','Chênh lệch (Hub − Promotion)','Cột Hub','Tháng danh sách'];
 const lines=records.map(r=>{const h=hub.get(r.ct),paid=typeof h?.paid==='number'?h.paid:null;
  return [r.student,r.name||h?.studentName||'',r.ct,paid??(r.contract?'Chưa thấy trên Hub':'Không thuộc danh sách CT'),h?.total??'',h?.remaining??'',r.collected??'',paid!==null&&r.collected!==null?paid-r.collected:'',h?.field??'',h?.month?monthLabel(h.month):''];});
 return '﻿'+[head,...lines].map(l=>l.map(csvCell).join(',')).join('\r\n');
}
export default function HubPaidAmounts({rows=[],datasetId='',disabled=false}:any){
 const [hub,setHub]=useState<any>(()=>load(datasetId)),[message,setMessage]=useState(''),[error,setError]=useState(''),[received,setReceived]=useState<Set<string>>(()=>new Set());
 // Two lists may arrive before the page draws again.
 const latest=useRef(hub);latest.current=hub;
 useEffect(()=>{setHub(load(datasetId));setMessage('');setError('');setReceived(new Set());},[datasetId]);
 const records=useMemo(()=>paidRecords(rows),[rows]);
 const hubRows:Map<string,any>=hub?.rows??new Map();
 const summary=useMemo(()=>paidSummary(records,hubRows),[records,hubRows]);
 const codes=records.filter(r=>r.contract).map(r=>r.ct),{lists}=useMemo(()=>hubListMonths(codes,received),[codes.join('|'),received]),next=lists.slice(0,LIST_LIMIT);
 const take=async(file:File)=>{
  const list=hubListFile(file.name)!;
  try{
   const amounts=savedListAmounts((await readHubPage(file)).tables),readable=contractAmountsReadable(amounts),wanted=new Set(codes),found=readable?amounts.rows.filter((r:any)=>wanted.has(r.ct)):[];
   const field=!readable?'':amounts.derived?amounts.fields.total+' − '+amounts.fields.remaining:amounts.fields.paid;
   const merged={
    rows:new Map([...(latest.current?.rows??new Map()),...found.map((r:any)=>[r.ct,{...r,month:list.month,field,source:'table'}] as const)]),
    reads:[...(latest.current?.reads??[]).filter((r:any)=>r.month!==list.month),{month:list.month,requested:lists.find(l=>l.key===list.key)?.codes.length??0,found:found.length,readable,field,source:'table',headers:amounts?.headers??[],numericKeys:[],listed:amounts?.count??0}],
    capturedAt:new Date(file.lastModified).toISOString()};
   latest.current=merged;setHub(merged);store(datasetId,merged);setReceived(old=>new Set(old).add(list.key));setError('');
   setMessage('Đã nhận danh sách Contract '+monthLabel(list.month)+': '+found.length+' CT đang lọc có số đã đóng.');return true;
  }catch(e:any){setError(e.message||'Chưa đọc được danh sách CT trên Hub.');return false;}
 };
 const folder=useHubFolder({locked:disabled||!datasetId,wants:name=>hubListFile(name)?.kind==='contract',take});
 const download=()=>{
  const blob=new Blob([paidCSV(records,hubRows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='da-dong-theo-hub.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const unreadable=(hub?.reads??[]).filter((r:any)=>!r.readable);
 const fields=[...new Set((hub?.reads??[]).filter((r:any)=>r.readable).map((r:any)=>r.field))];
 const {list,total}=summary,difference=total.paid-total.collected;
 return <section className="hub-input-panel hub-paid-panel" aria-label="Số tiền đã đóng theo Hub">
  <div className="hub-input-heading"><div><h3>Đã đóng theo Hub · Contract list</h3><p>So số tiền đã đóng của từng CT tổng đang lọc với danh sách Contract trên Hub, theo tháng của mã CT. Chỉ đọc, không sửa dữ liệu Hub.</p></div></div>
  <HubProgramButton link={listProgramLink(next)} disabled={disabled}>{next.length?(hub?'Lấy lại ':'Lấy ')+'số đã đóng · '+next.length+(lists.length>next.length?'/'+lists.length:'')+' danh sách':'Không có CT trong danh sách đang lọc'}</HubProgramButton>
  <HubFolderLine folder={folder}/>
  {message&&<p className="hub-input-message" role="status">{message}</p>}
  {error&&<div className="verification-error" role="alert"><p>{error}</p></div>}
  {unreadable.map((r:any)=><p key={r.month+'|'+r.requested} className="hub-paid-warning">{r.error?`Tháng ${monthLabel(r.month)}: ${r.error}`:`Tháng ${monthLabel(r.month)}: Hub trả ${r.listed} dòng nhưng chưa nhận ra cột đã đóng.${r.headers?.length?' Cột bảng: '+r.headers.join(', ')+'.':''} Gửi dòng này để chỉnh đúng cột.`}</p>)}
  {hub&&records.length>0&&<>
   <div className="hub-paid-summary">
    <div><span>Học viên · CT</span><strong>{total.students} · {total.cts}</strong></div>
    <div><span>Đã đóng theo Hub</span><strong>{money(total.paid)} ₫</strong></div>
    <div><span>Tổng thu / phân bổ CT (Promotion)</span><strong>{money(total.collected)} ₫</strong></div>
    <div><span>Chênh lệch Hub − Promotion</span><strong className={Math.abs(difference)>=1?'diff-value':''}>{money(difference)} ₫</strong></div>
   </div>
   {(total.missing>0||total.notContract>0)&&<p className="hub-paid-warning">{total.missing>0?`${total.missing} CT chưa thấy trên danh sách Hub đã đọc nên chưa cộng vào tổng Hub. `:''}{total.notContract>0?`${total.notContract} hồ sơ DEP không thuộc danh sách CT.`:''}</p>}
   <p className="source-note">Nguồn: {fields.length?'cột '+fields.join(', ')+' của danh sách CT trên Hub':'danh sách CT trên Hub'}{hub.capturedAt?' · đọc lúc '+day(hub.capturedAt):''}. Tổng chỉ gồm các hồ sơ đang lọc.</p>
   <details className="hub-paid-details" open={list.length<=30}><summary>Theo học viên ({list.length})</summary>
    <div className="ledger-scroll"><table className="payment-table"><thead><tr><th>Student ID</th><th>Học viên</th><th>CT</th><th>Đã đóng (Hub)</th><th>Tổng thu / phân bổ CT</th><th>Chênh lệch</th></tr></thead>
     <tbody>{list.map((s:any)=><tr key={(s.student||'')+'|'+s.cts[0]}>
      <td>{s.student||'—'}</td><td>{s.name||'—'}</td><td>{s.cts.join(', ')}</td>
      <td className="numeric">{s.missing.length===s.cts.length?<span className="muted">Chưa thấy trên Hub</span>:<>{money(s.paid)}{s.missing.length>0&&<small> · thiếu {s.missing.join(', ')}</small>}</>}</td>
      <td className="numeric">{s.collectedKnown?money(s.collected):'—'}</td>
      <td className="numeric">{s.missing.length||!s.collectedKnown?'—':money(s.paid-s.collected)}</td>
     </tr>)}</tbody>
     <tfoot><tr><td colSpan={3}><strong>TOTAL · {total.students} học viên</strong></td><td className="numeric"><strong>{money(total.paid)}</strong></td><td className="numeric"><strong>{money(total.collected)}</strong></td><td className="numeric"><strong>{money(difference)}</strong></td></tr></tfoot>
    </table></div>
   </details>
   <button type="button" className="secondary-button" onClick={download}>Tải CSV theo CT</button>
  </>}
 </section>;
}
