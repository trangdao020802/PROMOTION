import test from 'node:test';
import assert from 'node:assert/strict';
import {courseRequest,coursePayload} from '../src/core/hub-course.mjs';
import {AuditEngine} from '../src/local/calculation.mjs';
import {buildModel} from '../src/local/model.mjs';
import {policyData} from '../scripts/policy-data.mjs';
import {parseDate,parseCsv,autoMap,normalizeSheet} from '../src/core/source-parser.mjs';
const expected={ct:'QA2610-CT-000004',student:'QA-INPUTS',url:'https://hub24.apollo.vn:7777/contract/detail/12345'};
const payload={...expected,courseFee:'ATLS - New Price 2026 - Layer 1',hoursPerWeek:'3 hrs/week',package:'2 months',giftcode:'0',discount:'0',groupKoc:'ATLS',contractType:'New'};
test('PaymentList imports actual Giftcode No and Discount apply names, while monetary discount fields cannot supply them',()=>{
 const csv='Payment code,Contract code,Student ID,Invoice date,Final payment invoice amount,Giftcode No,Discount apply,Discount amount,Giftcode amount\nQA2610-PAY-000004,'+expected.ct+','+expected.student+',10/10/2026,6000000,QA-EXACT-CODE,2026 October - Promotion Discount - 12 months,1000000,200000';
 const grid=parseCsv(csv),source=normalizeSheet(grid,'payment',autoMap(grid,'payment'));assert.deepEqual(source.errors,[]);assert.equal(source.records[0].cells.AO,'QA-EXACT-CODE');assert.equal(source.records[0].cells.AQ,'2026 October - Promotion Discount - 12 months');assert.equal(source.records[0].cells.AD,1000000);assert.equal(source.records[0].cells.AE,200000);
 const empty=parseCsv(csv.replace('QA-EXACT-CODE,2026 October - Promotion Discount - 12 months',',')),missing=normalizeSheet(empty,'payment',autoMap(empty,'payment'));assert.ok(!missing.records[0].cells.AO);assert.ok(!missing.records[0].cells.AQ);assert.equal(missing.records[0].cells.AD,1000000);
});
function fixture({pkg='2 months',gross=7200000,discount=0,totalHours=25,offer='0',giftcode='0'}={}){
 const day=parseDate('2026-10-10'),c={B:'CENTER GIẢ KIỂM THỬ',C:'QA1',D:'QA2610-PAY-004',E:expected.ct,R:expected.student,S:'DỮ LIỆU GIẢ KIỂM THỬ',O:day,P:'QA004',I:'Paid',F:'Payment',G:'New',X:'ATLS',Z:'',AA:'',AB:'',AQ:'',AO:'',AH:'Online Payments',AJ:'',AC:gross,AD:discount,AE:0,AF:gross-discount,AG:totalHours},r={sourceKey:'p',sourceRow:2,cells:c};
 const bundle={kind:'source-bundle-v1',scope:{from:'2026-10-01',to:'2026-10-31',center:''},cutoff:parseDate('2026-10-31'),records:[r],cash:[r],transfers:[],exports:[{sourceKey:'e',sourceRow:2,ct:expected.ct,student:expected.student,target:c.AF,paid:c.AF,totalHours,contractType:'New',center:'QA1'}],sources:['payment','export','transfer'].map((role,fileIndex)=>({key:['p','e','t'][fileIndex],role,fileIndex,fileName:'QA-'+role+'.csv',sheetName:'CSV',headerRow:1,rowCount:1}))};
 return {engine:new AuditEngine(buildModel(bundle,policyData())),source:{...payload,package:pkg,discount:offer,giftcode}};
}
test('Contract inputs require the detail URL of that CT and the matching Student ID',()=>{
 for(const url of ['https://example.com/contract/detail/12345','https://hub24.apollo.vn:7777/contract/list?ct='+expected.ct,'https://hub24.apollo.vn:7777/contract/detail/12345?token=x'])assert.equal(courseRequest({...expected,url}),null);
 assert.equal(coursePayload({...payload,student:'QA-OTHER'},expected),null);
});
test('Hub inputs fill group 01 and recalculate money independently; receipt fields and amounts stay original',()=>{
 const {engine,source}=fixture();const before=engine.calculate({id:'CT::'+expected.ct});assert.equal(before.cells.Q,null);
 engine.setCourseSources([source]);const after=engine.calculate({id:'CT::'+expected.ct});assert.equal(after.cells.H,payload.courseFee);assert.equal(after.cells.I,'3 hrs/week');assert.equal(after.cells.J,'2 months');assert.equal(after.cells.M,7200000);assert.equal(after.cells.Q,7200000);assert.equal(after.cells.AF,'OK');
 for(const key of ['D','E','T','U','V','W'])assert.equal(after.cells[key],before.cells[key]);assert.equal(after.receipts.length,before.receipts.length);assert.deepEqual(after.receipts[0].cells,{H:null,I:null,J:null});
});
test('discount and full giftcode can be read; policy approvals are still independent from the new inputs',()=>{
 const {engine,source}=fixture({pkg:'12 months',gross:38700000,discount:3870000,totalHours:163,offer:'Q4 2026 Promotion Discount - 12 months',giftcode:'QA-UNAPPROVED'});engine.setCourseSources([source]);const r=engine.calculate({id:'CT::'+expected.ct});assert.equal(r.cells.K,'QA-UNAPPROVED');assert.equal(r.cells.L,source.discount);assert.equal(r.cells.N,3870000);assert.equal(r.cells.O,null);assert.equal(r.cells.AF,'CHECK');
});
test('saved decorated Hub discounts populate detail column L as names and preserve manual edits',()=>{
 const name='2026 October - Promotion Discount - 12 months',{engine,source}=fixture({pkg:'12 months',gross:38700000,discount:3870000,totalHours:150});
 // Existing saved sources predate the parser update and need no extra Hub read.
 engine.setCourseSources([{...source,discount:'10.00% ('+name+')'}]);
 const record={id:'CT::'+expected.ct},row=engine.calculate(record);
 assert.equal(row.cells.L,name);assert.equal(row.cells.N,3870000);
 const manual='2026 October - Promotion Referral - 1 month add-on';
 assert.equal(engine.calculate(record,{L:manual}).cells.L,manual);
 const group=engine.groups.get(record.id);group.courseCandidates.push({L:name,ref:{file:'QA-PaymentList.csv',sheet:'CSV',row:2}});
 engine.updateCourseSource({...source,discount:'10.00% ('+name+')'});
 assert.equal(engine.calculate(record).cells.L,name);assert.ok(!group.warnings.some(w=>w.startsWith('L:')));
});
test('Hub from a retired CT or different student cannot populate the receiving CT',()=>{
 const {engine,source}=fixture();for(const bad of [{...source,ct:'QA2610-CT-009999'},{...source,student:'OTHER'}]){engine.setCourseSources([bad]);const r=engine.calculate({id:'CT::'+expected.ct});assert.equal(r.cells.H,null);assert.equal(r.cells.Q,null);assert.equal(r.cells.AF,'CHECK');}
});
