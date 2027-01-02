import {courseHourTotals,courseHoursExplanation} from '../core/course-hours.mjs';
import {ContractEngine,packageKey} from '../core/contracts.mjs';
import {financialResult} from '../core/reconcile.mjs';
import {discountPolicyMatch,discountPolicyCheck,discountOffers,promotionResult,RENEWAL_WEEK_REVIEW} from '../core/promotions.mjs';
import {referralBenefit,fixedReferralIssue,earlyRenewal} from '../core/addon-schedule.mjs';
import {voucherCode,customVoucherIssue,withVoucherRegistry,voucherCenterApplies,voucherForStudent} from '../core/vouchers.mjs';
import {dateSerial,fullPaymentDay} from '../core/verification.mjs';
import {reviewAccepted,applyReviews,manualCheckKey} from '../core/reviews.mjs';
import {toleranceFor,auditPolicyChecks,auditPackageKey,voucherBasisFor} from '../core/audit-policy.mjs';
import {priceFor} from '../core/price-resolver.mjs';
export {priceFor} from '../core/price-resolver.mjs';
import {offerConsistencyChecks,voucherPolicyChecks} from '../core/policy-consistency.mjs';
import {priceText} from '../core/pricing-key.mjs';
import {voucherDetailURL} from '../core/hub-voucher.mjs';
import {legacyDiscountFor} from '../core/legacy-discount.mjs';
import {savedIndex,groupsById} from '../core/row-index.mjs';
import {calculateHubPolicy,hubPolicyRevision,roundHubMoney,policyVoucher} from '../core/hub-policy.mjs';
const own=(o,k)=>Object.hasOwn(o,k),number=x=>typeof x==='number'&&Number.isFinite(x);
const between=(d,a,b)=>number(d)&&d>=dateSerial(a)&&d<dateSerial(b)+1;
const difference=(a,b)=>number(a)&&number(b)?a-b:null;
const text=x=>String(x??'').trim();
const unique=a=>[...new Set(a.filter(x=>x!==null&&x!==undefined&&x!==''))];


class IndependentCalculator{
 constructor(data){this.data=data}
 calculate(record,patch={},options={}){
  const data=this.data,anchored=savedIndex(data.contractGroups,'anchor',g=>g.anchor.id).get(record.id),g=anchored.find(g=>g.rawRow===options.rawRow)||groupsById(data.contractGroups).get(data._calculating)[0],group=g||anchored[0];
  if(!group)throw Error('Không tìm thấy dòng CT tổng để tính.');
  const cells={...group.cells,...options.cells};for(const k of ['H','I','J','K','L'])if(own(patch,k))cells[k]=patch[k];
  const raw=data.grids.RAW_REPORT,rawRow=group.rawRow;
  const context={method:options.raw?.AH??raw['AH'+rawRow],term:options.raw?.AJ??group.raw.AJ??null,bank:raw['AI'+rawRow],contractType:group.raw?.G??raw['G'+rawRow],source:raw['T'+rawRow],fullStatus:raw['J'+rawRow],group:group.raw?.X??raw['X'+rawRow],voucherDescription:raw['AP'+rawRow]};
  const code=voucherCode(cells.K),hasDescription=!!text(context.voucherDescription)&&text(context.voucherDescription)!=='0',voucher=voucherForStudent(data.extensions.customVouchers,code,cells.F,cells.G);
  if(voucher){context.voucherType=voucher.type==='percent'?'PHẦN TRĂM':'SỐ TIỀN';context.voucherBasis=voucher.percentBasis??'policy-default';if(voucher.policyId&&voucher.policyId!=='case-specific'||voucher.percentBasis&&voucher.percentBasis!=='policy-default')context.voucherPolicyScope=JSON.stringify([voucher.policyId,voucher.percentBasis,voucher.type,voucher.amount,voucher.rate,voucher.startDate,voucher.endDate,voucher.center,voucher.approvalNote]);}
  context.hubPolicy=group.hubPolicy??null;
  const account=options.account||group.account;const pricing=priceFor(data,cells,context),label=text(cells.L);
  const hub=pricing?.hub?calculateHubPolicy(group.hubPolicy,cells,context,voucher):null,hubActive=hub&&!hub.error;
  context.hubRules=!!hubActive;
  const customOffer=pricing?.override&&discountOffers(label).length===1&&pricing.discountLabels?.some(s=>priceText(s)===priceText(label));
  const match=customOffer?{ruleKey:'UPDATED_POLICY',kind:'cash',issues:[],programIds:[],keys:[],period:null}:discountPolicyMatch(label,cells.D),checks=[];
  context.priceGroup=pricing?.identity&&['ATLS','AGLS','AHP'].includes(pricing.identity.group)?'ATLS':context.group;
  context.priceYear=pricing?.identity?.year;
  context.customPolicy=!!customOffer;
  context.policyRevision=(data.policy.policyRevision??'published')+(hubActive?'|'+hubPolicyRevision(group.hubPolicy):'');
  if(pricing?.issue?.startsWith('XÁC MINH'))checks.push(pricing.issue);
  if(pricing?.override&&pricing.conditions)checks.push('XÁC MINH - CHÍNH SÁCH CẬP NHẬT: '+pricing.conditions);
  if(pricing?.identity?.year===2024&&cells.D>=dateSerial('2026-03-01'))checks.push('XÁC MINH - GIÁ LỊCH SỬ 2024: xác minh đăng ký/chốt phí theo bản cũ trước khi giá 2026 có hiệu lực; không tự chuyển ưu đãi 2026 vào gói cũ.');
  const reviewed=id=>reviewAccepted(patch,id,{cells,context,reconciliation:account});
  cells.AJ=pricing?.hours??null;cells.AK=pricing?.pkg??packageKey(cells.J);cells.AO=pricing?.phase==='q4'?'BBQ426':pricing?.phase==='october'?'OCT_BASE':pricing?.phase==='y2027'?'PRICE2027':'BASE2026';
  cells.M=pricing?.gross??null;cells.N=pricing?.short?pricing.discount:label&&label!=='0'?null:number(pricing?.gross)?0:null;cells.O=0;cells.S=pricing?(/installment/i.test(text(context.method))?pricing.maxTerms:0):null;cells.BD=pricing?.issue?.startsWith('XÁC MINH')?'OK':pricing?.issue??(pricing?'OK':/VTDH|vững tin/i.test([cells.H,cells.J,cells.L].join(' '))?'CHECK - VTDH CÓ POLICY RIÊNG':'CHECK - CHƯA CÓ RULE / ĐỦ ĐẦU VÀO');
  cells.AL=label&&label!=='0'?match.ruleKey||'OTHER':'NONE';cells.BO=match.issues[0]||'OK';cells.CH='OK';
  let loyaltyMissing=false,straightMissing=false,referralPending='';const discountComponents=[],monthComponents=[],reviewDetails={};
  const awardMonths=(kind,months)=>{if(number(months)&&months>0)monthComponents.push({kind,months});};
  const regularOffers=discountOffers(label).filter(offer=>discountPolicyMatch(offer,cells.D).kind!=='weeks');
  const legacy=!hubActive&&regularOffers.length?legacyDiscountFor(pricing,regularOffers,context):null;
  if(hub?.error){cells.BO=hub.error;checks.push(hub.error);}
  if(hubActive){cells.N=hub.discount;cells.AL='HUB_POLICY';cells.BO='OK';discountComponents.push(...hub.components);checks.push(...hub.checks);}
  if(legacy){cells.N=legacy.amount;cells.AL=pricing.policyKey;checks.push(...legacy.checks);discountComponents.push(...legacy.components);}
  if(!hubActive&&!legacy&&label&&label!=='0'&&pricing&&!pricing.short){
   const terms=discountOffers(label),matches=terms.map(s=>customOffer?match:discountPolicyMatch(s,cells.D));
   // Add-on offers (referral, siblings, early renewal, gift weeks) do not hide
   // the package scholarship that the price row names.
   const baseTerms=terms.filter((term,i)=>!['sibling-cash','renew-cash','referral','weeks'].includes(matches[i].kind));
   const typedOffer=pricing.discountLabels?.length&&baseTerms.length>0&&baseTerms.every(offer=>pricing.discountLabels.some(known=>priceText(offer)===priceText(known)));
   const addon=referralBenefit(pricing,cells.D);
   const base=/học bổng (đồng hành|ghi danh)|new price 2026.*(đồng hành|ghi danh)/i.test(label)&&pricing.phase==='base'||typedOffer;
   const september=pricing.policyKey==='BBSEP26_CASH';
   const special=/Special (?:30%|Support)/i.test(label)&&between(cells.D,'2026-06-24','2026-12-31');
   const supported=terms.length<=4&&(typedOffer||matches.every((m,i)=>!!m.ruleKey||m.weekGift>0||/học bổng (đồng hành|ghi danh)|Special (?:30%|Support)|Big Bang Sep|Flash Sale/i.test(terms[i])));
   if(supported&&(base||september||special||matches.some(m=>m.ruleKey))){
    const cashOffer=base||september||special||matches.some(m=>m.kind==='cash');
    cells.N=special?Math.round(cells.M*.3):cashOffer?pricing.discount:0;
    cells.AL=special?'SPECIAL30':typedOffer?pricing.policyKey:base?'BASE2026':september?'BBSEP26_CASH':match.ruleKey||matches.find(m=>m.ruleKey)?.ruleKey||'OTHER';
    if(match.sharedSepOct&&pricing.phase==='base'&&match.kind==='straight')cells.AL='BBSEP26_STRAIGHT';
    if(match.sharedSepOct&&pricing.phase==='october'&&match.kind==='straight')cells.AL='OCT26_BASE';
    for(const [i,m]of matches.entries())if(!['sibling-cash','renew-cash'].includes(m.kind))discountComponents.push({label:terms[i],ruleKey:m.ruleKey,kind:m.kind,amount:m.ruleKey==='BBSEP26_STRAIGHT'?cells.N:['months','straight','weeks'].includes(m.kind)||m.weekGift>0?0:m.kind==='cash'?cells.N:null});
    const fixed=[...new Map(matches.filter(m=>m.kind==='sibling-cash').map(m=>[m.ruleKey,m])).values()];
    if(fixed.length>1){cells.N=null;checks.push('CHECK - NHIỀU MỨC GIẢM SIBLINGS TRONG CÙNG HỒ SƠ');}
    // Early renewal: two months before the expiry, paid in full (current only).
    const renewals=[...new Map(matches.filter(m=>m.kind==='renew-cash').map(m=>[m.ruleKey+(m.earlyAmount??''),m])).values()];
    let renewalLast=0;
    if(renewals.length){
     const m=renewals[0],ielts=pricing.identity?.group==='IELTS',early=earlyRenewal(pricing,cells.D);
     let amount=0;
     if(renewals.length>1||matches.some(m=>m.kind==='weeks'))checks.push('CHECK - TÁI PHÍ SỚM CHỈ ĐƯỢC CHỌN MỘT ƯU ĐÃI: tặng tuần hoặc giảm tiền.');
     if(/^new$/i.test(text(context.contractType)))checks.push('CHECK - TÁI PHÍ SỚM CHỈ DÀNH CHO HỌC VIÊN HIỆN TẠI');
     else if(m.earlyRate){
      if(!ielts)checks.push('CHECK - TÁI PHÍ SỚM: Early Renew 3% chỉ áp dụng khóa IELTS.');
      else if(number(cells.N))amount=Math.round((cells.M-cells.N)*m.earlyRate);
     }else if(early.reason)checks.push('CHECK - TÁI PHÍ SỚM: '+early.reason);
     else{
      amount=early.amount;
      if(m.earlyAmount!==early.stated&&m.earlyAmount!==early.stated/2||m.earlyHours&&m.earlyHours!==pricing.hours)checks.push('CHECK - SỐ TIỀN TÁI PHÍ SỚM KHÔNG ĐÚNG GIỜ/TUẦN: lớp 4 giờ giảm 1.000.000, lớp 3 giờ giảm 750.000.');
      if([24,36].includes(pricing.pkg)&&early.order==='after')checks.push('XÁC MINH - TÁI PHÍ SỚM: bản 25.05.26 cho gói 24 / 36 tháng ở dòng 27 nhưng ô C19 ghi Học bổng Đồng hành không cộng ưu đãi khác; cần căn cứ duyệt.');
     }
     if(number(cells.N)&&(m.earlyRate||early.order==='before'))cells.N+=amount;else renewalLast=amount;
     discountComponents.push({label:terms[matches.indexOf(m)],ruleKey:m.ruleKey,kind:m.kind,amount});
    }
    const siblingTerm=addon.term||'Q4';
    for(const m of fixed){
     const name=m.referralCash?'REFERRAL':'SIBLINGS';
     discountComponents.push({label:terms[matches.indexOf(m)],ruleKey:m.ruleKey,kind:m.kind,amount:m.fixedAmount});
     if(!/^new$/i.test(text(context.contractType)))checks.push(`CHECK - ${name} GIẢM TIỀN ${siblingTerm} DÀNH CHO HỌC VIÊN NEW`);
     if(m.fixedAmount!==(pricing.layer===3?800000:1000000))checks.push(`CHECK - SỐ TIỀN ${name} KHÔNG ĐÚNG LAYER`);
     if(m.period&&addon.type!=='cash')checks.push(`CHECK - ${name} GIẢM TIỀN ${siblingTerm}: `+fixedReferralIssue(addon));
     const v=patch.verification,proven=v?.siblingRelationship==='yes'&&text(v.partnerContract)&&text(v.partnerStudentId)&&v.evidenceIds?.length;
     if(!proven&&!reviewed('referral'))checks.push('XÁC MINH - REFERRAL/SIBLING: xác nhận học viên New, anh/chị/em đối ứng và thời điểm còn học/ngừng ≤120 ngày.');
    }
    if(special){cells.S=0;if(!/RGI|TPU|LNQ|LBB/i.test(text(cells.B)))checks.push('CHECK - NGOÀI 4 TRUNG TÂM');checks.push('XÁC MINH - HỌC BỔNG ĐẶC BIỆT: cần căn cứ cấp code đúng học viên/gói.');}
    if(/Flash Sale/i.test(label)){
     if(Math.floor(cells.D)!==dateSerial('2026-08-26'))checks.push('CHECK - NGOÀI NGÀY FLASH SALE');
     else if(number(cells.N))cells.N+=Math.round((cells.M-cells.N)*.1);
     checks.push('XÁC MINH - FLASH SALE: kiểm tra EPP, đặt cọc và thời hạn full.');
    }
    if(matches.some(m=>m.kind==='referral')){
     const v=patch.verification,proven=v?.siblingRelationship==='yes'&&text(v.partnerContract)&&text(v.partnerStudentId)&&v.evidenceIds?.length&&dateSerial(v.ownFullDate)!==null&&dateSerial(v.partnerFullDate)!==null;
     // Only a referral that is not a pure week gift may add money or months.
     const award=matches.some(m=>m.kind==='referral'&&!(m.weekGift>0)),approved=proven||reviewed('referral');
     if(!proven)checks.push('XÁC MINH - REFERRAL/SIBLING: bổ sung CT đối ứng, quan hệ, ngày full và minh chứng.');
     if(!/^new$/i.test(text(context.contractType)))checks.push('CHECK - REFERRAL CẦN NEW VÀ XÁC NHẬN');
     else if(addon.type==='weeks'){
      // Split package from 06/10 (B25), or a 3/6/9-month package 01–16/09.
      if(approved)monthComponents.push({kind:'referral',weeks:addon.weeks});
      else referralPending='Chưa duyệt Referral / Sibling để chốt '+addon.weeks+' tuần tặng.';
     }
     else if(award&&addon.type==='cash'){if(number(cells.N)&&approved&&!fixed.length)cells.N+=addon.amount;}
     else if(award&&addon.type==='months'){
      if(approved)awardMonths('referral',addon.months);
      else referralPending='Chưa duyệt Referral / Sibling để chốt '+addon.months+' tháng tặng.';
     }
     else if(addon.reason){
      checks.push(`CHECK - REFERRAL/SIBLING ${addon.term}: `+addon.reason);
      if(addon.type==='unknown')referralPending='Chưa có chính sách Referral / Sibling cho kỳ '+addon.term+'.';
     }
    }
    if(/On Top 5%/i.test(label)){
     const v=patch.verification,proven=v?.evidenceIds?.length&&number(v.priorFees)&&v.priorFees>100000000;
     if(pricing.phase==='q4')checks.push('CHECK - Q4 KHÔNG CÓ ON TOP 5%');
     else if((proven||reviewed('ontop'))&&number(cells.N))cells.N+=Math.round((cells.M-cells.N)*.05);
     if(!proven)checks.push('XÁC MINH - ON TOP 5%: chưa đủ lịch sử học phí trên 100 triệu và căn cứ.');
    }
    // Fixed sibling money is subtracted after progressive offers (Flash row 19).
    // Early renewal was "sau cùng" too in the 25.05 version.
    if(renewalLast&&number(cells.N))cells.N+=renewalLast;
    if(fixed.length===1&&number(cells.N))cells.N+=fixed[0].fixedAmount;
    if((pricing.phase==='q4'&&['BBQ426_CASH','BBQ426_LOYALTY'].includes(cells.AL)&&[18,24,36,'36 SPLIT'].includes(pricing.pkg)||pricing.phase==='y2027'&&['PRICE27_CASH','PRICE27_LOYALTY'].includes(cells.AL)&&pricing.loyalty>0||pricing.override&&typedOffer&&pricing.loyalty>0)&&!/^new$/i.test(text(context.contractType))){
     const v=patch.verification,customProof=pricing.override&&v?.evidenceIds?.length&&number(v.priorFees)&&v.priorFees>30000000&&number(v.stoppedDays)&&v.stoppedDays<=120;
     if(options.cells?.BB===0){}else if(customProof||reviewed('loyalty')||number(options.cells?.AR)&&options.cells.AR>30000000&&number(options.cells?.AS)&&options.cells.AS<=120)awardMonths('loyalty',pricing.loyalty||0);else {loyaltyMissing=true;if(pricing.override)checks.push('XÁC MINH - LOYALTY: cần lịch sử học phí trên 30 triệu và ngừng không quá 120 ngày cho chính sách cập nhật.');}
    }
    const sharedStraight=matches.some(m=>m.sharedSepOct&&m.kind==='straight');
    const straightMonths=sharedStraight&&pricing.regime==='base'?pricing.row?.M??0:pricing.straight||0;
    const straightWeeks=pricing.straightWeeks??0;
    const hasStraight=['BBQ426_CASH','BBQ426_LOYALTY','OCT26_BASE','BBQ426_STRAIGHT','PRICE27_CASH','PRICE27_LOYALTY','PRICE27_STRAIGHT'].includes(cells.AL)||september||typedOffer||matches.some(m=>m.kind==='straight');
    if(hasStraight&&(straightMonths>0||straightWeeks>0)&&!/installment/i.test(text(context.method))){
     if(text(context.method)&&fullPaymentDay(account)!==null){awardMonths('straight',straightMonths);if(straightWeeks>0)monthComponents.push({kind:'straight',weeks:straightWeeks});}
     else {straightMissing=true;checks.push('XÁC MINH - GIỜ TẶNG TRẢ THẲNG: cần phương thức thanh toán và ngày full từ chứng từ để chốt tháng tặng.');}
    }
   }else {cells.N=null;cells.BO='CHECK - DISCOUNT CHƯA CÓ RULE ĐẦY ĐỦ';checks.push(cells.BO);}
   if(!(match.sharedSepOct&&between(cells.D,'2026-09-01','2026-10-31'))&&(match.period==='september'&&pricing.phase!=='base'||match.period==='q4'&&pricing.phase!=='q4'||match.period==='y2027'&&pricing.phase!=='y2027'||match.period==='october'&&!['q4','october'].includes(pricing.phase))){cells.BO='CHECK - NGOÀI THỜI KỲ DISCOUNT';checks.push(cells.BO)}
  }
  if(cells.BD!=='OK')checks.push(cells.BD);
  const offerChecks=legacy?[]:offerConsistencyChecks(cells,context,pricing);
  const identityIssues=offerChecks.filter(message=>/^CHECK - (?:LAYER TRONG|GIỜ TRONG|GÓI TRONG|LOẠI GÓI TRONG|GÓI VTDH TRONG|ƯU ĐÃI GÓI DÀI 2027)/.test(message));
  const ambiguousCash=!hubActive&&!legacy&&!customOffer?[...offerChecks,...match.issues].filter(message=>/^CHECK - (?:NHIỀU ƯU ĐÃI GIẢM NỀN|KEY DISCOUNT MÂU THUẪN|QUÁ 4 ƯU ĐÃI)/.test(message)):[];
  const invalidCash=[...identityIssues,...ambiguousCash];
  if(invalidCash.length){cells.N=null;cells.BO=invalidCash[0];for(const part of discountComponents)part.amount=null;}
  const discountPending=!label&&(group.hubOfferPending?.discount||number(cells.U)&&cells.U>0);
  if(discountPending){cells.N=null;cells.BO='CHECK - CHƯA ĐỌC ĐỦ DISCOUNT APPLY TỪ CT TỔNG';checks.push(cells.BO);}
  const giftcodePending=!code&&(hasDescription||group.hubOfferPending?.giftcode||number(cells.V)&&cells.V>0);
  cells.CI=code||giftcodePending?'CHECK - GIFTCODE CHƯA ĐƯỢC DUYỆT / ĐỦ HỒ SƠ':'NO GIFTCODE';
  if(giftcodePending)cells.O=null;
  if(code){
   cells.O=null;let issue=voucher?customVoucherIssue(voucher,cells.F):cells.CI;
   const pending=issue==='CHECK - VOUCHER MỚI CHƯA ĐƯỢC DUYỆT / KHÔNG ÁP DỤNG'&&voucher.status==='PENDING'&&voucherDetailURL(voucher.hubUrl)&&voucher.hubCheckedAt&&['ACTIVE','CLOSED'].includes(voucher.hubStatus)?customVoucherIssue({...voucher,status:'APPROVED'},cells.F)===null:false;
   const approvalIssue=pending?issue:null;if(pending)issue=null;
   if(!issue&&(!between(cells.D,voucher.startDate,voucher.endDate)))issue='CHECK - GIFTCODE NGOÀI NGÀY HIỆU LỰC';
   if(!issue&&!voucherCenterApplies(voucher.center,cells.B))issue=`CHECK - GIFTCODE SAI CENTER (voucher: ${voucher.center}; hồ sơ: ${cells.B??'chưa có'})`;
   if(!issue&&(voucher.type==='amount'||number(cells.M)&&number(cells.N))){
    const basis=voucher.percentBasis&&voucher.percentBasis!=='policy-default'?voucher.percentBasis:voucherBasisFor(data,cells.D);
    const base=basis==='gross'?cells.M:cells.M-cells.N,viaHub=hubActive&&number(hub.giftcode)&&(!voucher.percentBasis||voucher.percentBasis==='policy-default');let amount=viaHub?hub.giftcode:voucher.type==='percent'?Math.round(base*voucher.rate):voucher.amount;
    if(voucher.type==='percent'&&!viaHub){if(!hubActive&&number(voucher.minimum))amount=Math.max(amount,voucher.minimum);const maximum=voucher.maximum??policyVoucher(group.hubPolicy,code)?.maximum;if(maximum>0)amount=Math.min(amount,maximum);if(hubActive)amount=roundHubMoney(Math.floor(amount));}
    if(hubActive&&voucher.minimum>0)checks.push('XÁC MINH - HUB MINIMUM VOUCHER: xác nhận điều kiện số tiền tối thiểu của mã; không tự coi là sàn tiền giảm.');
    if(!number(amount)||amount<0)issue='CHECK - GIFTCODE SAI GIÁ TRỊ';else {cells.O=amount;cells.CI='OK'}
   }else if(!issue)issue='CHECK - CHƯA CÓ CƠ SỞ TÍNH GIFTCODE';
   if(issue)cells.CI=issue;else if(approvalIssue)cells.CI=approvalIssue;
  }
  checks.push(...offerChecks,...voucherPolicyChecks({cells,context,pricing,patch,account,voucher}));
  if(number(cells.M)&&number(cells.N)&&number(cells.O)&&cells.N+cells.O>cells.M)checks.push('CHECK - TỔNG DISCOUNT VÀ GIFTCODE VƯỢT GIÁ GỐC: kiểm tra trùng học bổng hoặc sai cơ sở %.');
  cells.P=number(account.transferIn)?account.transferIn:0;
  cells.Q=number(cells.M)&&number(cells.N)&&number(cells.O)?Math.max(0,cells.M-cells.N-cells.O):null;
  const hoursPending=[...invalidCash,...offerChecks.filter(message=>/^CHECK - SỐ (?:THÁNG TẶNG|TUẦN TẶNG REFERRAL) KHÁC RULE/.test(message))];
  const weekOffers=discountOffers(label).map(label=>({label,...discountPolicyMatch(label,cells.D)})).filter(m=>m.kind==='weeks');
  if(weekOffers.length){
   // Keep the existing manual-policy id/scope so an approval already saved for
   // this exact CT/student/input context drives the calculation on reload.
   const message=RENEWAL_WEEK_REVIEW,id=manualCheckKey(message);
   checks.push(message);
   const quantities=unique(weekOffers.map(m=>m.addonWeeks)),weeks=quantities[0];
   const current=/^(?:renew|current|renewal)$/i.test(text(context.contractType));
   const valid=quantities.length===1&&current&&context.priceGroup==='ATLS'&&[3,4].includes(pricing?.hours);
   reviewDetails[id]=[
    ...weekOffers.map(m=>m.label),
    'Xác nhận đúng học viên tái phí, ngày hết phí, ngày đóng đủ, kỳ áp dụng và quyền cộng với ưu đãi khác; trường hợp ngoài chính sách chung cần căn cứ duyệt riêng.',
    quantities.length===1?`${weeks} tuần tặng × ${pricing?.hours??'Hour/week'} giờ/tuần; không giảm thêm tiền và không quy thành tháng.`:'Có nhiều số tuần tặng khác nhau; sửa Discount apply trước khi tính.',
    ...(!current?['Ưu đãi tái phí cần Contract type Renew / Current.']:[])
   ];
   if(quantities.length!==1)checks.push('CHECK - SỐ TUẦN TẶNG TÁI PHÍ MÂU THUẪN');
   if(!current)checks.push('CHECK - TẶNG TUẦN TÁI PHÍ: học viên New hoặc chưa xác định Renew / Current, chưa đủ điều kiện.');
   if(!valid||!reviewed(id))hoursPending.push('Chưa chốt điều kiện học bổng tái phí tặng tuần; đối chiếu căn cứ và tích Học bổng tái phí · Tặng tuần.');
   else if(!hubActive)monthComponents.push({kind:'renewal-week',weeks});
  }
  if(discountPending)hoursPending.push('Chưa đọc đủ chương trình Discount apply và tháng tặng của CT tổng.');
  if(!hubActive&&!legacy&&!customOffer&&discountOffers(label).some(offer=>{const item=discountPolicyMatch(offer,cells.D);return ['straight','months','referral'].includes(item.kind)&&(!item.ruleKey||item.issues.length);}))hoursPending.push('Nhãn tháng tặng chưa khớp quy tắc được xác minh.');
  if(loyaltyMissing)hoursPending.push('Chưa chốt điều kiện tháng loyalty.');
  if(referralPending)hoursPending.push(referralPending);
  if(straightMissing)hoursPending.push('Chưa xác minh trả thẳng và ngày đóng đủ.');
  if(/SPLIT$/.test(String(pricing?.pkg))&&options.cells?.AT!=='YES'&&!reviewed('sibling')){hoursPending.push('Chưa đủ điều kiện gói sibling chia đôi.');checks.push('XÁC MINH - SIBLING: đối chiếu hai CT, hai học viên, quan hệ và ngày full cùng ngày.');}
  const courseHours=hubActive?{unit:pricing.unit,baseWeeks:pricing.weeks,weeklyHours:pricing.hours,baseMonths:pricing.months,factor:null,baseHours:hub.baseHours,bonusMonths:hub.giftMonths,bonusWeeks:hub.giftWeeks,extraHours:hoursPending.length?null:hub.extraHours,totalHours:hoursPending.length?null:hub.totalHours,components:hub.components.filter(c=>['months','weeks'].includes(c.kind)),pending:hoursPending}:courseHourTotals(pricing,monthComponents,data.policy.hourFactor,hoursPending);
  cells.extraHours=courseHours.extraHours;cells.R=courseHours.totalHours;
  cells.W=number(account.net)?account.net:null;cells.Y=group.raw.AJ??null;
  const actualTerm=typeof cells.Y==='number'?cells.Y:/^\d+(?:\.\d+)?/.test(text(cells.Y))?parseFloat(cells.Y):null;
  if(!text(context.method))cells.AE='CHECK - THIẾU PHƯƠNG THỨC';
  else if(!/installment/i.test(text(context.method)))cells.AE=text(cells.Y)&&actualTerm!==0?'CHECK - KỲ TRẢ THẲNG':'OK';
  else if(!number(actualTerm))cells.AE='CHECK - THIẾU KỲ TRẢ GÓP';
  else if(actualTerm<=0||!Number.isInteger(actualTerm))cells.AE='CHECK - SAI KỲ TRẢ GÓP';
  else if(!number(cells.S))cells.AE='CHECK - CHƯA CÓ GIỚI HẠN KỲ';
  else if(cells.S===0)cells.AE='CHECK - KHÔNG ÁP DỤNG TRẢ GÓP';
  else if(actualTerm>cells.S)cells.AE=patch.approved===true?'OK':'CHECK - VƯỢT KỲ';else cells.AE='OK';
  cells.AG=patch.approved===true?'APPROVED':'';
  cells.Z=difference(cells.T,cells.M);cells.AA=difference(cells.U,cells.N);cells.AB=difference(cells.V,cells.O);cells.AC=difference(cells.W,cells.Q);cells.AD=difference(cells.X,cells.R);
  const tolerance=toleranceFor(data,cells.D),reconciliation={...account,...financialResult(account,cells,tolerance.money)};
  checks.push(...auditPolicyChecks(data,cells,context,account,group.receipts));
  const native=promotionResult(cells,context,account,data.extensions.catalogue.programs);
  const promotion={...native,checks:unique([...native.checks,...checks]),blocking:false,status:'OK'};
  promotion.blocking=promotion.checks.length>0;promotion.status=promotion.checks.some(c=>c.startsWith('CHECK'))?'CHECK - ĐIỀU KIỆN / THỜI HẠN':promotion.blocking?'XÁC MINH - ĐIỀU KIỆN ÁP DỤNG':'OK';
  cells.ctCheck=reconciliation.status;cells.promoCheck=promotion.status;cells.contractTotal=account.ct||'';cells.ctNet=account.ct?account.net:null;
  const complete=['Z','AA','AB','AC','AD'].every(k=>number(cells[k])&&Math.abs(cells[k])<=1);
  cells.AF=complete&&cells.AE==='OK'&&cells.BD==='OK'&&cells.BO==='OK'&&['OK','NO GIFTCODE'].includes(cells.CI)&&!promotion.blocking&&!reconciliation.blocking?'OK':'CHECK';
  cells.AN=unique([pricing?.key?'Khóa giá: '+pricing.key:'',pricing?pricing.refs.map(r=>r.file+' · '+r.sheet+' · dòng '+r.row+(r.cell?' · ô '+r.cell:'')).join('; '):'Chưa có quy tắc giá đúng Course fee / giờ / gói / ngày.',pricing?.short&&number(pricing.monthly)?'Giá gốc gói lẻ = '+pricing.monthly.toLocaleString('vi-VN')+' VND/tháng chưa giảm × '+pricing.months+' tháng. Discount và Giftcode tính riêng.':'',number(cells.Q)?'Phải đóng = giá niêm yết − discount − giftcode. Transfer là phân bổ tiền, không trừ học phí lần hai.':'Chưa đủ dữ liệu để tính; ô trống không được coi là 0.',code&&hubActive?'Giftcode tính theo thứ tự và trần gốc của mã; đối chiếu cấu hình Hub và căn cứ duyệt.':code?((context.voucherBasis&&context.voucherBasis!=='policy-default'?context.voucherBasis:voucherBasisFor(data,cells.D))==='gross'?'Giftcode % trên giá gốc trước Discount; kiểm tra căn cứ phê duyệt của mã.':'Giftcode % trên giá gốc trừ Discount; theo căn cứ phê duyệt của mã.'):'',number(cells.extraHours)?hubActive?'Giờ tặng và tổng giờ tính theo thời lượng của PriceId '+group.hubPolicy.product.priceId+' trên Hub; tổng giờ làm tròn sau khi cộng.':courseHoursExplanation(courseHours):'',loyaltyMissing?'Cần lịch sử học phí và ngày dừng học để xét loyalty.':'',...promotion.checks]).join(' | ');
  if(pricing?.hubReference){
   const {codes,values,discountCodes}=pricing.hubReference;
   const quote=values.map(v=>v.toLocaleString('vi-VN')+' đ').join(' / ');
   const discountNote=discountCodes.length?' Ưu đãi Hub khớp tên: '+discountCodes.join(', ')+'.':'';
   cells.AN+=' | Giá cài trên Hub ('+codes.join(', ')+'): '+quote+'. Đối chiếu phạm vi trên đúng CT.'+discountNote;
  }
  if(account.hubSupplement?.amount){
   const proofs=account.hubSupplement.receipts.map(r=>r.origin+' / '+r.paymentCode+' / E-Invoice '+r.invoiceRef).join('; ');
   cells.AN=[cells.AN,'Bổ sung thu từ Hub có căn cứ: '+account.hubSupplement.amount.toLocaleString('vi-VN')+' đ. Chứng từ: '+proofs+'. Không cộng lại tiền chuyển nội bộ.'].filter(Boolean).join(' | ');
  }
  return {...record,cells,context,errors:[],reconciliation,promotion,pricing,tolerance,discountComponents,courseHours,reviewDetails};
 }
}
export class AuditEngine extends ContractEngine{
 constructor(data){super(data);this.engine=new IndependentCalculator(data)}
 setVouchers(vouchers){this.data=withVoucherRegistry(this.data,vouchers);this.engine=new IndependentCalculator(this.data)}
 calculate(record,patch={}){this.data._calculating=record.id;return applyReviews(super.calculate(record,patch),patch)}
}
