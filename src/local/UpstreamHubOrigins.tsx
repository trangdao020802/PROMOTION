import React,{useEffect,useState} from 'react';
import {localFetch} from './api.mjs';
import {ctCode,upstreamCandidates,originPaymentSummary,isOriginalPaymentSource} from '../core/hub-upstream.mjs';
import {compareChildFacts} from '../core/child-hub-evidence.mjs';
import {hubDocumentId} from '../core/hub-document.mjs';
import {paymentAllocations} from '../core/payment-allocations.mjs';
import InvoiceEvidence from './InvoiceEvidence.tsx';
import {upgradeEdges} from '../core/hub-upgrade.mjs';

const read=async(path:string,options:any={})=>{
 const response=await localFetch(path,options),json=await response.json();
 if(!response.ok)throw Error(json.error||'Không lưu hoặc đọc được chứng từ Hub.');
 return json;
};
const V=(value:any)=>typeof value==='number'&&Number.isFinite(value)?value.toLocaleString('vi-VN')+' đ':'—';
const day=(value:string|number)=>typeof value==='number'?
 new Date(Date.UTC(1899,11,30)+Math.floor(value)*86400000).toISOString().slice(0,10):value;
const VDay=(value:string)=>value.split('-').reverse().join('/');
function OriginNode({row,ct,parentCt,datasetId,hubLinks,onHubSaved,onFactsSaved,depth,path,disabled}:any){
 const masterCt=row.ct||row.cells?.contractTotal,student=String(row.cells.F),link=hubLinks?.[ct];
 const [url,setUrl]=useState(link?.url||''),[fact,setFact]=useState<any>(null),[busy,setBusy]=useState(false),
 [error,setError]=useState(''),[status,setStatus]=useState('');
 useEffect(()=>{
  const controller=new AbortController();
  setFact(null);setUrl(link?.url||'');setError('');setStatus('');
  if(link?.url)void (async()=>{
   try{
    const {fact}=await read('/api/hub-child-facts?'+new URLSearchParams({datasetId,masterCt,student,ct,parentCt}),{signal:controller.signal});
    if(controller.signal.aborted)return;
    setFact(fact);if(!fact)setStatus('Chưa có chứng từ đã lưu của CT này. Nếu thiếu hóa đơn gốc, thêm PaymentList của tháng có hóa đơn vào bộ nguồn.');
   }catch(e:any){if(!controller.signal.aborted)setError(e.message);}
  })();
  return()=>controller.abort();
 },[ct,link?.url,datasetId,parentCt,student]);
 const attach=async()=>{
  if(busy||disabled)return;
  setBusy(true);setError('');
  try{
   const next=url.trim();
   if(!hubDocumentId(next,ct))throw Error('Dán đúng link chi tiết CT / DEP tương ứng trên Hub.');
   const resp=await read('/api/hub-links',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({ct,url:next,datasetId,version:link?.version??0})});
   onHubSaved(resp.link);setStatus('Đã gắn link '+ct+'.');
  }catch(e:any){setError(e.message);}
  finally{setBusy(false);}
 };
 const audit=fact?compareChildFacts(fact,row):null;
 const summary=audit?originPaymentSummary([{ct,hubContract:{payments:{rows:audit.payments.map((p:any)=>p.proof)}}}]):null;
 const allocations=audit?paymentAllocations(row).invoices.filter((r:any)=>r.receipt.contract===ct&&r.receipt.verified&&r.paths.length):[];
 const allocation=(p:any)=>p.original?allocations.find((r:any)=>r.receipt.payment.toUpperCase()===p.paymentCode.toUpperCase()&&
  Math.abs(r.receipt.amount-p.amount)<=1&&day(r.receipt.date)===p.proof.completeDate):null;
 const pending=(row?.reconciliation?.hubSupplement?.pending??[]).filter((p:any)=>p.origin===ct||p.from===ct&&p.to===parentCt);
 const notes=(row?.reconciliation?.hubSupplement?.notes??[]).filter((p:any)=>p.from===ct&&p.to===parentCt||p.origin===ct);
 const related=fact?.hubContract?.movements?.rows?.some((m:any)=>m.from===ct&&m.to===parentCt);
 const upgraded=upgradeEdges([fact?.hubContract,row.hubContract,...(row.hubContract?.relatedFinance??[])]).some((e:any)=>e.from===ct&&e.to===parentCt);
 const transfers=(row.reconciliation?.movementHistory??[]).filter((m:any)=>m.from===ct&&m.to===parentCt&&m.amount>0);
 const matchesOutgoing=(p:any)=>[...transfers,...(fact?.hubContract?.movements?.rows??[])].some((m:any)=>
  m.from===ct&&m.to===parentCt&&Math.abs(m.amount-p.amount)<=1&&day(m.date)===p.date);
 const documentType=ct.includes('-DEP-')?'Deposit':'Contract';
 return <div className="hub-origin-node">
  <div className="hub-origin-head"><strong>{ct}</strong><small>CT nguồn chuyển tới {parentCt}</small></div>
  <div className="hub-origin-link">
   <input aria-label={'Link Hub của '+ct} value={url} disabled={busy||disabled} onChange={e=>setUrl(e.target.value)} placeholder="https://hub24.apollo.vn:7777/contract/detail/..." />
   <button type="button" disabled={busy||disabled||!url.trim()||url.trim()===link?.url} onClick={()=>void attach()}>Lưu link CT gốc</button>
  </div>
  {status&&<p role="status">{status}</p>}{error&&<p role="alert" className="child-hub-warning">{error}</p>}
  {fact&&<button type="button" className="secondary-button" disabled={busy||disabled} onClick={()=>void onFactsSaved?.().catch((e:any)=>setError(e.message))}>Tính lại chứng từ đã lưu</button>}
  {fact&&<>
   <p><strong>Chứng từ tại {documentType} gốc:</strong> {summary&&fact.hubContract.payments.state==='read'?
    summary.originalCount+' hóa đơn Paid gốc · '+V(summary.invoicePaid):'Chưa đọc đủ chứng từ gốc'}.</p>
   {summary?.payments.map((p:any,i:number)=>{
    const funded=allocation(p),matched=audit?.payments[i]?.status;
    return <p key={p.paymentCode||i}>
     <strong>{p.proof.type||'Payment'} · {p.paymentCode}</strong> · {V(p.amount)} · {p.complete?'Paid':'Chưa xác minh Paid'}
     {p.internal?<small>Chuyển nội bộ · tra hóa đơn ở CT / DEP phát sinh khoản thu.</small>:<>
      <InvoiceEvidence payment={p.proof}/>
      <small>{funded?.amount>0?'Đã phân bổ '+V(funded.amount)+' vào tổng thu CT tổng':funded?'Đã truy vết tiền về CT tổng · cần tách số phân bổ':matched==='matched'?'Có hóa đơn trong bộ nguồn · cần xác nhận phân bổ':'CHECK · cần đối chiếu hóa đơn gốc và phân bổ'}</small>
     </>}
    </p>;
   })}
   {audit?.outgoingPayments.map((p:any,i:number)=><p key={p.code+i}>
    <strong>Moving-out · {p.code}</strong> · {V(p.amount)} · {VDay(p.date)} · {matchesOutgoing(p)?'Chuyển nội bộ tới '+parentCt:'Đã ghi nhận chuyển nội bộ · cần xác nhận CT nhận'}.
   </p>)}
   <p><strong>Chặng {ct} → {parentCt}:</strong> {upgraded?'Có liên kết Upgrade trên Hub':related?'Có Moving-out trên Hub':transfers.length?'Có chặng chuyển trong sổ đối chiếu':'CHECK · chưa xác nhận chặng Transfer / Upgrade'}.</p>
   {pending.length>0&&<ul className="evidence-warnings">{[...new Set<string>(pending.map((p:any)=>p.reason))].map(reason=><li key={reason}>{reason}</li>)}</ul>}
   {notes.map((note:any)=><p className="source-note" key={note.reason}>{note.reason}</p>)}
   {!upgraded&&!related&&!transfers.length&&!audit?.outgoingPayments.length&&fact.hubContract.movements?.state!=='read'&&<p className="child-hub-warning">Chưa có chặng Moving từ CT / DEP gốc; đối chiếu trên Hub.</p>}
   {depth<12&&<UpstreamHubOrigins row={row} parentCt={ct} parentFact={fact} datasetId={datasetId} hubLinks={hubLinks} onHubSaved={onHubSaved} onFactsSaved={onFactsSaved} disabled={disabled} depth={depth+1} path={[...path,ct]} />}
  </>}
 </div>;
}
export default function UpstreamHubOrigins({row,parentCt,parentFact,datasetId,hubLinks,onHubSaved,onFactsSaved,disabled,depth=0,path=[]}:any){
 const masterCt=row.ct||row.cells?.contractTotal,student=String(row.cells.F);
 const [manual,setManual]=useState<string[]>([]),[input,setInput]=useState(''),[version,setVersion]=useState(0),[error,setError]=useState('');
 const params=new URLSearchParams({datasetId,masterCt,student,parentCt});
 useEffect(()=>{let live=true;setManual([]);setVersion(0);void read('/api/hub-upstreams?'+params).then(x=>{if(live){setManual(x.codes);setVersion(x.version);}}).catch(e=>{if(live)setError(e.message);});return()=>{live=false;};},[datasetId,masterCt,student,parentCt]);
 const discovered=upstreamCandidates(row,parentCt,parentFact,manual).filter(ct=>!path.includes(ct));
 const add=async()=>{
  const code=ctCode(input);if(!code||code===masterCt||code===parentCt||path.includes(code)){setError('Mã CT nguồn không hợp lệ hoặc tạo vòng chuyển tiền.');return;}
  try{const result=await read('/api/hub-upstreams',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({datasetId,masterCt,student,parentCt,upstreamCt:code,version})});
   setManual(result.codes);setVersion(result.version);setInput('');setError('');
  }catch(e:any){setError(e.message);}
 };
 if(depth>12)return <p className="child-hub-warning">Chuỗi Transfer vượt 12 tầng. Cần đối chiếu thủ công.</p>;
 if(isOriginalPaymentSource(row,parentCt,parentFact,manual))return null;
 return <section className="hub-upstream-section"><h4>Truy ngược CT phát sinh hóa đơn · từ {parentCt}</h4>
  <p>CT nguồn lấy từ Moving-in, Transfer hoặc Upgrade from contract. Upgrade là chặng chuyển đã xác nhận; phân bổ số dư có hóa đơn Paid gốc về CT tổng. Thiếu ngày thì ghi nhận theo kỳ, giữ ngày cụ thể chưa biết.</p>
  {discovered.map(ct=><OriginNode key={ct} row={row} ct={ct} parentCt={parentCt} datasetId={datasetId} hubLinks={hubLinks} onHubSaved={onHubSaved} onFactsSaved={onFactsSaved} disabled={disabled} depth={depth} path={path} />)}
  {!discovered.length&&<p className="child-hub-warning">Chưa biết CT nguồn. Kiểm tra Moving-in, lịch sử Transfer hoặc Upgrade from contract để tìm CT phát sinh tiền.</p>}
  <div className="hub-origin-link"><input aria-label={'Mã CT chuyển vào '+parentCt} value={input} disabled={disabled} onChange={e=>setInput(e.target.value)} placeholder="Nhập mã CT hoặc DEP nguồn" />
   <button type="button" disabled={disabled||!input.trim()} onClick={()=>void add()}>Thêm CT nguồn cần gắn link</button></div>
  {error&&<p role="alert" className="child-hub-warning">{error}</p>}
 </section>;
}
