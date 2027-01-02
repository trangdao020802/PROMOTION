import React,{useEffect,useState} from 'react';
import {localFetch} from './api.mjs';
import {compareChildFacts} from '../core/child-hub-evidence.mjs';
import {hubDocumentCode} from '../core/hub-document.mjs';
import UpstreamHubOrigins from './UpstreamHubOrigins.tsx';
import InvoiceEvidence from './InvoiceEvidence.tsx';

const money=(n:any)=>typeof n==='number'&&Number.isFinite(n)?n.toLocaleString('vi-VN')+' đ':'—';
const date=(d:any)=>typeof d==='number'?new Date(Date.UTC(1899,11,30)+d*86400000).toLocaleDateString('vi-VN',{timeZone:'UTC'}):d?String(d).split('-').reverse().join('/'):'—';
const request=async(path:string,init:any={})=>{
 const res=await localFetch(path,init),body=await res.json();
 if(!res.ok)throw Error(body.error||'Chưa đọc hoặc lưu được chứng từ Hub.');
 return body;
};
export default function ChildHubEvidence({row,ct,datasetId,link,hubLinks,onHubSaved,onFactsSaved,disabled}:any){
 const student=String(row?.cells?.F??''),masterCt=String(row?.ct||row?.cells?.contractTotal||'');
 const child=!!hubDocumentCode(ct)&&ct!==masterCt;
 const url=link?.url||'',[fact,setFact]=useState<any>(null),[message,setMessage]=useState(''),[problem,setProblem]=useState('');
 useEffect(()=>{
  const controller=new AbortController();setFact(null);setProblem('');setMessage('');
  if(child&&url&&datasetId)void (async()=>{
   try{
    const {fact}=await request('/api/hub-child-facts?'+new URLSearchParams({datasetId,masterCt,ct,student}),{signal:controller.signal});
    if(controller.signal.aborted)return;
    setFact(fact);setMessage(fact?'Chứng từ đã lưu từ trước của CT này.':'Chưa có chứng từ đã lưu của CT này. Nếu thiếu hóa đơn gốc, thêm PaymentList của tháng có hóa đơn vào bộ nguồn.');
   }catch(e:any){if(!controller.signal.aborted)setProblem(e.message);}
  })();
  return()=>controller.abort();
 },[ct,url,datasetId,masterCt,student,child]);
 if(!child)return ct===masterCt?<section className="child-hub-facts" aria-label="Chứng từ bổ sung"><h4>Chứng từ bổ sung · Truy ngược nguồn tiền</h4><UpstreamHubOrigins row={row} parentCt={masterCt} parentFact={{hubContract:row.hubContract}} datasetId={datasetId} hubLinks={hubLinks} onHubSaved={onHubSaved} onFactsSaved={onFactsSaved} disabled={disabled}/></section>:null;
 const comparisons=fact?compareChildFacts(fact,row):null;
 return <section className="child-hub-facts" aria-label={'Chứng từ bổ sung của '+ct}>
  <h4>Chứng từ bổ sung · {ct}</h4>
  <p>Hóa đơn Paid gốc có đường chuyển tiền được bổ sung vào sổ đối chiếu; chuyển nội bộ không tạo thêm tiền thu.</p>
  {!url?<p role="status">CT này chưa có link chi tiết trên Hub. Hãy gắn link và lưu phía trên.</p>:
   message&&<p role="status">{message}</p>}
  {problem&&<p role="alert" className="child-hub-warning">{problem}</p>}
  {comparisons&&<div className="child-hub-results">
   <p><strong>Payment Info tại Hub:</strong> {comparisons.paymentState==='read'?comparisons.payments.length+' khoản':'Chưa đọc đủ'} · <strong>Transfer trong nguồn:</strong> {comparisons.transfers.length} bước.</p>
   {comparisons.paymentState!=='read'&&<p className="child-hub-warning">Hub chưa trả về danh sách thanh toán đầy đủ. Không coi ô trống là 0.</p>}
   {comparisons.payments.length>0&&<div className="child-hub-scroller"><table><thead><tr><th>Mã Payment Hub</th><th>Tiền Hub</th><th>Ngày hoàn tất</th><th>Số hóa đơn / E-Invoice</th><th>Đối chiếu</th></tr></thead>
    <tbody>{comparisons.payments.map((p:any,i:number)=><tr key={p.code||i}><td>{p.code||'Chưa có mã'}<small>{p.method}</small></td><td>{money(p.amount)}</td><td>{date(p.completeDate)}</td><td>{p.internal?'Chuyển nội bộ':<InvoiceEvidence payment={p.proof}/>}<small>{p.sourceAmount!==null?money(p.sourceAmount):''}</small></td><td>{p.status==='internal'?'Chặng chuyển':p.status==='matched'?'Khớp chứng từ':p.status==='conflict'?'CHECK · khác chứng từ':'CHECK · thiếu nguồn'}</td></tr>)}</tbody></table></div>}
   {comparisons.outgoingPayments.length>0&&<details open><summary>Moving-out tại CT / DEP gốc</summary>
    {comparisons.outgoingPayments.map((p:any,i:number)=><p key={p.code+i}>{p.code} · {money(p.amount)} · {date(p.date)} · Chuyển nội bộ</p>)}</details>}
   <p><strong>Moving trên Hub:</strong> {comparisons.movementState==='read'?comparisons.hubMoves.length+' bước':'Chưa có danh sách được xác minh từ Hub'}.</p>
   {comparisons.hubMoves.length>0&&<details open><summary>Moving-in / Moving-out đọc từ Hub ({comparisons.hubMoves.length})</summary>
    {comparisons.hubMoves.map((m:any,i:number)=><p key={i}>{m.from} → {m.to} · {money(m.amount)} · {date(m.date)} · {m.sourceMatched?(m.invoiceBacked?'Khớp Transfer có hóa đơn gốc':'CHECK · Transfer chưa chứng minh hóa đơn'):'CHECK · chưa có trong Transfer nguồn'}</p>)}</details>}
   {comparisons.transfers.length>0&&<details><summary>Transfer từ file nguồn của CT này ({comparisons.transfers.length})</summary>
    {comparisons.transfers.map((t:any,i:number)=><p key={i}>{t.from} → {t.to} · {money(t.amount)} · {date(t.date)} · {t.backed?'Có đối chiếu hóa đơn gốc':'CHECK · chưa đủ chứng từ gốc'}</p>)}</details>}
   {!comparisons.transfers.length&&<p className="child-hub-warning">Chưa thấy Transfer tương ứng trong bộ nguồn đang mở; không suy từ số tiền Hub.</p>}
   <small className="child-hub-source">Cập nhật Hub: {new Date(fact.capturedAt).toLocaleString('vi-VN')}. Chỉ hóa đơn Paid gốc có căn cứ và đường Moving / Transfer mới bổ sung được lịch sử thu còn thiếu.</small>
  </div>}
  {url&&<UpstreamHubOrigins row={row} parentCt={ct} parentFact={fact} datasetId={datasetId} hubLinks={hubLinks} onHubSaved={onHubSaved} onFactsSaved={onFactsSaved} disabled={disabled} path={[ct]} />}
 </section>;
}
