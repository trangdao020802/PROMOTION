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
function record({period='2027',hours=4,pkg='18 months siblings',type='New',offers=[],method='Online Payments',cash,layer=1,date=periods[period].date,total=0}={}){
 const p=periods[period],day=parseDate(date),months=parseInt(pkg),monthly=hours===4?4300000:3225000,gross=monthly*months,label=[cash??p.cash,...offers].join(';'),net=gross-Math.round(gross*p.discount);
 const c={B:'CENTER KIỂM THỬ',C:'QA1',D:'QA-PAY-001',E:'QA2701-CT-001',R:'QA-SPLIT',S:'DỮ LIỆU GIẢ',O:day,P:'QA001',I:'Paid',F:'Payment',G:type,X:'ATLS',Z:'ATLS - New Price 2026 - Layer '+layer,AA:hours+' hrs/week',AB:pkg,AQ:label,AH:method,AJ:method==='Installment'?'12 month':'',AC:gross,AD:gross-net,AE:0,AF:net,AG:0},row={sourceKey:'p',sourceRow:2,cells:c};
 const bundle={kind:'source-bundle-v1',scope:{from:date,to:date,center:''},cutoff:day,records:[row],cash:[row],transfers:[],
  exports:[{sourceKey:'e',sourceRow:2,ct:c.E,student:c.R,target:net,paid:net,courseFee:c.Z,hoursPerWeek:c.AA,package:pkg,totalHours:total,contractType:type,center:c.C}],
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
 assert.deepEqual(r.promotion.checks,[]);
});

test('the Sep/Oct straight-payment gift label is valid on September, October and December 2026 Contracts',()=>{
 const gift='Sep/Oct 2026 - Tặng Tháng (TRẢ THẲNG) - All layer - Tặng 1 tháng',late=checks=>checks.filter(c=>/SEP\/OCT NGOÀI THỜI KỲ/.test(c)).length;
 const read=(date,offer=gift,options={})=>record({period:'Q4',date,pkg:'36 months',cash:'2026 October - Promotion Discount - 36 months - From 06/10',offers:[offer],...options}).approve();
 for(const date of ['2026-10-06','2026-10-31','2026-12-01','2026-12-31'])assert.equal(late(read(date).promotion.checks),0,date);
 for(const date of ['2026-11-01','2026-11-30','2027-01-01'])assert.equal(late(read(date).promotion.checks),1,date);
 const r=read('2026-12-15');assert.deepEqual([gifts(r),r.cells.Q,r.cells.R,r.promotion.checks],[[['straight',1,0]],108360000,617,[]]);
 // December is confirmed for the straight-payment gift only; its other rules stay.
 assert.ok(read('2026-12-15',gift,{method:'Installment'}).promotion.checks.includes('CHECK - TẶNG THÁNG TRẢ THẲNG KHÔNG ÁP DỤNG TRẢ GÓP'));
 assert.ok(read('2026-12-15',gift.replace('Tặng 1 tháng','Tặng 2 tháng')).promotion.checks.some(c=>c.startsWith('CHECK - SỐ THÁNG TẶNG KHÁC RULE CỦA GÓI')));
 assert.equal(late(read('2026-12-15','Sep/Oct 2026 - Promotion Discount - 36 months').promotion.checks),1);
});

test('2027 regular packages: the loyalty months of a current student can be approved',()=>{
 const cash='2027 - Promotion Discount - 36 months';
 for(const [pkg,months,total] of [['36 months',4,683],['24 months',3,467],['18 months',2,350]]){
  const f=record({pkg,type:'Renew',cash:cash.replace('36',parseInt(pkg))}),r=f.approve();
  assert.deepEqual(gifts(r).sort(),[['loyalty',months,0],['straight',1,0]],pkg);assert.equal(r.cells.R,total,pkg);
 }
 const twelve=record({pkg:'12 months',type:'Renew',cash:'2027 - Promotion Discount - 12 months'});
 assert.ok(!twelve.read().reviewItems.some(i=>i.id==='loyalty'));assert.deepEqual(gifts(twelve.approve()),[['straight',1,0]]);
});

test('2027 regular packages keep the Q4 referral amounts: 1 month from 12 months, cash for 3/6/9 months',()=>{
 for(const [pkg,net,total] of [['36 months',119196000,633],['24 months',82560000,433],['18 months',65600000,333],['12 months',47600000,233]]){
  const cash='2027 - Promotion Discount - '+pkg;
  for(const offer of ['Referral','Referral - Tặng 1 tháng','Sibling New']){
   const f=record({pkg,cash,offers:[offer]}),r=f.approve();
   assert.deepEqual(gifts(r).sort(),[['referral',1,0],['straight',1,0]],pkg+' '+offer);
   assert.deepEqual([r.cells.Q,r.cells.R],[net,total],pkg+' '+offer);
   assert.ok(!r.promotion.checks.some(c=>c.startsWith('CHECK')),r.promotion.checks.join());
   assert.equal(f.approve(['referral']).cells.R,null,'pending until approved');
  }
  assert.deepEqual(gifts(record({pkg,cash,offers:['Referral'],method:'Installment'}).approve()),[['referral',1,0]]);
  assert.ok(!gifts(record({pkg,cash,offers:['Referral'],type:'Renew'}).approve()).some(([kind])=>kind==='referral'));
 }
 for(const [layer,amount,monthly] of [[1,1000000,4800000],[2,1000000,4600000],[3,800000,4400000]])for(const months of [3,6,9]){
  const label='Siblings - Siblings '+(amount===800000?'800.000':'1.000.000')+' VND (AGLS/ATLS/IELTS)';
  for(const offer of ['Referral','Sibling New',label]){
   const r=record({layer,pkg:months+' months',cash:offer}).approve(),name=`Layer ${layer} ${months} ${offer}`;
   assert.deepEqual([r.cells.M,r.cells.N,r.cells.Q],[monthly*months,amount,monthly*months-amount],name);
   assert.ok(!r.promotion.checks.some(c=>c.startsWith('CHECK')),name+': '+r.promotion.checks);
   assert.ok(record({layer,pkg:months+' months',cash:offer}).read().reviewItems.some(i=>i.id==='referral'),name);
  }
 }
 const fixed='Siblings - Siblings 1.000.000 VND (AGLS/ATLS/IELTS)',checks=options=>record({cash:fixed,pkg:'6 months',...options}).approve().promotion.checks;
 assert.ok(checks({layer:3}).includes('CHECK - SỐ TIỀN SIBLINGS KHÔNG ĐÚNG LAYER'));
 assert.ok(checks({type:'Renew'}).some(c=>/^CHECK - SIBLINGS GIẢM TIỀN 2027 DÀNH CHO HỌC VIÊN NEW/.test(c)));
 assert.ok(checks({cash:'2027 - Promotion Discount - 36 months;'+fixed,pkg:'36 months'}).some(c=>/^CHECK - SIBLINGS GIẢM TIỀN 2027: rule gói 3\/6\/9 tháng/.test(c)));
 const jan=parseDate('2027-01-15');
 for(const label of ['Referral','Sibling New - Tặng 1 tháng',fixed])assert.deepEqual(matchingPrograms(label,policy.programs,jan).map(p=>p.id),['ref-2027'],label);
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

test('RULE shows 2 referral weeks for the split package and 1 month for regular packages from 12 months',()=>{
 // IELTS and VTDH also have 2027 rows; their referral is money, not months.
 const rules=policyRuleCatalogue(policy).filter(r=>!['ielts','vtdh'].includes(r.variant)),of=(regime,key)=>rules.filter(r=>r.regime===regime&&String(r.packageKey)===key);
 for(const regime of ['q4','y2027']){assert.ok(of(regime,'36 SPLIT').length);for(const r of of(regime,'36 SPLIT'))assert.match(r.benefit,/referral \+2 tuần/);}
 for(const regime of ['q4','y2027'])for(const key of ['36','24','18','12']){assert.ok(of(regime,key).length);for(const r of of(regime,key))assert.match(r.benefit,/referral \+1 tháng/);}
 for(const key of ['3','6','9'])for(const r of of('y2027',key))assert.match(r.conditions,/giảm (?:1\.000\.000|800\.000) VND/);
});
