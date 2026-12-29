import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModel} from '../src/local/model.mjs';
import {AuditEngine} from '../src/local/calculation.mjs';
import {policyData} from '../scripts/policy-data.mjs';
import {parseDate} from '../src/core/source-parser.mjs';
import {attachHubFunding} from '../src/core/hub-proven-funding.mjs';
import {projectHubContract} from '../src/core/hub-contract.mjs';
import {childFactKey} from '../src/core/child-hub-evidence.mjs';
import {paymentAllocations,paymentLedger} from '../src/core/payment-allocations.mjs';
import {internalHubPayment} from '../src/core/hub-payment-kind.mjs';
import {invoiceFunding} from '../src/core/reconcile.mjs';
import {originPaymentSummary} from '../src/core/hub-upstream.mjs';

// Hub contract/detail/742165: LTT2603-CT-0012689 of another learner moves
// 36.346.667 to LTT2612-CT-0058012 (Transfer fee), which moves it on to the
// CT tổng LTT2612-CT-0057438 (Other); the CT tổng also takes 38.989.332 by
// invoice 0000745. Hub's total for the CT tổng is 75.336.000.
const master='LTT2612-CT-0057438',mid='LTT2612-CT-0058012',root='LTT2603-CT-0012689',student='HN-RECEIVER',giver='HN-GIVER',datasetId='qa-transfer';
const moved=36346667,direct=38989332;
function fixture(){
 const c={B:'Lê Trọng Tấn',C:'LTT',D:'LTT2612-PAY-0176244',E:master,R:student,S:'HỒ SƠ GIẢ',O:parseDate('2026-12-28'),P:'0000745',I:'Paid',F:'Payment',G:'Renew',X:'ATLS',Z:'ATLS - New Price 2026 - Layer 1',AA:'3 hrs/week',AB:'3 months',AO:'0',AQ:'0',AH:'Online Payments',AC:75336000,AD:0,AE:0,AF:direct,AG:38},r={sourceKey:'p',sourceRow:2,cells:c};
 const transfers=[
  {sourceKey:'t',sourceRow:2,type:'Transfer',date:parseDate('2026-12-26'),from:root,to:mid,fromStudent:giver,toStudent:student,out:moved,amount:moved},
  {sourceKey:'t',sourceRow:3,type:'Transfer',date:parseDate('2026-12-28'),from:mid,to:master,fromStudent:student,toStudent:student,out:moved,amount:moved}];
 const bundle={kind:'source-bundle-v1',scope:{from:'2026-12-01',to:'2026-12-31',center:''},cutoff:parseDate('2026-12-31'),records:[r],cash:[r],transfers,exports:[{sourceKey:'e',sourceRow:2,ct:master,student,target:75336000,paid:75336000,courseFee:c.Z,hoursPerWeek:c.AA,package:c.AB,totalHours:38,contractType:'Renew',center:'LTT'}],sources:['payment','export','transfer'].map((role,i)=>({key:['p','e','t'][i],role,fileIndex:i,fileName:role+'.csv',sheetName:'CSV',headerRow:1,rowCount:1}))};
 const model=buildModel(bundle,policyData());model.dataset={id:datasetId};return model;
}
function giverFact({paid,invoiceAmount=null,method='Bank transfer'}){
 const url='https://hub24.apollo.vn:7777/contract/detail/12689';
 const raw={ContractId:12689,ContractNo:root,StudentCode:giver,ListCourseInfo:[],ListMovingOut:[{FromContractNo:root,ToContractNo:mid,Amount:moved,TransferDate:'2026-12-26'}]};
 const invoice=invoiceAmount==null?{}:{invoice:{number:'0000123',date:'2026-03-10',amount:invoiceAmount,source:'e-invoice-pdf',conflicts:Math.abs(invoiceAmount-paid)>1?['amount']:[]}};
 const hubContract=projectHubContract(raw,{payments:[{id:'5001',code:'LTT2603-PAY-0050001',amount:paid,totalAmount:paid,remaining:0,typeId:null,type:'Payment',method,scheduledDate:null,completeDate:'2026-03-10',complete:true,invoiceRef:'0000123',...invoice}],paymentState:'read'});
 return {id:childFactKey({datasetId,masterCt:master,ct:root,student}),datasetId,masterCt:master,ct:root,student,url,hubContract};
}
const run=opts=>{const model=fixture(),f=giverFact(opts);attachHubFunding(model,{datasetId,facts:[f],links:[{ct:root,url:f.url}]});const row=new AuditEngine(model).calculate({id:'CT::'+master});return {row,allocations:paymentAllocations(row)};};

test('a learner who paid by Bank transfer keeps the original invoice; only internal moves are internal',()=>{
 for(const method of ['Bank transfer','Bank Transfer','Chuyển khoản','Online Payments'])assert.equal(internalHubPayment({type:'Payment',method}),false,method);
 for(const p of [{type:'Transfer fee',method:'Online Payments'},{type:'Other'},{type:'Payment',method:'Transfer'},{type:'Payment',method:'Moving in'},{type:'Payment',method:'Deposit to contract'},{type:'Moving out'}])assert.equal(internalHubPayment(p),true,JSON.stringify(p));
 const {row,allocations}=run({paid:moved});
 assert.equal(row.cells.W,direct+moved);assert.equal(allocations.total,moved);assert.equal(allocations.pending.length,0);
});
test('a transfer from another learner counts although the original invoice shows a different amount',()=>{
 for(const opts of [{paid:moved,invoiceAmount:40000000},{paid:50000000},{paid:50000000,invoiceAmount:52000000}]){
  const {row,allocations}=run(opts);
  assert.equal(row.cells.W,direct+moved,JSON.stringify(opts));assert.equal(allocations.total,moved);assert.equal(allocations.pending.length,0);
  const ledger=paymentLedger(row,allocations);assert.equal(ledger.total,direct+moved);assert.equal(ledger.complete,true);
  assert.ok(ledger.groups.find(g=>g.contract===mid).rows.some(r=>r.allocation.state==='other-person'&&!r.allocation.pending));
 }
 const flagged=run({paid:moved,invoiceAmount:40000000}).row;
 assert.ok(flagged.reconciliation.hubSupplement.notes.some(n=>n.origin===root&&/ghi 40\.000\.000 đ/.test(n.reason)&&/nguồn của Transfer/.test(n.reason)));
 const summary=originPaymentSummary([giverFact({paid:moved,invoiceAmount:40000000})]);assert.equal(summary.originalCount,1);
});
test('a transfer larger than the original invoice counts at the transferred amount and keeps both figures',()=>{
 const {row,allocations}=run({paid:30000000});
 assert.equal(row.cells.W,direct+moved);assert.equal(allocations.total,moved);
 const invoice=allocations.invoices.find(i=>i.receipt.contract===root);
 assert.equal(invoice.amount,moved);assert.equal(invoice.transferDiffers,true);assert.deepEqual(invoice.warnings,[]);
 const move=paymentLedger(row,allocations).groups.find(g=>g.contract===mid).rows.find(r=>r.kind==='move');
 assert.deepEqual(move.amountMismatch,{invoice:30000000,transfer:moved});
});
test('the difference is accepted only from an original invoice, and one invoice never funds two transfers',()=>{
 const day=parseDate('2026-12-26'),r=(payment,contract,amount,vat='0000001',paid=true)=>({id:payment+'|'+vat,payment,contract,vat,amount,paid,cancelled:false,date:day-10,warnings:[]});
 const t=(id,from,to,amount,date=day)=>({id,from,to,out:amount,amount,date});
 // Own invoice, nothing moved in: the larger transfer is carried once.
 let funded=invoiceFunding([r('P1','QA-CT-1',30000000)],[t('a','QA-CT-1','QA-CT-9',36000000),t('b','QA-CT-1','QA-CT-8',5000000,day+3)]);
 assert.equal(funded.has('a'),true);assert.deepEqual(funded.amountMismatch.get('a'),{invoice:30000000,transfer:36000000});assert.equal(funded.has('b'),false);
 // An un-invoiced or unpaid receipt beside the invoice blocks the difference.
 funded=invoiceFunding([r('P1','QA-DEP-1',1000000),r('P2','QA-DEP-1',4000000,'')],[t('a','QA-DEP-1','QA-CT-9',5000000)]);assert.equal(funded.has('a'),false);
 // An intermediate CT passes on only what it received.
 funded=invoiceFunding([r('P1','QA-CT-1',4725000)],[t('a','QA-CT-1','QA-CT-2',4725000,day-1),t('b','QA-CT-2','QA-CT-9',9450000)]);
 assert.equal(funded.has('a'),true);assert.equal(funded.has('b'),false);
 // A transfer within the invoice amount is funded exactly as before.
 funded=invoiceFunding([r('P1','QA-CT-1',50000000)],[t('a','QA-CT-1','QA-CT-9',36346667)]);assert.equal(funded.has('a'),true);assert.equal(funded.amountMismatch.has('a'),false);
});
