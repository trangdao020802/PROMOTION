import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {policyData} from '../scripts/policy-data.mjs';
import {priceFor} from '../src/core/price-resolver.mjs';
import {buildPriceCatalogue,policyRuleCatalogue} from '../src/core/price-catalog.mjs';
import {discountPolicyMatch,matchingPrograms} from '../src/core/promotions.mjs';
import {dateSerial} from '../src/core/verification.mjs';
import {parseDate} from '../src/core/source-parser.mjs';
import {buildModel} from '../src/local/model.mjs';
import {AuditEngine} from '../src/local/calculation.mjs';

// Sheet "New price from 1st Jan 2027" of 2026 Price & Promotion - update 29.12.26.xlsx.
const snapshot=JSON.parse(fs.readFileSync(new URL('../reference/policy-snapshots/price-2027.json',import.meta.url),'utf8'));
const policy=policyData();
const cell=Object.fromEntries(snapshot.rows.flatMap(row=>row.c.map(c=>[c.a,c.v])));
const tables={4:{head:32,monthly:33,gross:34,terms:35,discount:36,net:37,straight:39,loyalty:42},3:{head:49,monthly:50,gross:51,terms:52,discount:53,net:54,straight:56,loyalty:59}};
const layers={1:'CDEFG',2:'IJKLM',3:'OPQRS'};

// Expected values are read from the sheet cells, independently of the rows.
function expected(layer,hours,months){
 const t=tables[hours],index=[36,24,18,12,9,6,3].indexOf(months),col=layers[layer][Math.min(index,4)],short=index>=4;
 const monthly=cell[col+t.monthly],gross=monthly*months;
 if(short){
  assert.equal(cell[col+t.head],'9/6/3 tháng');assert.equal(cell[col+t.terms],'Trả thẳng');assert.equal(cell[col+t.discount],'Không áp dụng');
  return {monthly,gross,discount:0,net:gross,maxTerms:0,straight:0,loyalty:0};
 }
 assert.equal(cell[col+t.head],months);assert.equal(cell[col+t.gross],gross);
 const rate=cell[col+t.discount],discount=rate<1?Math.round(gross*rate):rate;
 assert.equal(gross-discount,cell[col+t.net],`${layer}|${hours}|${months} net in the sheet`);
 return {monthly,gross,discount,net:gross-discount,maxTerms:cell[col+t.terms],straight:cell[col+t.straight],loyalty:cell[col+t.loyalty]};
}
const quote=(course,hours,pkg,date,contractType='New')=>priceFor({policy},{H:course,I:hours+' hrs/week',J:pkg,D:dateSerial(date),L:'0'},{group:'ATLS',contractType});

test('2027 prices agree with every cell of the 2027 sheet for 2026 and 2027 course names',()=>{
 assert.match(cell.B23,/1\/1\/2027/);
 let checked=0;
 for(const year of [2026,2027])for(const layer of [1,2,3])for(const hours of [3,4])for(const months of [36,24,18,12,9,6,3])for(const type of ['New','Renew']){
  const label=`${year} · Layer ${layer} · ${hours} giờ · ${months} tháng · ${type}`;
  const r=quote(`ATLS - New Price ${year} - Layer ${layer}`,hours,months+' months','2027-01-15',type);
  assert.equal(r.issue,null,label);
  assert.equal(r.phase,'y2027',label);
  const e=expected(layer,hours,months);
  assert.deepEqual([r.monthly,r.gross,r.discount,r.net,r.maxTerms,r.straight,r.loyalty],[e.monthly,e.gross,e.discount,e.net,e.maxTerms,e.straight,e.loyalty],label);
  assert.ok(r.refs.some(ref=>ref.file===snapshot.source.file&&ref.sheet===snapshot.source.sheet),label+' source');
  checked++;
 }
 assert.equal(checked,168);
});

test('the 2027 schedule starts on 01/01/2027 and leaves December 2026 on Q4',()=>{
 const dec=quote('ATLS - New Price 2026 - Layer 1',4,'36 months','2026-12-31'),jan=quote('ATLS - New Price 2026 - Layer 1',4,'36 months','2027-01-01');
 assert.deepEqual([dec.phase,dec.discount,dec.net],['q4',46440000,108360000]);
 assert.deepEqual([jan.phase,jan.discount,jan.net],['y2027',35604000,119196000]);
 // A 2027 course name has no price before the 2027 schedule.
 assert.equal(quote('ATLS - New Price 2027 - Layer 1',4,'36 months','2026-12-31').gross,null);
});

test('a 2027 split package gives each child 23% of the 36-month price × 18 months',()=>{
 // B25 still carries the Q4 wording (30%); the confirmed rate is the
 // 36-month 'Có trả góp' discount of the 2027 table (C36 / C53).
 assert.match(cell.B25,/30%/);assert.match(cell.B25,/tặng 2 tuần/);
 let checked=0;
 for(const year of [2026,2027])for(const layer of [1,2,3])for(const hours of [3,4])for(const pkg of ['18 months siblings','36 months (chia đôi)']){
  const t=tables[hours],col=layers[layer][0],monthly=cell[col+t.monthly],gross=monthly*18,discount=Math.round(gross*cell[col+t.discount]);
  assert.equal(cell[col+t.discount],.23);
  const r=quote(`ATLS - New Price ${year} - Layer ${layer}`,hours,pkg,'2027-01-15'),label=`${year} · Layer ${layer} · ${hours} giờ · ${pkg}`;
  assert.equal(r.issue,null,label);
  assert.deepEqual([r.pkg,r.months,r.monthly,r.gross,r.discount,r.net,r.maxTerms,r.straight,r.straightWeeks,r.loyalty],['36 SPLIT',18,monthly,gross,discount,gross-discount,cell[col+t.terms],0,2,2],label);
  assert.ok(r.refs.some(ref=>ref.cell==='B25'),label+' B25');
  checked++;
 }
 assert.equal(checked,24);
 assert.deepEqual([quote('ATLS - New Price 2026 - Layer 1',4,'18 months siblings','2027-01-15').net,quote('ATLS - New Price 2026 - Layer 1',3,'18 months siblings','2027-01-15').net],[59598000,44698500]);
 // Other split packages are not in the 2027 sheet.
 assert.match(quote('ATLS - New Price 2026 - Layer 1',4,'24 months siblings','2027-01-15').issue,/^CHECK - GÓI CHIA ĐÔI 2027/);
});

test('2027 offer labels use the 2027 rules; 2026 programme names never do',()=>{
 const jan=dateSerial('2027-01-15');
 for(const [label,kind,ruleKey] of [
  ['2027 - Promotion Discount - 36 months','cash','PRICE27_CASH'],
  ['Promotion Discount - 24 months','cash','PRICE27_CASH'],
  ['Ưu đãi 2027 - 18 tháng','cash','PRICE27_CASH'],
  ['Tặng Tháng (TRẢ THẲNG)','straight','PRICE27_STRAIGHT'],
  ['2027 Promotion - Tặng 4 tháng loyalty','months','PRICE27_LOYALTY']]){
  const m=discountPolicyMatch(label,jan);
  assert.deepEqual([m.period,m.kind,m.ruleKey,m.issues],['y2027',kind,ruleKey,[]],label);
  assert.deepEqual(matchingPrograms(label,policy.programs,jan).map(p=>p.id),['price-2027'],label);
 }
 for(const label of ['2026 October - Promotion Discount - 36 months - From 06/10','Sep/Oct 2026 - Tặng Tháng (TRẢ THẲNG) - All layer','Big Bang Sep 2026 - Giảm Tiền - Layer 1 - 36 months - 4hrs/week'])
  assert.notEqual(discountPolicyMatch(label,jan).period,'y2027',label);
 assert.match(discountPolicyMatch('2027 - Promotion Discount - 36 months',dateSerial('2026-12-20')).issues[0],/ƯU ĐÃI 2027 NGOÀI THỜI KỲ/);
 // A label without a year in 2026 keeps its 2026 meaning.
 assert.notEqual(discountPolicyMatch('Promotion Discount - 24 months',dateSerial('2026-12-20')).period,'y2027');
});

function contract({layer=1,hours=4,pkg=36,date='2027-01-15',type='New',offer=''}){
 const day=parseDate(date);
 const c={B:'CENTER KIỂM THỬ',C:'QA1',D:'QA2701-PAY-001',E:'QA2701-CT-001',R:'QA-2027',S:'DỮ LIỆU GIẢ',O:day,P:'QA001',I:'Paid',F:'Payment',G:type,X:'ATLS',Z:`ATLS - New Price 2026 - Layer ${layer}`,AA:`${hours} hrs/week`,AB:typeof pkg==='number'?`${pkg} months`:pkg,AQ:offer,AH:'Online Payments',AJ:'',AC:0,AD:0,AE:0,AF:0,AG:0},row={sourceKey:'p',sourceRow:2,cells:c};
 const bundle={kind:'source-bundle-v1',scope:{from:date,to:date,center:''},cutoff:day,records:[row],cash:[row],transfers:[],
  exports:[{sourceKey:'e',sourceRow:2,ct:c.E,student:c.R,target:0,paid:0,courseFee:c.Z,hoursPerWeek:c.AA,package:c.AB,totalHours:0,contractType:type,center:c.C}],
  sources:['payment','export','transfer'].map((role,fileIndex)=>({key:['p','e','t'][fileIndex],role,fileIndex,fileName:role+'.csv',sheetName:'CSV',headerRow:1,rowCount:1}))};
 return new AuditEngine(buildModel(bundle,policy)).calculate({id:'CT::'+c.E}).cells;
}

test('a 2027 Contract computes Course fee, Discount and Total fee from the 2027 schedule',()=>{
 const cash=contract({offer:'2027 - Promotion Discount - 36 months'});
 assert.deepEqual([cash.M,cash.N,cash.Q,cash.AL,cash.AO,cash.BO],[154800000,35604000,119196000,'PRICE27_CASH','PRICE2027','OK']);
 const kindergarten=contract({layer:2,hours:3,pkg:18,offer:'2027 - Promotion Discount - 18 months'});
 assert.deepEqual([kindergarten.M,kindergarten.N,kindergarten.Q],[54000000,7500000,46500000]);
 const split=contract({pkg:'18 months siblings',offer:'2027 - Promotion Discount - 36/36 siblings'});
 assert.deepEqual([split.M,split.N,split.Q,split.AL,split.BO],[77400000,17802000,59598000,'PRICE27_CASH','OK']);
 const short=contract({pkg:9,offer:''});
 assert.deepEqual([short.M,short.N,short.Q],[43200000,0,43200000]);
 // Q4 ended on 31/12/2026: its label on a 2027 Contract is flagged.
 assert.equal(contract({offer:'2026 October - Promotion Discount - 36 months - From 06/10'}).BO,'CHECK - NGOÀI THỜI KỲ DISCOUNT');
 // December 2026 stays on Q4.
 const december=contract({date:'2026-12-20',offer:'2026 October - Promotion Discount - 36 months - From 06/10'});
 assert.deepEqual([december.N,december.Q,december.BO],[46440000,108360000,'OK']);
});

test('the 2027 schedule is in the price table, RULE, programmes and source manifest',()=>{
 // The ATLS/AGLS sheet; IELTS, VTDH, trial and 1-2 month rows are in
 // price-2027-special.test.mjs.
 const atls=row=>row.regime==='y2027'&&['standard','split'].includes(row.variant)&&![1,2].includes(row.packageKey);
 const catalogue=buildPriceCatalogue(policy),rows=catalogue.filter(atls);
 assert.equal(rows.length,96);
 assert.ok(rows.every(row=>row.status==='ready'&&row.regimeLabel==='Học phí từ 01/01/2027'&&row.from==='2027-01-01'));
 assert.equal(new Set(rows.map(row=>row.pricingKey)).size,96);
 assert.equal(policyRuleCatalogue(policy,catalogue).filter(atls).length,96);
 const program=policy.programs.find(item=>item.id==='price-2027');
 assert.deepEqual([program.title,program.from],['Học phí từ 01/01/2027','2027-01-01']);
 const source=policy.priceEvidence.sources.find(item=>item.file===snapshot.source.file);
 assert.equal(source.sha256,snapshot.source.sha256);
 assert.ok(source.sheets.includes(snapshot.source.sheet));
});
