import React,{useState} from 'react';
import {paymentAllocations,paymentLedger,ledgerHighlight} from '../core/payment-allocations.mjs';
import HubContractEvidence from './HubContractEvidence';
import InvoiceEvidence from './InvoiceEvidence.tsx';
import {invoiceLabel} from '../core/hub-invoice.mjs';

function FlowIcon({kind='in'}:{kind?:string}){
 const paths:Record<string,React.ReactNode>={
  in:<><path d="M17 5 7 15M7 7v8h8"/></>,
  out:<><path d="M7 17 17 7M9 7h8v8"/></>,
  source:<><rect x="6" y="4" width="12" height="16" rx="2"/><path d="M9 8h6m-6 4h6m-6 4h3"/></>,
  done:<path d="m6 12 4 4 8-8"/>,
  swap:<><path d="M5 8h14l-4-4m4 12H5l4 4"/></>,
  chevron:<path d="m8 10 4 4 4-4"/>
 };
 return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[kind]??paths.in}</svg>;
}
function TraceEvidence({refs=[]}:{refs?:any[]}){
 if(!refs.length)return <span className="moving-no-evidence">Chưa có căn cứ</span>;
 return <details className="moving-evidence"><summary>{refs.length} căn cứ nguồn</summary>{refs.map((ref,i)=><p key={i}><strong>{ref.file}</strong><br/>{ref.sheet} · dòng {ref.rows?.join(', ')??ref.row}</p>)}</details>;
}
// Asks the drawer's "Liên kết CT / DEP trên Hub" section to open this CT/DEP,
// where its link is found and its Payment Info and invoices are read.
export const openHubDocument=(ct:string)=>window.dispatchEvent(new CustomEvent('promotion:open-hub-document',{detail:{ct}}));
const originHelp=(r:any)=>r.origin?<span className="ledger-origin">
 {r.origin.reasons.length?r.origin.reasons.map((x:string)=><small key={x}>{x}</small>):<small>Chưa có hóa đơn gốc của {r.origin.ct} trong dữ liệu: chưa đọc Payment Info của CT này trên Hub, hoặc PaymentList tháng đó chưa được nạp.</small>}
 <button type="button" className="ledger-origin-open" title={'Mở '+r.origin.ct+' trong Liên kết CT / DEP trên Hub để đọc Payment Info và hóa đơn'} onClick={e=>{e.stopPropagation();openHubDocument(r.origin.ct);}}>Đọc hóa đơn gốc</button>
</span>:null;
export default function PaymentInfo({row,doc,SourceRefs,date,money}:any){
 const data=paymentAllocations(row),ledger=paymentLedger(row,data),total=String(row.cells.contractTotal??'');
 const [hover,setHover]=useState<string|null>(null),hot=hover?ledgerHighlight(ledger,hover):new Set<string>();
 const who=(p:any)=>p?[p.student,p.name].filter(Boolean).join(' · '):'';
 const originalCells=(r:any)=><><td>{date(r.date)}</td><td><InvoiceEvidence payment={r}/></td><td><strong>{r.payment}</strong><small>{r.method??'Chưa rõ phương thức'}{r.term?` · ${r.term}`:''}</small></td><td>{doc(r.contract)}<small>{r.contract===total?'Thu trực tiếp · Contract tổng':'Hóa đơn gốc'}</small>{!r.verified&&<small className="invoice-pending">Thiếu VAT / trạng thái Paid hoặc dữ liệu mâu thuẫn · chưa gộp CT</small>}</td><td className="numeric">{r.amount==null?'Chưa tính':money(r.amount)}</td></>;
 const path=(invoice:any,steps:any[],index:number)=>{
  const nodes=[{code:invoice.receipt.contract,date:invoice.receipt.date,refs:invoice.receipt.refs,label:'Nguồn thu ban đầu',kind:'source'},...steps.map((step:any)=>({code:step.to,date:step.date,dateBasis:step.dateBasis,refs:step.refs,label:step.to===data.ct?'Vào hợp đồng nhận tiền':'Qua hợp đồng trung gian',kind:step.to===data.ct?'done':'in'}))];
  return <div className="moving-path" key={index}>
   {invoice.paths.length>1&&<p className="moving-path-label">Đường phân bổ {index+1}</p>}
   <ol className="moving-timeline">{nodes.map((node,i)=><li key={i} className={node.kind==='done'?'arrived':''}>
    <span className="moving-step-icon"><FlowIcon kind={node.kind}/></span>
    <div className="moving-step-main"><span>{node.label}</span>{doc(node.code,true)}</div>
    <div className="moving-step-meta"><time>{node.dateBasis==='period-end'?'Upgrade theo kỳ · chưa có ngày':date(node.date)}</time><TraceEvidence refs={node.refs}/></div>
   </li>)}</ol>
  </div>;
 };
 return <section className="payment-info" aria-label="Payment info"><h3>Payment info</h3>
  <HubContractEvidence facts={row.hubContract}/>
  {(data.hubReceipts?.length??0)>0&&<p className="evidence-caption hub-backed-payment">Có {data.hubReceipts.length} hóa đơn gốc truy ngược từ Hub (đã xác minh E-Invoice và từng chặng Transfer tới CT tổng), cộng bổ sung một lần: <strong>{money(row.reconciliation?.hubSupplement?.amount??0)} ₫</strong>. Không tự coi E-Invoice ID là số VAT.</p>}
  {row.kind!=='contract'&&data.originals.length>0&&<div className="payment-invoices"><h4>Hóa đơn gốc · PaymentList / Hub</h4><div className="ledger-scroll"><table className="payment-table"><thead><tr><th>Ngày thu gốc</th><th>Số hóa đơn / E-Invoice</th><th>Payment code / Thanh toán</th><th>Nguồn tiền · CT / DEP</th><th>Số tiền hóa đơn</th><th>Truy vết / căn cứ</th></tr></thead><tbody>{data.originals.map((r:any)=><tr className="payment-original" key={r.id} data-invoice={r.id}>{originalCells(r)}<td><SourceRefs refs={r.refs??[]}/></td></tr>)}</tbody></table></div></div>}
  {!row.receipts?.length&&<p className="evidence-caption">Chưa tìm thấy hóa đơn thu gốc trong bộ nguồn.</p>}
  {row.kind==='contract'?<>
   <section className="payment-ledger" aria-label="Moving-in · Phân bổ vào hợp đồng">
    <header className="payment-ledger-head"><h4>Phân bổ vào hợp đồng</h4><span>{ledger.count} dòng · CT nhận tiền {doc(data.ct,true)}</span></header>
    {ledger.count>0?<div className="payment-ledger-scroll"><table className="payment-ledger-table">
     <thead><tr><th rowSpan={2}>Contract/Deposit No</th><th colSpan={7}>Payment Details</th><th rowSpan={2}>Phân bổ vào CT</th></tr>
      <tr><th>Payment Code</th><th>Related Contract/Deposit</th><th>Payment Date</th><th>Payment Type</th><th>Invoice No</th><th>Amount</th><th>Status</th></tr></thead>
     <tbody onMouseLeave={()=>setHover(null)} onBlur={()=>setHover(null)}>{ledger.groups.flatMap((g:any,gi:number)=>g.rows.map((r:any,i:number)=>{const span=g.rows.length,allocation=(r:any)=>{const a=r.allocation;
     if(a.state==='counted')return a.amount==null?<span className="ledger-note" title="Nguồn tiền trộn nhiều hóa đơn; tổng vẫn tính theo phân bổ đã xác nhận">Chưa tách</span>:<strong>{money(a.amount)}</strong>;
     if(a.state==='unverified')return <span className="ledger-warning">Chưa xác minh</span>;
     if(a.state==='pending')return <span className="ledger-warning">Chờ hóa đơn gốc{originHelp(r)}</span>;
     const differs=r.amountMismatch&&<small className="ledger-note" title="Số Transfer khác số tiền hóa đơn gốc; với Transfer điều này được chấp nhận và cộng theo số Transfer">Khác hóa đơn gốc {money(r.amountMismatch.invoice)} · chấp nhận theo Transfer</small>;
     if(a.state==='internal')return <span className="ledger-note">Chuyển nội bộ{differs}</span>;
     if(a.state==='other-person')return <span className="ledger-other">Transfer từ người khác{a.pending?<small className="ledger-warning">Chưa cộng · chờ hóa đơn gốc{originHelp(r)}</small>:differs}</span>;
     return <span className="ledger-note" title="Không phân bổ vào CT này">—</span>;};
      return <tr key={r.key} className={[gi%2?'ledger-alt':'',g.master?'ledger-master':'',i===0?'ledger-first':'',hot.has(r.key)?'ledger-hot':'',g.otherPerson?'ledger-other-person':''].filter(Boolean).join(' ')} data-invoice={r.receipt?.id} data-contract={r.contract} onMouseEnter={()=>setHover(r.key)} onFocus={()=>setHover(r.key)}>
       {i===0&&<td rowSpan={span} className={'ledger-doc'+(g.rows.some((x:any)=>hot.has(x.key))?' ledger-hot-cell':'')}>{doc(g.contract,true)}{g.master&&<small>Contract tổng</small>}{g.otherPerson&&<small className="ledger-other">Học viên khác{g.owner?`: ${who(g.owner)}`:''}</small>}</td>}
       <td className="ledger-code"><span>{r.payment??'—'}</span>{r.kind==='move'?<TraceEvidence refs={r.refs}/>:r.refs.length?<SourceRefs refs={r.refs}/>:null}</td>
       <td className="ledger-doc">{r.related?doc(r.related,true):''}{r.from&&<small className="ledger-other">Từ {who(r.from)}</small>}</td>
       <td className="ledger-date">{r.periodEnd?'Upgrade theo kỳ · chưa có ngày':r.date==null?'—':date(r.date)}</td>
       <td>{r.type}{r.receipt?.method&&<small>{r.receipt.method}{r.receipt.term?` · ${r.receipt.term}`:''}</small>}</td>
       <td className="ledger-invoice">{r.kind==='move'?'':<InvoiceEvidence payment={r.receipt}/>}</td>
       <td className="numeric">{r.amount==null?'Chưa tính':money(r.amount)}</td>
       <td>{r.status??<span className="ledger-warning">{r.kind==='move'?'Chưa đủ hóa đơn':'Chưa xác minh'}</span>}</td>
       <td className="numeric ledger-allocation">{allocation(r)}</td>
      </tr>;}))}</tbody>
     <tfoot><tr><td colSpan={8}><span>Total · Tổng tiền Contract theo hóa đơn đã đóng: {money(ledger.total)} ₫{!ledger.complete&&<small> · chưa tính đủ, còn dòng chờ hóa đơn / chưa xác minh</small>}</span></td><td className="numeric">{money(ledger.total)}</td></tr></tfoot>
    </table></div>:<p className="payment-ledger-empty">Chưa có hóa đơn hoặc dòng chuyển vào trong nguồn đang dùng.</p>}
    <p className="evidence-caption payment-ledger-note">Thu trực tiếp {money(ledger.direct)} + phân bổ vào {money(ledger.allocated)} = <strong>{money(ledger.total)}</strong>. Mỗi hóa đơn đã đóng chỉ cộng một lần; dòng Deposit to contract / Transfer / Upgrade là chuyển nội bộ để truy vết, không cộng lại vào tổng thu. Di chuột vào một dòng để tô sáng hợp đồng liên quan.</p>
    {data.invoices.length>0&&<details className="payment-ledger-flows"><summary>Luồng phân bổ theo hóa đơn ({data.invoices.length})</summary>{data.invoices.map((invoice:any)=>{const r=invoice.receipt;
     return <div className="payment-ledger-flow" key={invoice.id} data-invoice={invoice.id}>
      <p className="moving-history-title"><strong>Hóa đơn {invoiceLabel(r)||r.payment}</strong><span> · {r.contract} · {invoice.amount==null?'Chưa tách':money(invoice.amount)+' ₫'}</span></p>
      {invoice.amount!==null&&Math.abs(invoice.amount-r.amount)>1&&<p className="moving-partial">Giá trị hóa đơn gốc: {money(r.amount)} ₫ · Phân bổ vào CT này: {money(invoice.amount)} ₫{invoice.transferDiffers&&' · Transfer khác số tiền hóa đơn, cộng theo số Transfer như Hub'}</p>}
      {invoice.paths.map((steps:any[],i:number)=>path(invoice,steps,i))}
      {invoice.warnings.map((warning:string)=><p className="moving-warning" key={warning}>{warning}</p>)}
     </div>;})}</details>}
   </section>
   <section className="moving-card moving-out" aria-label="Moving-out · Chuyển ra khỏi CT">
    <header className="moving-header"><span className="moving-header-icon"><FlowIcon kind="out"/></span><h4>Chuyển ra khỏi hợp đồng</h4><span className="moving-count">{data.outgoing.length} lần chuyển</span></header>
    {data.outgoing.length?<div className="moving-scroll"><table className="moving-table moving-out-table"><thead><tr><th>Ngày / Nguồn chuyển</th><th>Hợp đồng nhận tiền</th><th className="moving-amount">Số tiền (₫)</th><th>Truy vết / căn cứ</th></tr></thead><tbody>{data.outgoing.map((e:any)=><tr key={JSON.stringify([e.payment,e.from,e.to])}><td><time>{e.dateBasis==='period-end'?'Upgrade theo kỳ · chưa có ngày':date(e.date)}</time>{doc(e.from,true)}</td><td>{doc(e.to,true)}<small className={e.invoiceBacked?'':'moving-warning'}>{e.invoiceBacked?'Có hóa đơn đã thanh toán':'Chưa đủ hóa đơn · chưa gộp CT'}</small></td><td className="moving-amount"><strong>{money(Math.abs(e.debit??e.amount))}</strong></td><td><small>{e.kind}</small><TraceEvidence refs={e.refs}/></td></tr>)}</tbody></table></div>:<p className="moving-empty">Chưa có dòng chuyển ra trong nguồn đang dùng.</p>}
    <footer className="moving-footer"><FlowIcon kind="swap"/><span>Chuyển nội bộ · <strong>Không tạo khoản thu mới</strong></span></footer>
   </section>
   <details className="payment-trace-notes"><summary>Cách đọc thanh toán</summary><p>Mỗi hóa đơn gốc hiển thị một lần; ngày và phương thức là của PaymentList gốc. Ngày nhận và tổng phân bổ lấy từ lần vào CT đang xem. Các bước trung gian chỉ để truy vết, không tạo tiền thu mới. Chưa đủ căn cứ tách từng hóa đơn thì hiển thị Chưa tính. Chỉ hiển thị nguồn đến {date(row.reconciliation?.cutoff)}.</p></details>
  </>:<p className="evidence-caption">Chứng từ chưa có CT nhận tiền duy nhất trong nguồn; chưa gắn khóa học.</p>}
 </section>;
}
