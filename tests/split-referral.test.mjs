import test from 'node:test';
import assert from 'node:assert/strict';
import {policyData} from '../scripts/policy-data.mjs';
import {parseDate} from '../src/core/source-parser.mjs';
import {buildModel} from '../src/local/model.mjs';
import {AuditEngine} from '../src/local/calculation.mjs';
import {matchingPrograms} from '../src/core/promotions.mjs';
import {policyRuleCatalogue} from '../src/core/price-catalog.mjs';

// B25 of "New price from 1st Jan 2027" and of "Big bang promotion 6.10 - 31.12":
//  - paid straight: 2 weeks for that child; by installment: none
//  - current student over 30 million: 2 months; the New child: none
//  - referred New student / Sibling New: 2 more weeks for the New child
const policy=policyData();
const periods={
 2027:{date:'2027-01-15',cash:'2027 - Promotion Discount - 36/36 siblings',discount:.23},
 Q4:{date:'2026-12-04',cash:'2026 October - Promotion Discount - 36/36 siblings - From 06/10',discount:.3}
};
function record({period='2027',hours=4,pkg='18 months siblings',type='New',offers=[],method='Online Payments',cash}={}){
 const p=periods[period],day=parseDate(p.date),months=parseInt(pkg),monthly=hours===4?4300000:3225000,gross=monthly*months,label=[cash??p.cash,...offers].join(';'),net=gross-Math.round(gross*p.discount);
 const c={B:'CENTER KIỂM THỬ',C:'QA1',D:'QA-PAY-001',E:'QA2701-CT-001',R:'QA-SPLIT',S:'DỮ LIỆU GIẢ',O:day,P:'QA001',I:'Paid',F:'Payment',G:type,X:'ATLS',Z:'ATLS - New Price 2026 - Layer 1',AA:hours+' hrs/week',AB:pkg,AQ:label,AH:method,AJ:method==='Installment'?'12 month':'',AC:gross,AD:gross-net,AE:0,AF:net,AG:0},row={sourceKey:'p',sourceRow:2,cells:c};
 const bundle={kind:'source-bundle-v1',scope:{from:p.date,to:p.date,center:''},cutoff:day,records:[row],cash:[row],transfers:[],
  exports:[{sourceKey:'e',sourceRow:2,ct:c.E,student:c.R,target:net,paid:net,courseFee:c.Z,hoursPerWeek:c.AA,package:pkg,totalHours:0,contractType:type,center:c.C}],
  sources:['payment','export','transfer'].map((role,fileIndex)=>({key:['p','e','t'][fileIndex],role,fileIndex,fileName:role+'.csv',sheetName:'CSV',headerRow:1,rowCount:1}))};
 const engine=new AuditEngine(buildModel(bundle,policy)),read=(patch={})=>engine.calculate({id:'CT::'+c.E},patch);
 return {read,net,approve:(except=[],patch={})=>{const first=read(patch);return read({...patch,reviews:Object.fromEntries(first.reviewItems.filter(i=>!except.includes(i.id)).map(i=>[i.id,{approved:true,scope:i.scope}]))});}};
}
const gifts=row=>row.courseHours.components.map(c=>[c.kind,c.months??0,c.weeks??0]);

for(const period of ['2027','Q4']){
 test(`${period} split: a referred New student or Sibling New gets 2 weeks on top of the straight-payment weeks`,()=>{
  const plain=record({period}).approve();
  assert.deepEqual([gifts(plain),plain.cells.R],[[['straight',0,2]],308]);
  for(const offer of ['Referral - Tặng 2 tuần','Referral - Promotion Sep - Tặng 2 tuần','Sibling New - Tặng 2 tuần','Referral']){
   const f=record({period,offers:[offer]}),r=f.approve();
   assert.deepEqual(gifts(r).sort(),[['referral',0,2],['straight',0,2]],offer);
   assert.deepEqual([r.cells.extraHours,r.cells.R,r.cells.Q],[16,316,f.net],offer);
   assert.ok(!r.promotion.checks.some(c=>/NGOÀI HẠN|SỐ TUẦN|CHƯA CÓ RULE/.test(c)),offer+': '+r.promotion.checks);
   // Without the approval the gift is unknown, not zero.
   const open=f.approve(['referral']);
   assert.equal(open.cells.R,null,offer);assert.equal(open.cells.Q,f.net,offer);
   assert.ok(open.courseHours.pending.some(m=>/Referral \/ Sibling/.test(m)),offer);
  }
  // Paid by installment: only the referral weeks.
  const installment=record({period,offers:['Referral - Tặng 2 tuần'],method:'Installment'}).approve();
  assert.deepEqual([gifts(installment),installment.cells.R],[[['referral',0,2]],308]);
 });

 test(`${period} split: the current student over 30 million gets 2 months, never the referral weeks`,()=>{
  const f=record({period,type:'Renew'}),straight=f.approve();
  assert.deepEqual(gifts(straight).sort(),[['loyalty',2,0],['straight',0,2]]);assert.equal(straight.cells.R,341);
  assert.ok(f.read().reviewItems.some(i=>i.id==='loyalty'),'a Loyalty item can be approved');
  assert.equal(f.approve(['loyalty']).cells.R,null);
  const installment=record({period,type:'Renew',method:'Installment'}).approve();
  assert.deepEqual([gifts(installment),installment.cells.R],[[['loyalty',2,0]],333]);
  // A proved history under 30 million settles the gift at zero.
  const verification={priorFees:20000000,stoppedDays:10,evidenceIds:['11111111-1111-4111-8111-111111111111']};
  const under=f.approve(['loyalty'],{verification});
  assert.deepEqual([gifts(under),under.cells.R],[[['straight',0,2]],308]);
  const referred=record({period,type:'Renew',offers:['Referral - Tặng 2 tuần']}).approve();
  assert.ok(!gifts(referred).some(([kind])=>kind==='referral'));
  assert.ok(referred.promotion.checks.includes('CHECK - REFERRAL CẦN NEW VÀ XÁC NHẬN'));
  const newborn=record({period}).read();
  assert.ok(!newborn.reviewItems.some(i=>i.id==='loyalty'));
 });

 test(`${period} split: a referral label with another number of weeks is reported, not used`,()=>{
  const f=record({period,offers:['Referral - Tặng 1 tuần']}),r=f.approve();
  assert.equal(r.cells.R,null);assert.equal(r.cells.Q,f.net);
  assert.ok(r.promotion.checks.some(c=>c.startsWith('CHECK - SỐ TUẦN TẶNG REFERRAL KHÁC RULE CỦA GÓI')));
 });
}

test('the two reported December siblings get their hours: 225 + 2 straight weeks + 2 referral weeks',()=>{
 const r=record({period:'Q4',hours:3,offers:['Referral - Promotion Sep - Tặng 2 tuần','Sep/Oct 2026 - Tặng Tháng (TRẢ THẲNG) - All layer - Tặng 2 tuần (36 tháng chia đôi)']}).approve();
 assert.deepEqual([r.cells.N,r.cells.Q,r.cells.extraHours,r.cells.R],[17415000,40635000,12,237]);
});

test('2027 regular packages: loyalty months can be approved; the 2027 sheet has no referral amount',()=>{
 const cash='2027 - Promotion Discount - 36 months';
 for(const [pkg,months,total] of [['36 months',4,683],['24 months',3,467],['18 months',2,350]]){
  const f=record({pkg,type:'Renew',cash:cash.replace('36',parseInt(pkg))}),r=f.approve();
  assert.deepEqual(gifts(r).sort(),[['loyalty',months,0],['straight',1,0]],pkg);assert.equal(r.cells.R,total,pkg);
 }
 const twelve=record({pkg:'12 months',type:'Renew',cash:'2027 - Promotion Discount - 12 months'});
 assert.ok(!twelve.read().reviewItems.some(i=>i.id==='loyalty'));assert.deepEqual(gifts(twelve.approve()),[['straight',1,0]]);
 for(const offer of ['Referral','Referral - Tặng 1 tháng']){
  const r=record({pkg:'36 months',cash,offers:[offer]}).approve();
  assert.equal(r.cells.Q,119196000,offer);assert.equal(r.cells.R,null,offer);
  assert.ok(r.promotion.checks.some(c=>c.startsWith('CHECK - REFERRAL/SIBLING 2027')),offer);
 }
 const short=record({pkg:'9 months',cash:'Referral'}).approve();
 assert.equal(short.cells.N,null);assert.ok(short.promotion.checks.some(c=>c.startsWith('CHECK - REFERRAL/SIBLING 2027')));
});

test('a Q4 Contract uses the Q4 referral programme when the label names no period',()=>{
 const day=parseDate('2026-12-04'),cash='2026 October - Promotion Discount - 36 months - From 06/10';
 for(const label of ['Referral - Tặng 1 tháng','Referral - Promotion Sep - Tặng 2 tuần','Sibling New'])
  assert.deepEqual(matchingPrograms(label,policy.programs,day).map(p=>p.id),['ref-q4'],label);
 // Rows 94-100: 12 months and longer give the New student one month.
 const r=record({period:'Q4',pkg:'36 months',cash,offers:['Referral - Tặng 1 tháng']}).approve();
 assert.deepEqual(gifts(r).sort(),[['referral',1,0],['straight',1,0]]);
 assert.deepEqual([r.cells.N,r.cells.Q,r.cells.R],[46440000,108360000,633]);
 // Two weeks is the split gift; on a regular package it is reported.
 const weeks=record({period:'Q4',pkg:'36 months',cash,offers:['Referral - Promotion Sep - Tặng 2 tuần']}).approve();
 assert.equal(weeks.cells.Q,108360000);assert.equal(weeks.cells.R,null);
 assert.ok(weeks.promotion.checks.some(c=>c.startsWith('CHECK - SỐ TUẦN TẶNG REFERRAL KHÁC RULE CỦA GÓI')));
 // June and July keep their own programme.
 assert.deepEqual(matchingPrograms('Referral - Tặng 1 tháng',policy.programs,parseDate('2026-07-01')).map(p=>p.id),['ref-jun-aug']);
});

test('RULE shows the 2 referral weeks of the split package and no 2027 amount for other packages',()=>{
 const rules=policyRuleCatalogue(policy),of=(regime,key)=>rules.filter(r=>r.regime===regime&&String(r.packageKey)===key);
 for(const regime of ['q4','y2027']){assert.ok(of(regime,'36 SPLIT').length);for(const r of of(regime,'36 SPLIT'))assert.match(r.benefit,/referral \+2 tuần/);}
 for(const r of of('y2027','36'))assert.match(r.benefit,/referral chưa xác định/);
 for(const r of of('q4','36'))assert.match(r.benefit,/referral \+1 tháng/);
});
