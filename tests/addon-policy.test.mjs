import test from 'node:test';
import assert from 'node:assert/strict';
import {policyData} from '../scripts/policy-data.mjs';
import {parseDate} from '../src/core/source-parser.mjs';
import {buildModel} from '../src/local/model.mjs';
import {AuditEngine} from '../src/local/calculation.mjs';
import {discountPolicyMatch,matchingPrograms} from '../src/core/promotions.mjs';
import {priceFor} from '../src/core/price-resolver.mjs';
import {buildPriceCatalogue} from '../src/core/price-catalog.mjs';

// Add-on benefits by Contract date, from the 2026 Price & Promotion versions
// 25.05 / 24.07 / 01.09 / 10.10 / 01.11 / 29.12. Labels are the ones Hub lists.
const policy=policyData();
const JUNE='Referral - Promotion June & July - 1 month add-on',SEP='Referral - Promotion Sep - Tặng 2 tuần';
const OCT='2026 October - Promotion Referral - 1 month add-on',OCT_SIBLING='2026 October - Promotion Siblings (Month) - 1 month add-on';
const REF_CASH='Referral - Referral for new 1.000.000 VND (AGLS/ATLS)',SIB_CASH='Siblings - Siblings 1.000.000 VND (AGLS/ATLS/IELTS)';
const EARLY4='Học bổng tái phí sớm - Giảm Tiền - Giảm 1.000.000 - Lớp 4h/tuần',EARLY3='Học bổng tái phí sớm - Giảm Tiền - Giảm 750.000 - Lớp 3h/tuần';
const WEEKS='Học bổng tái phí - Tặng tuần - Tặng 2 tuần';
const baseLabel=pkg=>/^(?:24|36) months$|siblings/.test(pkg)?'New Price 2026 - Học bổng Đồng hành':'New Price 2026 - Học bổng ghi danh';
const cashLabel=(date,pkg)=>date>='2026-10-06'?`2026 October - Promotion Discount - ${pkg==='18 months siblings'?'36/36 siblings':pkg} - From 06/10`:date>='2026-10-01'?'2026 October - Promotion Discount - '+(pkg==='18 months siblings'?'36/36 siblings':pkg)+' - 01/10 - 05/10':baseLabel(pkg);
function calc({date,pkg='12 months',offers=[],hours=4,layer=1,type='New',method='Installment',base,course,approve=true,except=[]}){
 const day=parseDate(date),label=[base??(/^(?:3|6|9) months$/.test(pkg)&&date>='2026-10-01'?'':cashLabel(date,pkg)),...offers].filter(Boolean).join(';');
 const c={B:'CENTER KIỂM THỬ',C:'QA1',D:'QA-PAY-001',E:'QA26-CT-001',R:'QA-ADDON',S:'DỮ LIỆU GIẢ',O:day,P:'QA001',I:'Paid',F:'Payment',G:type,X:course?'IELTS':'ATLS',Z:course??'ATLS - New Price 2026 - Layer '+layer,AA:hours+' hrs/week',AB:pkg,AQ:label,AH:method,AJ:'',AC:0,AD:0,AE:0,AF:0,AG:0},row={sourceKey:'p',sourceRow:2,cells:c};
 const bundle={kind:'source-bundle-v1',scope:{from:date,to:date,center:''},cutoff:day,records:[row],cash:[row],transfers:[],
  exports:[{sourceKey:'e',sourceRow:2,ct:c.E,student:c.R,target:0,paid:0,courseFee:c.Z,hoursPerWeek:c.AA,package:pkg,totalHours:0,contractType:type,center:c.C}],
  sources:['payment','export','transfer'].map((role,fileIndex)=>({key:['p','e','t'][fileIndex],role,fileIndex,fileName:role+'.csv',sheetName:'CSV',headerRow:1,rowCount:1}))};
 const engine=new AuditEngine(buildModel(bundle,policy)),first=engine.calculate({id:'CT::'+c.E},{});
 return approve?engine.calculate({id:'CT::'+c.E},{reviews:Object.fromEntries(first.reviewItems.filter(i=>!except.includes(i.id)).map(i=>[i.id,{approved:true,scope:i.scope}]))}):first;
}
const gift=(row,kind)=>{const item=row.courseHours.components.find(c=>c.kind===kind);return item?[item.months??0,item.weeks??0]:null;};
const extra=options=>{const plain=calc({...options,offers:[]}),row=calc(options);return {row,plain,money:row.cells.N-plain.cells.N,checks:row.promotion.checks.filter(c=>c.startsWith('CHECK')&&!plain.promotion.checks.includes(c))};};

test('15/06–31/08: a referred New student or Sibling New gets 1 month from 6 months, cash for 3 months and split packages',()=>{
 for(const date of ['2026-06-15','2026-07-20','2026-08-31']){
  for(const pkg of ['6 months','9 months','12 months','18 months','24 months','36 months'])for(const label of [JUNE,'Referral - Tặng 1 tháng','Sibling New - Tặng 1 tháng']){
   const {row,money,checks}=extra({date,pkg,offers:[label]}),name=[date,pkg,label].join(' · ');
   assert.equal(money,0,name);assert.deepEqual(gift(row,'referral'),[1,0],name);assert.deepEqual(checks,[],name);assert.equal(typeof row.cells.R,'number',name);
  }
  for(const pkg of ['3 months','18 months siblings','12 months siblings','9 months siblings'])for(const label of [REF_CASH,SIB_CASH]){
   const {row,money,checks}=extra({date,pkg,offers:[label]}),name=[date,pkg,label].join(' · ');
   assert.equal(money,1000000,name);assert.equal(gift(row,'referral'),null,name);assert.deepEqual(checks,[],name);
  }
 }
 // The gift waits for the approval; the money of the base discount does not.
 const open=calc({date:'2026-07-20',pkg:'12 months',offers:[JUNE],except:['referral']});
 assert.equal(open.cells.R,null);assert.equal(open.cells.N,calc({date:'2026-07-20',pkg:'12 months'}).cells.N);
 // The label of the month gift on a package that gets money is reported.
 assert.ok(extra({date:'2026-07-20',pkg:'3 months',offers:[JUNE]}).checks.some(c=>c.startsWith('CHECK - SỐ THÁNG TẶNG KHÁC RULE CỦA GÓI')));
 assert.ok(extra({date:'2026-07-20',pkg:'12 months',offers:[SIB_CASH]}).checks.some(c=>c.startsWith('CHECK - SIBLINGS GIẢM TIỀN 15/06–31/08/2026')));
});

test('01/03–14/06: referral money from 6 months, not with the 24/36-month scholarship or a split package',()=>{
 for(const date of ['2026-03-20','2026-05-10','2026-06-14']){
  for(const pkg of ['6 months','9 months','12 months','18 months'])for(const label of [REF_CASH,SIB_CASH]){
   const {money,checks}=extra({date,pkg,offers:[label]});assert.equal(money,1000000,date+pkg);assert.deepEqual(checks,[],date+pkg+label);
  }
  for(const pkg of ['3 months','24 months','36 months','18 months siblings'])assert.ok(extra({date,pkg,offers:[SIB_CASH]}).checks.some(c=>c.startsWith('CHECK - SIBLINGS GIẢM TIỀN 01/03–14/06/2026')),date+pkg);
 }
 const layer3=extra({date:'2026-05-10',pkg:'12 months',layer:3,offers:['Siblings - Siblings 800.000 VND (AGLS/ATLS/IELTS)']});
 assert.deepEqual([layer3.money,layer3.checks],[800000,[]]);
 assert.ok(extra({date:'2026-05-10',pkg:'12 months',layer:3,offers:[REF_CASH]}).checks.some(c=>/KHÔNG ĐÚNG LAYER/.test(c)));
 assert.ok(extra({date:'2026-05-10',pkg:'12 months',type:'Renew',offers:[REF_CASH]}).checks.some(c=>/DÀNH CHO HỌC VIÊN NEW/.test(c)));
});

test('01–16/09: 2 weeks for 3/6/9 months, nothing with Big Bang; 17–30/09 has no referral table and keeps the base discount',()=>{
 for(const date of ['2026-09-01','2026-09-16'])for(const pkg of ['3 months','6 months','9 months']){
  const {row,money,checks}=extra({date,pkg,offers:[SEP]});assert.equal(money,0);assert.deepEqual(gift(row,'referral'),[0,2],date+pkg);assert.deepEqual(checks,[],date+pkg);
 }
 const bang='Big Bang Sep 2026 - Giảm Tiền - Layer 1 - 12 months - 4hrs/week',big=extra({date:'2026-09-10',pkg:'12 months',base:bang,offers:[SEP]});
 assert.equal(big.money,0);assert.equal(gift(big.row,'referral'),null);assert.ok(big.checks.some(c=>/Big Bang/.test(c)),big.checks.join('|'));
 for(const label of [SEP,JUNE,REF_CASH,SIB_CASH]){
  const {row,plain,checks}=extra({date:'2026-09-20',pkg:'12 months',offers:[label]});
  assert.ok(row.cells.N>=plain.cells.N&&plain.cells.N>0,label);assert.equal(gift(row,'referral'),null,label);
  assert.ok(checks.some(c=>/17–30\/09\/2026/.test(c)),label+checks);assert.ok(!checks.some(c=>/tháng 6–7|CHƯA CÓ RULE/.test(c)),label+checks);
 }
});

test('October and Q4: the referral cash label works like the Siblings one; 01–05/10 is inside the referral programme',()=>{
 for(const date of ['2026-10-01','2026-10-05','2026-10-06','2026-12-31','2027-01-10']){
  for(const pkg of ['3 months','6 months','9 months'])for(const label of [REF_CASH,SIB_CASH]){
   const {money,checks}=extra({date,pkg,offers:[label]});assert.equal(money,1000000,date+pkg+label);assert.deepEqual(checks,[],date+pkg+label);
  }
  if(date<'2027')for(const pkg of ['12 months','18 months','24 months','36 months'])for(const label of [OCT,OCT_SIBLING]){
   const {row,checks}=extra({date,pkg,offers:[label]});assert.deepEqual(gift(row,'referral'),[1,0],date+pkg+label);assert.deepEqual(checks,[],date+pkg+label);
  }
 }
 // Before 06/10 the split package is already the best scholarship.
 const split=extra({date:'2026-10-03',pkg:'18 months siblings',offers:[SEP]});
 assert.equal(gift(split.row,'referral'),null);assert.ok(split.checks.some(c=>/REFERRAL/.test(c)));
 assert.deepEqual(gift(calc({date:'2026-10-06',pkg:'18 months siblings',offers:[SEP]}),'referral'),[0,2]);
});

test('early renewal cash: subtracted last until 23/07, before the percentage from 24/07',()=>{
 const renew=(date,pkg,label=EARLY4,more={})=>extra({date,pkg,type:'Renew',offers:[label],...more});
 for(const pkg of ['6 months','9 months','12 months','18 months','24 months','36 months']){
  assert.deepEqual([renew('2026-06-10',pkg).money,renew('2026-06-10',pkg).checks],[1000000,[]],pkg);
  assert.deepEqual([renew('2026-06-10',pkg,EARLY3,{hours:3}).money],[750000],pkg);
 }
 // Row C28/C44 of the 24.07 version: 800K / 770K in fact for 24 / 36 months.
 for(const [pkg,four,three]of [['36 months',770000,577500],['24 months',800000,600000],['18 months',1000000,750000],['12 months',1000000,750000],['6 months',1000000,750000]])for(const date of ['2026-07-24','2026-08-31']){
  assert.deepEqual([renew(date,pkg).money,renew(date,pkg).checks],[four,[]],date+pkg);assert.equal(renew(date,pkg,EARLY3,{hours:3}).money,three,date+pkg);
 }
 // From October every long package uses a percentage.
 for(const [pkg,money]of [['36 months',770000],['24 months',770000],['18 months',850000],['12 months',900000],['9 months',1000000]])assert.deepEqual([renew('2026-10-03',pkg).money,renew('2026-10-03',pkg).checks],[money,[]],pkg);
 // Split packages: half for each child, only 24/07–31/08.
 for(const [pkg,money]of [['18 months siblings',385000],['12 months siblings',400000],['9 months siblings',500000]])assert.equal(renew('2026-08-10',pkg).money,money,pkg);
 for(const [date,pkg]of [['2026-06-10','18 months siblings'],['2026-09-20','18 months siblings'],['2026-10-03','18 months siblings'],['2026-08-10','3 months'],['2026-11-10','36 months']]){
  const r=renew(date,pkg);assert.equal(r.money,0,date+pkg);assert.ok(r.checks.some(c=>c.startsWith('CHECK - TÁI PHÍ SỚM')),date+pkg+r.checks);
 }
 assert.ok(renew('2026-08-10','12 months',EARLY4,{hours:3}).checks.some(c=>c.startsWith('CHECK - SỐ TIỀN TÁI PHÍ SỚM')));
 assert.ok(extra({date:'2026-08-10',pkg:'12 months',type:'New',offers:[EARLY4]}).checks.some(c=>c.startsWith('CHECK - TÁI PHÍ SỚM')));
 assert.ok(extra({date:'2026-08-10',pkg:'12 months',type:'Renew',offers:[EARLY4,WEEKS]}).checks.some(c=>/CHỌN MỘT/.test(c)));
 const open=calc({date:'2026-08-10',pkg:'12 months',type:'Renew',offers:[EARLY4],approve:false});
 assert.ok(open.reviewItems.some(i=>i.id==='early-renew'));assert.equal(open.cells.AF,'CHECK');
});

test('IELTS keeps its scholarship with the Siblings money in every period, and has a 3% early-renewal offer',()=>{
 const course='IELTS - New Price 2026 - Layer 1',base='IELTS - Học bổng ghi danh';
 for(const date of ['2026-05-10','2026-07-10','2026-09-20','2026-10-03','2026-11-10'])for(const pkg of ['6 months','12 months']){
  const {row,plain,money,checks}=extra({date,pkg,course,base,offers:[SIB_CASH]});
  assert.ok(plain.cells.N>1000000);assert.equal(money,1000000,date+pkg);assert.deepEqual(checks,[],date+pkg);assert.equal(row.cells.Q,row.cells.M-row.cells.N);
 }
 // Row 28: 3% of the price after the course scholarship; referral money last.
 const early=extra({date:'2026-05-10',pkg:'6 months',course,base:'IELTS - Học bổng tái phí',type:'Renew',offers:['IELTS - Early Renew']});
 assert.equal(early.money,Math.round((36480000-8025000)*.03));assert.deepEqual(early.checks,[]);
});

test('24- and 18-month split packages ended on 31/08/2026: the price stays visible and the Contract is CHECK',()=>{
 const quote=(date,pkg)=>priceFor({policy},{H:'ATLS - New Price 2026 - Layer 1',I:'4 hrs/week',J:pkg,D:parseDate(date),L:'0'},{group:'ATLS',contractType:'New'});
 for(const pkg of ['12 months siblings','9 months siblings']){
  assert.equal(quote('2026-08-31',pkg).issue,null,pkg);
  for(const date of ['2026-09-01','2026-09-30','2026-10-03','2026-11-10']){const r=quote(date,pkg);assert.match(r.issue,/^CHECK - GÓI CHIA ĐÔI .*31\/08\/2026/,date+pkg);assert.ok(r.gross>0&&r.discount>0,date+pkg);}
 }
 for(const date of ['2026-09-20','2026-10-03','2026-11-10'])assert.equal(quote(date,'18 months siblings').issue,null);
});

test('the new workbooks and the October tuition table are in the policy sources without any student data',()=>{
 for(const file of ['2026 Price & Promotion - update 01.09.26.xlsx','2026 Price & Promotion - update 01.11.26.xlsx','Học phí tháng 10_2026.xlsx']){
  const source=policy.priceEvidence.sources.find(s=>s.file===file);assert.ok(source,file);assert.match(source.sha256,/^[a-f0-9]{64}$/);
 }
 for(const [id,from,to]of [['ref-base','2026-03-01','2026-06-14'],['ref-jun-aug','2026-06-15','2026-08-31'],['ref-sep','2026-09-01','2026-09-16'],['ref-q4','2026-10-01','2026-12-31'],['early-renew','2026-05-25','2026-10-05']]){
  const program=policy.programs.find(p=>p.id===id);assert.deepEqual([program?.from,program?.to,program?.state],[from,to,'confirmed'],id);assert.ok(program.refs.length,id);
 }
 const rows=buildPriceCatalogue(policy).filter(r=>['base','october'].includes(r.regime)&&r.id.startsWith('ATLS|'));
 assert.equal(rows.length,96);assert.ok(rows.every(r=>r.refs.some(ref=>/Price & Promotion - update (?:01\.09|10\.10)\.26/.test(ref.file)&&ref.cell)));
 assert.ok(!/HN\d{8,}|HCM\d{8,}/.test(JSON.stringify(policy)));
});

test('a label selects one dated referral programme',()=>{
 for(const [date,id]of [['2026-05-10','ref-base'],['2026-07-10','ref-jun-aug'],['2026-08-31','ref-jun-aug'],['2026-09-10','ref-sep'],['2026-10-03','ref-q4'],['2026-11-10','ref-q4'],['2027-02-01','ref-2027']])for(const label of ['Referral - Tặng 1 tháng',REF_CASH,SIB_CASH,JUNE])
  assert.deepEqual(matchingPrograms(label,policy.programs,parseDate(date)).map(p=>p.id),[id],date+label);
 for(const label of [REF_CASH,SIB_CASH])assert.equal(discountPolicyMatch(label,parseDate('2026-07-10')).kind,'sibling-cash');
 assert.equal(discountPolicyMatch(EARLY4,parseDate('2026-08-10')).kind,'renew-cash');
});
