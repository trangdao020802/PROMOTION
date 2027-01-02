import test from 'node:test';
import assert from 'node:assert/strict';
import {policyData} from '../scripts/policy-data.mjs';
import {priceFor} from '../src/core/price-resolver.mjs';
import {buildPriceCatalogue} from '../src/core/price-catalog.mjs';
import {discountPolicyMatch,matchingPrograms} from '../src/core/promotions.mjs';
import {mergePolicyPack} from '../src/core/policy-pack.mjs';
import {dateSerial} from '../src/core/verification.mjs';
import {parseDate} from '../src/core/source-parser.mjs';
import {buildModel} from '../src/local/model.mjs';
import {AuditEngine} from '../src/local/calculation.mjs';

// AHP, IELTS and VTDH Contracts from 01/01/2027, from 2026 Price & Promotion -
// update 29.12.26.xlsx. Amounts below are typed from the sheets, not the rows.
const FILE='2026 Price & Promotion - update 29.12.26.xlsx';
const policy=policyData();
const AHP='ATLS - New Price 2026 - AHP Price (for other Layer)';
const IELTS=layer=>'IELTS - New Price 2026 - Layer '+layer;
const VTDH=(layer,last)=>`New Price 2026 - Vững tin đồng hành - Layer ${layer} - Lần đóng ${last?'5 (lần cuối)':'1/2/3/4'}`;
const SIBLING='Siblings - Siblings 1.000.000 VND (AGLS/ATLS/IELTS)';
const quote=(course,hours,pkg,date,{type='New',group='ATLS',offer='0',using=policy}={})=>priceFor({policy:using},{H:course,I:hours+' hrs/week',J:pkg,D:dateSerial(date),L:offer},{group,contractType:type});
const money=r=>[r.gross,r.discount,r.net,r.maxTerms,r.straight,r.straightWeeks,r.loyalty,r.referral,r.referralWeeks];
function calc({course,hours=4,pkg,date='2027-01-15',type='New',offer='',group='ATLS',method='Online Payments',approve=false}){
 const day=parseDate(date);
 const c={B:'CENTER KIỂM THỬ',C:'QA1',D:'QA2701-PAY-001',E:'QA2701-CT-001',R:'QA-2027',S:'DỮ LIỆU GIẢ',O:day,P:'QA001',I:'Paid',F:'Payment',G:type,X:group,Z:course,AA:`${hours} hrs/week`,AB:pkg,AQ:offer,AH:method,AJ:'',AC:0,AD:0,AE:0,AF:0,AG:0},row={sourceKey:'p',sourceRow:2,cells:c};
 const bundle={kind:'source-bundle-v1',scope:{from:date,to:date,center:''},cutoff:day,records:[row],cash:[row],transfers:[],
  exports:[{sourceKey:'e',sourceRow:2,ct:c.E,student:c.R,target:0,paid:0,courseFee:c.Z,hoursPerWeek:c.AA,package:c.AB,totalHours:0,contractType:type,center:c.C}],
  sources:['payment','export','transfer'].map((role,fileIndex)=>({key:['p','e','t'][fileIndex],role,fileIndex,fileName:role+'.csv',sheetName:'CSV',headerRow:1,rowCount:1}))};
 const engine=new AuditEngine(buildModel(bundle,policy)),first=engine.calculate({id:'CT::'+c.E},{});
 return approve?engine.calculate({id:'CT::'+c.E},{reviews:Object.fromEntries(first.reviewItems.map(i=>[i.id,{approved:true,scope:i.scope}]))}):first;
}
const problems=row=>row.promotion.checks.filter(c=>c.startsWith('CHECK'));

test('AHP from 01/01/2027 takes every Layer 2 price and benefit of the 2027 sheet',()=>{
 let checked=0;
 for(const year of [2026,2027])for(const hours of [3,4])for(const type of ['New','Renew'])for(const pkg of ['36 months','24 months','18 months','12 months','9 months','6 months','3 months','18 months siblings']){
  const ahp=quote(AHP.replace('2026',year),hours,pkg,'2027-01-15',{type}),layer2=quote(`ATLS - New Price ${year} - Layer 2`,hours,pkg,'2027-01-15',{type}),label=[year,hours,type,pkg].join(' · ');
  assert.equal(ahp.issue,null,label);assert.equal(ahp.phase,'y2027',label);assert.equal(ahp.pkg,layer2.pkg,label);
  assert.ok(ahp.gross>0,label);assert.deepEqual(money(ahp),money(layer2),label);
  assert.equal(ahp.identity.group,'AHP',label);assert.match(ahp.key,/^AHP\|/,label);
  assert.ok(ahp.refs.some(r=>r.file===FILE&&r.cell==='B93'),label);
  checked++;
 }
 assert.equal(checked,64);
 // I34/I37, M33 of the 2027 sheet and the 36-month split.
 assert.deepEqual(money(quote(AHP,4,'36 months','2027-01-01')).slice(0,3),[147600000,33948000,113652000]);
 assert.deepEqual(money(quote(AHP,3,'6 months','2027-01-01')).slice(0,3),[20700000,0,20700000]);
 // The last day of 2026 stays on Q4.
 const december=quote(AHP,4,'36 months','2026-12-31');
 assert.deepEqual([december.phase,december.discount],['q4',44280000]);
});

test('AHP packages without a 2027 Layer 2 price stay CHECK',()=>{
 for(const pkg of ['12 months siblings','9 months siblings']){
  const r=quote(AHP,4,pkg,'2027-01-15');assert.equal(r.gross,null,pkg);assert.match(r.issue,/^CHECK - GÓI CHIA ĐÔI 2027/,pkg);
 }
 assert.match(quote(AHP,4,'2 months','2027-01-15').issue,/^CHECK - GÓI LẺ/);
 assert.equal(quote(AHP,4,'36 months','2028-01-01').gross,null);
 assert.equal(quote('IELTS - New Price 2026 - AHP',4,'6 months','2027-01-15',{group:'IELTS'}).gross,null);
 // A policy update for Layer 2 keeps its own scope, as it does in 2026.
 const update={group:'ATLS',year:2026,layer:2,hours:4,variant:'standard',packageKey:12,months:12,monthly:5000000,gross:60000000,discount:0,maxTerms:6,straight:0,loyalty:0,referral:0,from:'2027-01-01',to:'2027-12-31',center:'*',contractType:'*',source:'QA',approval:'QA'},using=mergePolicyPack(policy,{id:'qa',title:'QA',rows:[update]});
 assert.equal(quote('ATLS - New Price 2026 - Layer 2',4,'12 months','2027-01-15',{using}).gross,60000000);
 assert.equal(quote(AHP,4,'12 months','2027-01-15',{using}).gross,quote(AHP,4,'12 months','2027-01-15').gross);
});

test('IELTS keeps the amounts of its open-ended table for 2027 Contracts',()=>{
 // Columns G and K / M / O, rows 10, 11, 22, 24 and 23.
 const table={6:[36480000,28455000,26266000,24077000,3],9:[54720000,42682000,39399000,36116000,3],12:[72960000,53261000,48884000,44506000,6],15:[91200000,66576000,61104000,55632000,6],18:[109440000,79892000,73325000,66759000,null]};
 for(const [months,[gross,...nets]]of Object.entries(table))for(const layer of [1,2,3])for(const type of ['New','Renew'])for(const date of ['2027-01-01','2027-12-31']){
  const r=quote(IELTS(layer),4,months+' months',date,{group:'IELTS',type}),label=[months,layer,type,date].join(' · ');
  assert.deepEqual([r.gross,r.net,r.maxTerms,r.phase],[gross,nets[layer-1],nets[3],'y2027'],label);
  // 18 months is either 2 × 144 hours (6 terms) or 3 × 96 hours (9 terms).
  if(months==='18')assert.match(r.issue,/^XÁC MINH - IELTS: phân biệt/,label);else assert.equal(r.issue,null,label);
  assert.ok(r.refs.some(ref=>ref.file===FILE&&ref.sheet==='IELTS Price & Promotion'),label);
 }
 const december=quote(IELTS(1),4,'6 months','2026-12-31',{group:'IELTS'});
 assert.deepEqual([december.phase,december.net],['q4',28455000]);
 assert.equal(quote(IELTS(1),4,'6 months','2028-01-01',{group:'IELTS'}).gross,null);
 // No document gives a table for a course named 2027.
 assert.equal(quote('IELTS - New Price 2027 - Layer 1',4,'6 months','2027-01-15',{group:'IELTS'}).gross,null);
});

test('VTDH stages paid in 2027 keep the 2026 plan: 2-month Contracts, then 10 months with the on-time scholarship',()=>{
 // Rows 22 / 37 (monthly) and 24 / 39 (scholarship).
 for(const [hours,monthly,scholarship]of [[4,[4200000,4000000,3800000],10000000],[3,[3150000,3000000,2850000],7500000]])for(const layer of [1,2,3]){
  const stage=quote(VTDH(layer,false),hours,'2 months (26-P.18M)','2027-01-15',{type:'Renew'}),last=quote(VTDH(layer,true),hours,'10 months (26-P.18M)','2027-04-15',{type:'Renew'}),m=monthly[layer-1],label=layer+' · '+hours;
  assert.deepEqual([stage.gross,stage.discount,stage.maxTerms,stage.issue,stage.phase],[m*2,0,0,null,'y2027'],label);
  assert.deepEqual([last.gross,last.discount,last.maxTerms],[m*10,scholarship,0],label);assert.match(last.issue,/^XÁC MINH - VTDH KỲ CUỐI/,label);
  // Four stages and the last one add up to the 18-month plan.
  assert.equal(stage.net*4+last.net,m*18-scholarship,label);
  assert.ok(stage.refs.some(r=>r.cell==='G108'),label);
 }
});

test('packages without a 2027 source are still CHECK or without a price',()=>{
 assert.equal(quote('ATLS - 01 THÁNG TRẢI NGHIỆM',4,'1 month','2027-01-15').gross,null);
 assert.equal(quote('ATLS - New Price 2026 - Layer 1',4,'1 month trial','2027-01-15').gross,null);
 assert.equal(quote('ATLS - New Price 2024 - Layer 1',4,'12 months','2027-01-15').gross,null);
 assert.match(quote('ATLS - New Price 2026 - Layer 1',4,'2 months','2027-01-15').issue,/^CHECK - GÓI LẺ/);
});

test('an IELTS scholarship label on a 2027 Contract uses the IELTS programme, not the ATLS 2027 offer',()=>{
 const jan=dateSerial('2027-01-15');
 for(const label of ['IELTS - Học bổng ghi danh','IELTS - Học bổng tái phí','IELTS - New Price 2026']){
  assert.notEqual(discountPolicyMatch(label,jan).period,'y2027',label);
  assert.deepEqual(matchingPrograms(label,policy.programs,jan).map(p=>p.id),['ielts-2027'],label);
  // December 2026 keeps the match it had.
  assert.ok(!matchingPrograms(label,policy.programs,dateSerial('2026-12-15')).some(p=>p.id==='ielts-2027'),label);
 }
 const row=calc({course:IELTS(1),group:'IELTS',pkg:'6 months',offer:'IELTS - Học bổng ghi danh'}),c=row.cells;
 assert.deepEqual([c.M,c.N,c.Q,c.AL,c.AO,c.BO,c.BD],[36480000,8025000,28455000,'IELTS2026','PRICE2027','OK','OK']);
 // On an ATLS course the same label supplies no discount.
 const atls=calc({course:'ATLS - New Price 2026 - Layer 1',pkg:'36 months',offer:'IELTS - Học bổng ghi danh'});
 assert.equal(atls.cells.N,null);assert.ok(problems(atls).length);
});

test('an IELTS 2027 scholarship asks for the same-day or 30-day proof until it is approved',()=>{
 // Header J9/J21: "ghi danh trong ngày hoặc tái phí trước 30 ngày hết phí". The
 // amount is known, the condition is not, so the Contract is never silently OK.
 const CONDITION='XÁC MINH - IELTS: đúng khóa/giờ, ghi danh trong ngày hoặc tái phí trước 30 ngày';
 for(const [type,offer]of [['New','IELTS - Học bổng ghi danh'],['Renew','IELTS - Học bổng tái phí'],['Renew','IELTS - New Price 2026']]){
  const options={course:IELTS(1),group:'IELTS',pkg:'6 months',type,offer},open=calc(options),approved=calc({...options,approve:true});
  assert.deepEqual(open.promotion.checks,[CONDITION],offer);assert.equal(open.promotion.blocking,true,offer);assert.equal(open.cells.Q,28455000,offer);
  assert.deepEqual(approved.promotion.checks,[],offer);assert.equal(approved.promotion.blocking,false,offer);assert.equal(approved.cells.Q,28455000,offer);
 }
 // A Contract without the scholarship label has nothing to prove.
 assert.ok(!calc({course:IELTS(1),group:'IELTS',pkg:'6 months'}).promotion.checks.includes(CONDITION));
});

test('IELTS 2027 stacks Early Renew 3% and the referral money in the order of rows 28-31',()=>{
 const base=72960000-19699000,early=calc({course:IELTS(1),group:'IELTS',pkg:'12 months',type:'Renew',offer:'IELTS - Học bổng tái phí; IELTS - Early Renew',approve:true});
 assert.equal(early.cells.Q,base-Math.round(base*.03));assert.deepEqual(problems(early),[]);
 const sibling=calc({course:IELTS(2),group:'IELTS',pkg:'6 months',offer:'IELTS - Học bổng ghi danh; '+SIBLING,approve:true});
 assert.equal(sibling.cells.Q,26266000-1000000);assert.deepEqual(problems(sibling),[]);
 const layer3=calc({course:IELTS(3),group:'IELTS',pkg:'6 months',offer:'IELTS - Học bổng ghi danh; '+SIBLING.replace('1.000.000','800.000'),approve:true});
 assert.equal(layer3.cells.Q,24077000-800000);assert.deepEqual(problems(layer3),[]);
});

test('AHP and VTDH Contracts of 2027 calculate without a date CHECK',()=>{
 const ahp=calc({course:AHP,pkg:'36 months',method:'Installment',offer:'2027 - Promotion Discount - 36 months'});
 assert.deepEqual([ahp.cells.M,ahp.cells.N,ahp.cells.Q,ahp.cells.AL,ahp.cells.BO],[147600000,33948000,113652000,'PRICE27_CASH','OK']);assert.deepEqual(problems(ahp),[]);
 const split=calc({course:AHP,pkg:'18 months siblings',method:'Installment',offer:'2027 - Promotion Discount - 36/36 siblings'});
 assert.deepEqual([split.cells.M,split.cells.N,split.cells.Q],[73800000,16974000,56826000]);assert.deepEqual(problems(split),[]);
 const q4=calc({course:AHP,pkg:'36 months',offer:'2026 October - Promotion Discount - 36 months - From 06/10'});
 assert.ok(problems(q4).some(c=>c.startsWith('CHECK - NGOÀI THỜI KỲ DISCOUNT')));
 const stage=calc({course:VTDH(1,false),pkg:'2 months (26-P.18M)',type:'Renew'});
 assert.deepEqual([stage.cells.M,stage.cells.N,stage.cells.Q],[8400000,0,8400000]);assert.deepEqual(stage.promotion.checks,[]);
 const last=calc({course:VTDH(1,true),pkg:'10 months (26-P.18M)',type:'Renew',offer:'Vững tin đồng hành - Thanh toán đúng hạn'});
 assert.deepEqual([last.cells.M,last.cells.N,last.cells.Q],[42000000,10000000,32000000]);assert.deepEqual(problems(last),[]);
});

test('the ATLS 2027 long-package offer gives no money on IELTS or VTDH',()=>{
 for(const options of [{course:IELTS(1),group:'IELTS',pkg:'12 months',offer:'2027 - Promotion Discount - 12 months'},{course:IELTS(1),group:'IELTS',pkg:'12 months',offer:'Ưu đãi 2027'},{course:VTDH(1,true),pkg:'10 months (26-P.18M)',type:'Renew',offer:'Promotion Discount'}]){
  const row=calc(options);assert.equal(row.cells.N,null,options.offer);assert.equal(row.cells.Q,null,options.offer);
  assert.ok(problems(row).some(c=>c.startsWith('CHECK - ƯU ĐÃI GÓI DÀI 2027')),options.offer);
 }
});

test('the 2027 IELTS and VTDH rows are in the price table with their own source',()=>{
 const rows=buildPriceCatalogue(policy).filter(r=>r.regime==='y2027');
 for(const [variant,count]of [['ielts',15],['vtdh',12]]){
  const group=rows.filter(r=>r.variant===variant);assert.equal(group.length,count,variant);
  assert.ok(group.every(r=>r.from==='2027-01-01'&&r.to==='2027-12-31'&&r.refs.some(ref=>ref.file===FILE)&&r.gross>0),variant);
 }
 assert.ok(rows.filter(r=>r.layer===2&&['standard','split'].includes(r.variant)).every(r=>/AHP/.test(r.conditions)));
});
