// Add-on benefits by Contract date and package: Referral / Sibling New and
// early renewal. The base price and its discount stay in price-resolver.mjs.
//
// Sources, 2026 Price & Promotion:
//  - 01/03–14/06  update 25.05.26, "2026 ATLS Price" row 48 and C19
//  - 15/06–31/08  update 01.09.26, "ReferralSibling 14.6 - 31.8" rows 6–12
//  - 01/09–16/09  update 01.09.26, "ReferralSibling 1.9.2026 - 16.9" rows 6–10
//  - 01/10–05/10  update 10.10.26, "Thông tin khác" rows 45–51 and 70
//  - from 06/10   update 29.12.26, "Big bang promotion 6.10 - 31.12" rows 25, 93–101
//  - IELTS        update 29.12.26, "IELTS Price & Promotion" rows 28–31
//  - early renewal: 25.05.26 row 27; 24.07.26 C28/C44; 01.09.26 C28/C46, B68
const serial=value=>(Date.parse(value+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000;
const day=date=>typeof date==='number'&&Number.isFinite(date);
const within=(date,from,to)=>day(date)&&date>=serial(from)&&date<serial(to)+1;

// period: the key discountPolicyMatch() reports; programId: policy-register.
const REFERRAL_PERIODS=[
 {period:'ref-base',programId:'ref-base',from:'2026-03-01',to:'2026-06-14',term:'01/03–14/06/2026'},
 {period:'ref-jun-aug',programId:'ref-jun-aug',from:'2026-06-15',to:'2026-08-31',term:'15/06–31/08/2026'},
 {period:'ref-sep',programId:'ref-sep',from:'2026-09-01',to:'2026-09-16',term:'01–16/09/2026'},
 // No referral table covers these days. The label stays readable; the
 // benefit is unknown, never zero and never a neighbouring period's amount.
 {period:'ref-gap',programId:null,from:'2026-09-17',to:'2026-09-30',term:'17–30/09/2026'},
 {period:'october',programId:'ref-q4',from:'2026-10-01',to:'2026-10-05',term:'01–05/10/2026'},
 {period:'q4',programId:'ref-q4',from:'2026-10-06',to:'2026-12-31',term:'Q4'},
 {period:'y2027',programId:'ref-2027',from:'2027-01-01',to:'2027-12-31',term:'2027'}
];
export const referralPeriod=date=>REFERRAL_PERIODS.find(p=>within(date,p.from,p.to))??null;

const isSplit=pricing=>/ SPLIT$/.test(String(pricing?.pkg));
const LONG='gói dài/chia đôi cần đối chiếu chính sách, không tự đổi sang tiền giảm.';

// What the New student receives. type: cash {amount} | months {months} |
// weeks {weeks} | none | unknown; reason explains none / unknown.
export function referralBenefit(pricing,date){
 const found=referralPeriod(date),term=found?.term??'';
 if(!pricing||!found)return {type:'none',term,reason:null};
 const amount=pricing.layer===3?800000:1000000,pkg=Number(pricing.pkg),split=isSplit(pricing),group=pricing.identity?.group;
 const cash={type:'cash',term,amount},none=reason=>({type:'none',term,reason});
 if(group==='IELTS'&&!pricing.override)return found.period==='ref-sep'?{type:'weeks',term,weeks:2}:cash;
 if(pricing.override||['q4','y2027'].includes(found.period)){
  // These schedules carry their own months and split weeks.
  if(pricing.referralWeeks>0)return {type:'weeks',term,weeks:pricing.referralWeeks};
  if([3,6,9].includes(pkg))return cash;
  if(pricing.referral>0)return {type:'months',term,months:pricing.referral};
  return none(null);
 }
 if(!['standard','ahp','split'].includes(pricing.identity?.variant))return {type:'unknown',term,reason:'chưa có mức cho loại gói này; cần căn cứ riêng.'};
 if(found.period==='ref-base'){
  if(split)return none('gói chia đôi không giảm thêm cho học viên New (mục 3.3).');
  if([24,36].includes(pkg))return none('Học bổng Đồng hành 24 / 36 tháng không cộng Referral/Sibling trước 15/06/2026.');
  return pkg>=6?cash:none('chỉ áp dụng gói từ 6 tháng.');
 }
 if(found.period==='ref-jun-aug'){
  if(split||[3,4].includes(pkg))return cash;
  return pkg>=6?{type:'months',term,months:1}:none('chỉ áp dụng gói từ 3 tháng.');
 }
 if(found.period==='ref-sep'){
  if(pricing.regime==='september')return none('Big Bang Sep là ưu đãi cao nhất, học viên New không nhận thêm.');
  return [3,6,9].includes(pkg)?{type:'weeks',term,weeks:2}:{type:'unknown',term,reason:'bảng 01–16/09 chỉ ghi gói 3 / 6 / 9 tháng và gói Big Bang; gói này cần căn cứ riêng.'};
 }
 if(found.period==='ref-gap')return {type:'unknown',term,reason:'chưa có bảng Referral/Sibling cho kỳ này; cần căn cứ duyệt riêng.'};
 if(split)return none('gói chia đôi không giảm thêm cho học viên New trước 06/10/2026.');
 return [3,6,9].includes(pkg)?cash:pkg>=12?{type:'months',term,months:1}:none('chỉ áp dụng gói 3 / 6 / 9 tháng và từ 12 tháng.');
}
// Message when a fixed referral amount is on a package that gets no money.
export function fixedReferralIssue(benefit){
 if(['Q4','2027'].includes(benefit.term))return 'rule gói 3/6/9 tháng; '+LONG;
 if(benefit.type==='months')return `gói này được tặng ${benefit.months} tháng, không giảm tiền.`;
 if(benefit.type==='weeks')return `gói này được tặng ${benefit.weeks} tuần, không giảm tiền.`;
 return benefit.reason??LONG;
}

// Packages whose scholarship is a percentage; the others deduct fixed money.
const PERCENT={base:[24,36,'24 SPLIT','36 SPLIT'],october:[12,18,24,36]};
// Early renewal money for a current student who pays in full two months
// before the expiry. amount is the real reduction of the net price.
export function earlyRenewal(pricing,date){
 const stated=pricing?.hours===3?750000:1000000,split=isSplit(pricing),pkg=pricing?.pkg,none=reason=>({stated,amount:0,reason});
 if(pricing?.identity?.group==='IELTS')return none('IELTS dùng ưu đãi Early Renew 3%.');
 if(!day(date)||date>=serial('2026-10-06'))return none('không cộng với Big Bang Q4 / giá 2027 (chỉ cộng trả thẳng, tháng tặng học viên hiện tại và Referral/Sibling).');
 if(pricing?.regime==='september')return none('không cộng với Big Bang Sep.');
 if(split&&!within(date,'2026-07-24','2026-08-31'))return none('gói chia đôi chỉ có ưu đãi này từ 24/07 đến 31/08/2026.');
 if(!split&&![6,9,12,18,24,36].includes(pkg))return none('chỉ áp dụng gói 6 / 9 / 12 / 18 / 24 / 36 tháng.');
 const money=split?stated/2:stated;
 if(date<serial('2026-07-24'))return {stated,amount:money,order:'after'};
 // "Trừ 1 triệu trước sau đó mới giảm %": the discount shrinks with it.
 const percent=PERCENT[pricing.phase]?.includes(pkg),rate=percent&&pricing.gross>0?pricing.discount/pricing.gross:0;
 return {stated,amount:Math.round(money*(1-rate)),order:'before'};
}
