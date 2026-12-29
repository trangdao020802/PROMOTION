import test from 'node:test';
import assert from 'node:assert/strict';
import {buildModel} from '../src/local/model.mjs';
import {AuditEngine} from '../src/local/calculation.mjs';
import {policyData} from '../scripts/policy-data.mjs';
import {parseDate} from '../src/core/source-parser.mjs';
import {attachHubFunding} from '../src/core/hub-proven-funding.mjs';
import {projectHubContract,projectContractPayments,projectHubMovements} from '../src/core/hub-contract.mjs';
import {projectLearnerPaymentPage,mergeLearnerFinance} from '../src/core/hub-learner-payments.mjs';
import {childFactKey} from '../src/core/child-hub-evidence.mjs';
import {paymentAllocations,paymentLedger} from '../src/core/payment-allocations.mjs';
import {hubPaymentPaid} from '../src/core/hub-payment-kind.mjs';

// Hub contract/detail/742063: CT tổng AKH2612-CT-0057379 is paid 57.060.000
// by invoice 0000406 and takes 7.200.000 as "Other" from AKH2611-CT-0052239
// of the same learner, whose own invoice is in November.
const master='AKH2612-CT-0057379',origin='AKH2611-CT-0052239',student='HN-AKH-01',datasetId='qa-origin';
const direct=57060000,moved=7200000;
function model(){
 const c={B:'An Khánh',C:'AKH',D:'AKH2612-PAY-0175731',E:master,R:student,S:'HỒ SƠ GIẢ',O:parseDate('2026-12-28'),P:'0000406',I:'Paid',F:'Payment',G:'Renew',X:'ATLS',Z:'ATLS - New Price 2026 - Layer 1',AA:'3 hrs/week',AB:'9 months',AO:'0',AQ:'0',AH:'Online Installment (Credit Card)',AC:direct+moved,AD:0,AE:0,AF:direct,AG:38},r={sourceKey:'p',sourceRow:2,cells:c};
 const transfers=[{sourceKey:'t',sourceRow:2,type:'Other',date:parseDate('2026-12-22'),from:origin,to:master,fromStudent:student,toStudent:student,out:moved,amount:moved}];
 const bundle={kind:'source-bundle-v1',scope:{from:'2026-12-01',to:'2026-12-31',center:''},cutoff:parseDate('2026-12-31'),records:[r],cash:[r],transfers,exports:[{sourceKey:'e',sourceRow:2,ct:master,student,target:direct+moved,paid:direct+moved,courseFee:c.Z,hoursPerWeek:c.AA,package:c.AB,totalHours:38,contractType:'Renew',center:'AKH'}],sources:['payment','export','transfer'].map((role,i)=>({key:['p','e','t'][i],role,fileIndex:i,fileName:role+'.csv',sheetName:'CSV',headerRow:1,rowCount:1}))};
 const m=buildModel(bundle,policyData());m.dataset={id:datasetId};return m;
}
// Hub payment rows as the contract detail API returns them; `status` decides
// how the row says it is paid.
const payment=(over={})=>({PaymentId:9001,PaymentCode:'AKH2611-PAY-0160001',PaidAmount:moved,TotalAmount:moved,RemainAmount:0,PaymentTypeName:'Payment',PaymentMethodTypeName:'Online Payments',IsComplete:true,CompleteDate:'2026-11-20T10:00:00',InvoiceNo:'0000390',InvoiceDate:'2026-11-20',...over});
function originFact(paid){
 const raw={ContractId:735000,ContractNo:origin,ListCourseInfo:[],ListMovingOut:[{FromContractNo:origin,ToContractNo:master,TransferAmount:moved,TransferDate:'2026-12-22'}]};
 const rows=projectContractPayments([paid],'735000');assert.ok(rows,'payments project');
 const hubContract=projectHubContract(raw,{payments:rows,paymentState:'read'});assert.ok(hubContract);
 return {id:childFactKey({datasetId,masterCt:master,ct:origin,student}),datasetId,masterCt:master,ct:origin,student,url:'https://hub24.apollo.vn:7777/contract/detail/735000',hubContract};
}
const run=paid=>{const m=model(),f=originFact(paid);attachHubFunding(m,{datasetId,facts:[f],links:[{ct:origin,url:f.url}]});const row=new AuditEngine(m).calculate({id:'CT::'+master});return {row,allocations:paymentAllocations(row)};};

test('Hub marks a payment paid by IsComplete, 1/"true", or a Paid status text; explicit unpaid wins',()=>{
 for(const raw of [{IsComplete:true},{IsComplete:1},{IsComplete:'true'},{StatusName:'Paid'},{Status:'paid'},{PaymentStatusName:'Đã thanh toán'},{IsComplete:null,StatusName:'Completed'}])assert.equal(hubPaymentPaid(raw),true,JSON.stringify(raw));
 for(const raw of [{IsComplete:false},{IsComplete:0},{IsComplete:false,StatusName:'Paid'},{StatusName:'Unpaid'},{Status:'Pending'}])assert.equal(hubPaymentPaid(raw),false,JSON.stringify(raw));
 assert.equal(hubPaymentPaid({}),null);assert.equal(hubPaymentPaid({Status:'Đang xử lý'}),null);
});
test('the origin invoice counts whether Hub says IsComplete or only a Paid status',()=>{
 for(const status of [{IsComplete:true},{IsComplete:undefined,StatusName:'Paid'},{IsComplete:1},{Status:'Paid',IsComplete:null}]){
  const {row,allocations}=run(payment(status));
  assert.equal(row.cells.W,direct+moved,JSON.stringify(status));assert.equal(allocations.total,moved);assert.equal(allocations.pending.length,0);
  assert.equal(paymentLedger(row,allocations).complete,true);
 }
});
test('an "Other" row into the CT tổng with only a Paid status still names its origin',()=>{
 const raw={ContractId:742063,ContractNo:master,ListPayment:[
  {PaymentId:1,ContractId:742063,PaymentCode:'AKH2612-PAY-0175731',PaidAmount:direct,PaymentTypeName:'Payment',StatusName:'Paid',CompleteDate:'2026-12-28T09:00:00'},
  {PaymentId:2,ContractId:742063,PaymentCode:'AKH2612-PAY-0175200',PaidAmount:moved,PaymentTypeName:'Other',RelatedContractDepositNo:origin,StatusName:'Paid',CompleteDate:'2026-12-22T09:00:00'}]};
 const moves=projectHubMovements(raw);
 assert.deepEqual(moves.map(m=>[m.from,m.to,m.amount]),[[origin,master,moved]]);
 // Learner Payments: the same learner's November CT reported with a status text.
 const root={ContractNo:master,ContractId:742063,LeadId:51,KidId:77};
 const page=projectLearnerPaymentPage({KidId:77,ListData:[{ContractDepositNo:origin,ContractDepositId:735000,KidId:77,ListPayment:[{PaymentId:9001,PaymentCode:'AKH2611-PAY-0160001',PaidAmount:moved,Amount:moved,PaymentTypeName:'Payment',PaymentMethodTypeName:'Online Payments',StatusName:'Paid',CompleteDate:'2026-11-20',InvoiceNo:'0000390'}]}]},root);
 assert.equal(page.documents[0].payments.rows[0].complete,true);
 const facts=mergeLearnerFinance({...projectHubContract({...raw,LeadId:51,KidId:77,ListCourseInfo:[]},{payments:projectContractPayments(raw.ListPayment,'742063'),paymentState:'read'})},[page]);
 assert.deepEqual(facts.relatedFinance?.map(f=>f.ct),[origin]);
});
test('a missing origin invoice says why and offers to read it on Hub',()=>{
 const cases=[[{IsComplete:false,PaidAmount:moved},/Hub chưa ghi khoản này là Paid/],[{InvoiceNo:null},/chưa đọc được số hóa đơn/],[{CompleteDate:null,PaymentDate:null},/chưa có ngày hoàn tất/]];
 for(const [over,reason] of cases){
  const {row,allocations}=run(payment(over));
  assert.equal(row.cells.W,direct,JSON.stringify(over));
  const move=paymentLedger(row,allocations).groups.find(g=>g.contract===master).rows.find(r=>r.kind==='move');
  assert.equal(move.allocation.state,'pending');assert.equal(move.origin.ct,origin);
  assert.ok(move.origin.reasons.some(x=>reason.test(x)),JSON.stringify(move.origin.reasons));
 }
 // An unpaid 0 đ installment line is neither an invoice nor a missing one.
 const {row}=run(payment({IsComplete:false,PaidAmount:0}));
 assert.ok(!(row.reconciliation.hubSupplement?.pending??[]).some(p=>p.paymentCode==='AKH2611-PAY-0160001'));
 // Nothing read from Hub for the origin yet: the row still names the origin.
 const m=model(),plain=new AuditEngine(m).calculate({id:'CT::'+master}),ledger=paymentLedger(plain,paymentAllocations(plain));
 const move=ledger.groups.find(g=>g.contract===master).rows.find(r=>r.kind==='move');
 assert.deepEqual(move.origin,{ct:origin,reasons:[]});
});
