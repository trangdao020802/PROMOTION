export const HUB_VOUCHERS='https://hub24.apollo.vn:7777/giftcode/manage';
const HUB='https://hub24.apollo.vn:7777';
const text=value=>String(value??'').trim().replace(/\s+/g,' ');
const fold=value=>text(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
export const giftcodeKey=value=>text(value).toUpperCase();
export function voucherRequest(value){
 if(!value||typeof value!=='object'||Object.keys(value).some(k=>!['code','url'].includes(k))||typeof value.code!=='string')return null;
 const code=giftcodeKey(value.code),url=value.url===undefined?null:voucherDetailURL(value.url);
 if(!code||code==='0'||code.length>150||/[\x00-\x1f\x7f]/.test(value.code)||value.url!==undefined&&!url)return null;
 return {code,...(url?{url}:{})};
}
export function voucherDetailURL(value){
 try{
  const url=new URL(value,HUB),pairs=[...url.searchParams];
  const path=/^\/giftcode\/(?:detail|view|edit|update)\/[1-9]\d{0,14}\/?$/i.test(url.pathname)&&!url.search;
  const query=/^\/giftcode\/(?:detail|view|edit|update)\/?$/i.test(url.pathname)&&pairs.length===1&&/^(?:id|giftcodeId|voucherId)$/i.test(pairs[0][0])&&/^[1-9]\d{0,14}$/.test(pairs[0][1]);
  return url.origin===HUB&&!url.username&&!url.password&&!url.hash&&(path||query)?url.href:null;
 }catch{return null;}
}
export function withVoucherProfile(value,profile={}){
 const result={...value},student=text(profile.studentId);
 if(student){if(text(result.studentId)&&giftcodeKey(result.studentId)!==giftcodeKey(student))result.status='PENDING';result.studentId=student;result.studentName=text(profile.studentName)||result.studentName;}
 if(!text(result.center))result.center=text(profile.center);
 return result;
}
export const INFERRED_NOTE='[Suy từ tên mã]';
// The month a Contract is carried out in, from its code (YYMM-CT-…), else now.
export function voucherMonth(ct,now=new Date()){
 const match=/(\d{2})(\d{2})-(?:CT|DEP)-\d{4,20}\s*$/i.exec(text(ct)),month=match?Number(match[2]):0,fromCode=month>=1&&month<=12;
 const year=fromCode?2000+Number(match[1]):now.getFullYear(),m=fromCode?month:now.getMonth()+1,mm=String(m).padStart(2,'0');
 const last=String(new Date(Date.UTC(year,m,0)).getUTCDate()).padStart(2,'0');
 return {start:`${year}-${mm}-01`,end:`${year}-${mm}-${last}`,label:`${mm}/${year}`,source:fromCode?'ct':'today'};
}
// A Giftcode No that names one percentage, e.g. 20%DACQUYEN… or CEO30%EC…,
// gives the discount when Hub cannot confirm the code. Validity defaults to
// the month of the Contract. The values stay PENDING with a visible note.
export function inferVoucherFromCode(code,{ct='',now=new Date()}={}){
 const values=[...giftcodeKey(code).matchAll(/(\d{1,3}(?:[.,]\d{1,2})?)\s*%/g)].map(m=>Number(m[1].replace(',','.')));
 const rates=[...new Set(values)];
 if(rates.length!==1||!(rates[0]>0&&rates[0]<=100))return null;
 const month=voucherMonth(ct,now);
 return {type:'percent',percent:rates[0],rate:Math.round(rates[0]*100)/10000,startDate:month.start,endDate:month.end,month:month.label,monthSource:month.source};
}
// Fill only missing discount, dates and name from an inference.
export function withInferredVoucher(value,guess,{reason=''}={}){
 if(!guess)return null;
 const result={...value},filled=[];
 const hasDiscount=result.type==='percent'?result.rate>0:result.type==='amount'?result.amount>0:false;
 if(!hasDiscount){result.type='percent';result.rate=guess.rate;result.amount=null;filled.push('type','rate');}
 if(!result.startDate&&!result.endDate){result.startDate=guess.startDate;result.endDate=guess.endDate;filled.push('startDate','endDate');}
 if(!filled.length)return {voucher:value,filled};
 if(!text(result.label)){result.label='Giảm '+guess.percent+'% (suy từ tên mã)';filled.push('label');}
 const fmt=d=>d.split('-').reverse().join('/'),why=text(reason).replace(/[[\]]/g,'').slice(0,300);
 const note=`${INFERRED_NOTE} Giảm ${guess.percent}% theo ký hiệu % trong Giftcode No; hiệu lực tạm ${fmt(result.startDate)} – ${fmt(result.endDate)} theo ${guess.monthSource==='ct'?'tháng của CT':'tháng hiện tại'}. Chưa xác minh trên Hub${why?' ('+why+')':''}. Cần đối chiếu trước khi duyệt.`;
 result.approvalNote=[text(result.approvalNote).replace(/\s*\[Suy từ tên mã\][^[]*/g,''),note].filter(Boolean).join('\n').slice(0,2000);
 result.status=result.status==='INACTIVE'||result.status==='REJECTED'?result.status:'PENDING';result.inferredFrom='code';
 return {voucher:result,filled};
}
export function voucherRecordProfile(row){
 const c=row?.cells;if(!c)return {};
 return {ct:text(c.contractTotal||row.ct||c.C),studentId:text(c.F),studentName:text(c.G),center:text(c.B),centerName:text(c.A)};
}
export function profileForVoucherCode(records,code){
 const request=voucherRequest({code});if(!request)return {};
 const matches=(records??[]).filter(row=>giftcodeKey(row.cells?.K)===request.code);
 return matches.length===1?voucherRecordProfile(matches[0]):{};
}
