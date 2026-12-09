import React,{useEffect,useMemo,useRef,useState} from 'react';
import {hubDocumentCode} from '../core/hub-document.mjs';
import {readContractAmounts,AMOUNTS_BRIDGE_VERSION} from './hub-contract-amounts-bridge.mjs';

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
 const [hub,setHub]=useState<any>(()=>load(datasetId)),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>{controller.current?.abort();setHub(load(datasetId));setMessage('');setError('');},[datasetId]);
 useEffect(()=>()=>controller.current?.abort(),[]);
 const records=useMemo(()=>paidRecords(rows),[rows]);
 const hubRows:Map<string,any>=hub?.rows??new Map();
 const summary=useMemo(()=>paidSummary(records,hubRows),[records,hubRows]);
 const codes=records.filter(r=>r.contract).map(r=>r.ct);
 const read=async()=>{
  if(busy||disabled||!codes.length)return;
  const task=new AbortController();controller.current=task;setBusy(true);setError('');setMessage('Đang kết nối cầu nối Hub…');
  try{
   const result=await readContractAmounts(codes,{signal:task.signal,onProgress:m=>{if(controller.current===task)setMessage(m);}});
   if(controller.current!==task)return;
   const merged={rows:new Map([...(hub?.rows??new Map()),...result.rows]),reads:result.reads,capturedAt:result.capturedAt};
   setHub(merged);store(datasetId,merged);
   const found=codes.filter(ct=>result.rows.has(ct)).length;
   setMessage(found?`Đã đọc ${found}/${codes.length} CT từ danh sách CT trên Hub.`:'Hub chưa trả số tiền đã đóng cho CT nào trong danh sách đang lọc.');
  }catch(e:any){
   if(controller.current===task){setMessage('');setError(e.code==='cancelled'?'Đã dừng đọc Hub. Số đã đọc trước đó được giữ.':e.message||'Chưa đọc được danh sách CT trên Hub.');}
  }finally{if(controller.current===task){controller.current=null;setBusy(false);}}
 };
 const download=()=>{
  const blob=new Blob([paidCSV(records,hubRows)],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='da-dong-theo-hub.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
 };
 const unreadable=(hub?.reads??[]).filter((r:any)=>!r.readable);
 const fields=[...new Set((hub?.reads??[]).filter((r:any)=>r.readable).map((r:any)=>r.field))];
 const {list,total}=summary,difference=total.paid-total.collected;
 return <section className="hub-input-panel hub-paid-panel" aria-label="Số tiền đã đóng theo Hub">
  <div className="hub-input-heading"><div><h3>Đã đóng theo Hub · Contract list</h3><p>Đọc số tiền đã đóng của từng CT tổng trên trang danh sách CT của Hub (/contract/list), theo tháng của mã CT, cho các hồ sơ đang lọc. Chỉ đọc, không sửa dữ liệu Hub. Cần cầu nối {AMOUNTS_BRIDGE_VERSION}.</p></div>
   <div className="hub-paid-actions">
    <button type="button" className="primary-button" disabled={disabled||busy||!codes.length} onClick={()=>void read()}>{busy?'Đang đọc Hub…':hub?'Đọc lại từ Hub':'Đọc số đã đóng từ Hub'}</button>
    {busy&&<button type="button" className="quiet-button" onClick={()=>controller.current?.abort()}>Dừng</button>}
   </div>
  </div>
  {message&&<p className="hub-input-message" role="status">{message}</p>}
  {error&&<div className="verification-error" role="alert"><p>{error}</p></div>}
  {unreadable.map((r:any)=><p key={r.month+'|'+r.requested} className="hub-paid-warning">{r.error?`Tháng ${monthLabel(r.month)}: ${r.error}`:`Tháng ${monthLabel(r.month)}: Hub trả ${r.listed} dòng nhưng chưa nhận ra cột đã đóng.${r.numericKeys?.length?' Trường số của Hub: '+r.numericKeys.join(', ')+'.':''}${r.headers?.length?' Cột bảng: '+r.headers.join(', ')+'.':''} Gửi dòng này để chỉnh đúng cột.`}</p>)}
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
