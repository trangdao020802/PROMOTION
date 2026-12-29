// Read-only presentation of allocation evidence. This never creates cash or
// changes the funded balances used by reconciliation.
const key=e=>JSON.stringify([e.payment,e.from,e.to]);
const order=(a,b)=>a.date-b.date||String(a.payment??a.id).localeCompare(String(b.payment??b.id));
const unique=a=>[...new Set(a)];
const same=(a,b)=>Math.abs(a-b)<=1;

export function paymentAllocations(row){
 const ct=String(row.cells?.contractTotal??'');
 const receipts=row.receipts??[],documents=new Map(receipts.map(r=>[r.id,r]));
 const cutoff=row.reconciliation?.cutoff??Infinity,moves=new Map();
 // Prefer the original positive transfer over the signed outgoing ledger view.
 for(const e of [...(row.reconciliation?.movementHistory??[]),...(row.reconciliation?.events??[])]){
  if(!e.from||!e.to||!Number.isFinite(e.amount)||e.date>=cutoff+1)continue;
  if(e.amount<0){
   if(e.from===ct){const previous=moves.get(key(e));moves.set(key(e),{...e,...previous,amount:previous?.amount??Math.abs(e.amount),debit:Math.abs(e.amount)});}
   continue;
  }
  if(!moves.has(key(e)))moves.set(key(e),{...e});
 }
 const events=[...moves.values()].sort(order),incoming=events.filter(e=>e.to===ct&&e.from!==ct);
 const confirmed=incoming.filter(e=>e.invoiceBacked===true&&e.invoiceIds?.length&&e.invoiceIds.every(id=>documents.get(id)?.verified));
 const invoiceIds=unique(incoming.flatMap(e=>e.invoiceIds??[]));
 const invoices=invoiceIds.filter(id=>documents.has(id)).map(id=>{
  const receipt=documents.get(id),adjacent=new Map();
  for(const e of events.filter(e=>e.invoiceBacked&&e.invoiceIds?.includes(id))){
   const list=adjacent.get(e.from)??[];list.push(e);adjacent.set(e.from,list);
  }
  const paths=[],warnings=new Set();let visited=0;
  const walk=(code,date,path,codes)=>{
   if(++visited>2000||path.length>=32||paths.length>=64){warnings.add('Luồng dài; chưa hiển thị hết căn cứ.');return;}
   for(const e of adjacent.get(code)??[]){
    if(Math.floor(e.date)<Math.floor(date))continue;
    if(codes.has(e.to)){warnings.add('Có luồng chuyển vòng; cần đối chiếu Transfer.');continue;}
    const next=[...path,e];
    if(e.to===ct){paths.push(next);continue;}
    walk(e.to,e.date,next,new Set([...codes,e.to]));
   }
  };
  walk(receipt.contract,receipt.date,[],new Set([receipt.contract]));
  const terminals=confirmed.filter(e=>e.invoiceIds?.includes(id));
  const reached=new Set(paths.map(p=>key(p.at(-1))));
  if(!paths.length||terminals.some(e=>!reached.has(key(e))))warnings.add('Chưa truy vết đủ đường từ hóa đơn gốc đến CT nhận tiền.');
  let amount=null;
  // A Transfer funded from this invoice may carry a different amount than the
  // invoice (reconciliation accepted it and kept both figures).
  const transferDiffers=events.some(e=>e.invoiceIds?.includes(id)&&e.amountMismatch);
  if(receipt.verified&&terminals.length&&!warnings.size&&terminals.every(e=>e.invoiceIds.length===1)){
   const total=terminals.reduce((n,e)=>n+e.amount,0);
   if(total<=receipt.amount+1||transferDiffers)amount=total;
   else warnings.add('Phân bổ liên quan vượt giá trị hóa đơn; không cộng lặp các vòng chuyển.');
  }
  return {id,receipt,amount,paths,terminalKeys:terminals.map(key),warnings:[...warnings],...(transferDiffers?{transferDiffers:true}:{})};
 }).sort((a,b)=>a.receipt.date-b.receipt.date||receipts.indexOf(a.receipt)-receipts.indexOf(b.receipt));
 // An entire invoice pool arriving at this CT proves each original amount.
 // A partial mixed pool has no FIFO/pro-rata rule: leave each share unknown.
 const seen=new Set();
 for(const first of confirmed){
  if(seen.has(key(first)))continue;
  const group=[first],ids=new Set(first.invoiceIds??[]);seen.add(key(first));
  for(let i=0;i<group.length;i++)for(const e of confirmed){
   if(seen.has(key(e))||!e.invoiceIds?.some(id=>ids.has(id)))continue;
   seen.add(key(e));group.push(e);for(const id of e.invoiceIds)ids.add(id);
  }
  const roots=[...ids].map(id=>invoices.find(r=>r.id===id));
  if(roots.length&&roots.every(r=>r?.receipt.verified&&r.receipt.amount>0&&!r.warnings.length)&&
    same(group.reduce((n,e)=>n+e.amount,0),roots.reduce((n,r)=>n+r.receipt.amount,0))){
   for(const root of roots)root.amount=root.receipt.amount;
  }
 }
 for(const invoice of invoices)if(invoice.amount===null&&!invoice.warnings.length)invoice.warnings.push('Nguồn tiền trộn nhiều hóa đơn; chưa đủ căn cứ tách số phân bổ của từng hóa đơn.');
 const hub=row.reconciliation?.hubSupplement??{amount:0,receipts:[]};
 const hubCovered=incoming.filter(e=>!confirmed.includes(e)&&
   (hub.receipts??[]).filter(r=>r.path?.some(step=>step.from===e.from&&step.to===e.to))
     .reduce((n,r)=>n+r.allocated,0)>=e.amount-1);
 const assigned=new Set(invoices.map(r=>r.id));
 return {ct,invoices,originals:receipts.filter(r=>!assigned.has(r.id)),
  incoming,total:confirmed.reduce((n,e)=>n+e.amount,0)+(hub.ledger?0:hub.amount??0),hubReceipts:hub.ledger?[]:hub.receipts??[],hubCovered,
  dates:unique(incoming.filter(e=>e.dateBasis!=='period-end').map(e=>Math.floor(e.date))).sort((a,b)=>a-b),periodAllocated:incoming.some(e=>e.dateBasis==='period-end'),
  pending:incoming.filter(e=>!confirmed.includes(e)&&!hubCovered.includes(e)),
  outgoing:events.filter(e=>e.from===ct&&e.to!==ct),
  movements:events.filter(e=>e.from!==ct),
  warnings:unique(invoices.flatMap(r=>r.warnings))};
}

// Hub-style payment ledger (the learner Payments tab): one row per paid
// document or internal move, grouped by Contract/Deposit, newest first. It is
// presentation only. The total is the same invoice-backed funding as before:
// paid receipts of this CT plus the confirmed allocation in. Internal moves are
// listed for tracing and never added again. A move between two different
// learners (Transfer report From/To Student ID) is labelled as such.
const isoSerial=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v??''))?(Date.parse(v+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000:null;
const filled=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
const amountOf=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
const id=v=>filled(v)?String(v).trim():null;
export function paymentLedger(row,data=paymentAllocations(row)){
 const ct=data.ct,invoices=new Map(data.invoices.map(i=>[i.id,i])),pending=new Set(data.pending.map(key)),rows=[];
 const owner=id(row.cells?.F),names=new Map();
 const learn=(student,name)=>{if(id(student)&&id(name)&&!names.has(id(student)))names.set(id(student),id(name));};
 learn(owner,row.cells?.G);
 for(const r of row.receipts??[])learn(r.student,r.studentName);
 for(const e of data.movements??[]){learn(e.fromStudent,e.fromStudentName);learn(e.toStudent,e.toStudentName);}
 const person=student=>id(student)?{student:id(student),name:names.get(id(student))??null}:null;
 for(const r of row.receipts??[]){
  const direct=r.contract===ct,invoice=invoices.get(r.id);
  rows.push({key:'receipt:'+r.id,kind:'receipt',receipt:r,contract:r.contract,payment:r.payment,related:null,date:r.date,
   type:filled(r.paymentType)?String(r.paymentType):/-DEP-/i.test(r.contract)?'Deposit':'Payment',
   amount:amountOf(r.amount),status:filled(r.status)?String(r.status):r.verified?'Paid':null,verified:!!r.verified,refs:r.refs??[],student:id(r.student),
   allocation:direct?(r.verified?{state:'counted',amount:amountOf(r.amount)}:{state:'unverified'}):invoice?{state:'counted',amount:invoice.amount}:{state:'none'}});
 }
 for(const h of data.hubReceipts??[])rows.push({key:'hub:'+h.origin+'|'+h.paymentCode,kind:'hub',receipt:h,contract:h.origin,payment:h.paymentCode,related:null,date:isoSerial(h.completeDate),
  type:'Payment',amount:amountOf(h.allocated),status:'Paid',verified:true,refs:[],student:null,allocation:{state:'counted',amount:amountOf(h.allocated)}});
 // Why Promotion could not use the origin's invoice yet: what Hub said about
 // the origin's payments, or that the origin has not been read from Hub.
 const hubPending=row.reconciliation?.hubSupplement?.pending??row.account?.hubSupplement?.pending??[];
 const originReasons=ct=>[...new Set(hubPending.filter(p=>p.origin===ct||p.from===ct).map(p=>String(p.reason)))].slice(0,6);
 for(const e of data.movements??[]){
  const from=id(e.fromStudent),to=id(e.toStudent)??(e.to===ct?owner:null),waiting=e.to===ct&&pending.has(key(e));
  const other=!!(from&&to&&from!==to);
  rows.push({key:'move:'+key(e),kind:'move',move:e,contract:e.to,payment:(e.transferPayments??[]).join(', ')||null,related:e.from,date:e.date,periodEnd:e.dateBasis==='period-end',
   type:e.kind||'Transfer',amount:amountOf(e.amount),status:e.invoiceBacked?'Paid':null,verified:!!e.invoiceBacked,refs:e.refs??[],student:to,
   ...(other?{from:person(from),to:person(to)}:{}),...(e.amountMismatch?{amountMismatch:e.amountMismatch}:{}),
   ...(waiting&&e.from?{origin:{ct:e.from,reasons:originReasons(e.from)}}:{}),
   allocation:other?{state:'other-person',pending:waiting,from:person(from)}:{state:waiting?'pending':'internal'}});
 }
 const groups=new Map();
 for(const r of rows){const g=groups.get(r.contract)??{contract:r.contract,rows:[]};g.rows.push(r);groups.set(r.contract,g);}
 const latest=g=>Math.max(...g.rows.map(r=>r.date??-Infinity));
 const list=[...groups.values()].map(g=>{
  g.rows.sort((a,b)=>(b.date??-Infinity)-(a.date??-Infinity)||String(a.payment??'').localeCompare(String(b.payment??'')));
  const master=g.contract===ct,student=master?owner:g.rows.map(r=>r.student).find(Boolean)??null;
  return {...g,master,owner:person(student),otherPerson:!!(student&&owner&&student!==owner)};
 }).sort((a,b)=>Number(b.master)-Number(a.master)||latest(b)-latest(a)||String(a.contract).localeCompare(String(b.contract)));
 const direct=(row.reconciliation?.events??[]).filter(e=>e.invoiceBacked&&!e.from).reduce((n,e)=>n+e.amount,0);
 return {ct,owner:person(owner),groups:list,count:rows.length,total:direct+data.total,direct,allocated:data.total,
  complete:!data.pending.length&&data.invoices.every(i=>i.amount!==null)&&!rows.some(r=>r.allocation.state==='unverified')};
}

// Rows to light up while one ledger row is hovered, as on Hub: only the
// related contract lights up. A row that names a related Contract/Deposit
// lights that contract's rows; a paid document lights the rows that moved its
// contract onward. The hovered row and the Contract tổng are never lit.
export function ledgerHighlight(ledger,rowKey){
 const rows=ledger.groups.flatMap(g=>g.rows),row=rows.find(r=>r.key===rowKey),hot=new Set();
 if(!row)return hot;
 const master=new Set(ledger.groups.filter(g=>g.master).flatMap(g=>g.rows.map(r=>r.key)));
 for(const r of rows)if(r!==row&&!master.has(r.key)&&(row.related?r.contract===row.related:r.related===row.contract))hot.add(r.key);
 return hot;
}
