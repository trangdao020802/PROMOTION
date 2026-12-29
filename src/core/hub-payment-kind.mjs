export const hubPaymentType=p=>String(p?.PaymentTypeName||p?.PaymentType||p?.type||'').trim();
export const outgoingHubPayment=p=>Number(p?.PaymentTypeId??p?.typeId)===8||/\b(?:moving|transfer)[\s-]*out\b/i.test(hubPaymentType(p));

// A method such as Online Payments also appears on internal Hub movements, so
// the method alone never proves cash. A method that only names an internal
// move (Transfer, Moving-in, Deposit to contract) marks the row internal, but a
// bank or wire transfer is how a learner actually paid and keeps its invoice.
const internalMethod=method=>/deposit[\s-]+to[\s-]+contract/i.test(method)||
 /^\s*(?:internal[\s-]+)?(?:transfer|moving)(?:[\s-]*(?:in|out|fee))?\s*$/i.test(method);
export function internalHubPayment(p){
 const type=hubPaymentType(p);
 return outgoingHubPayment(p)||Number(p?.PaymentTypeId??p?.typeId)===10||
  /^other$/i.test(type)||/transfer|moving|deposit[\s-]+to[\s-]+contract/i.test(type)||internalMethod(String(p?.method??''));
}

// Whether Hub records a payment row as paid. Hub's API sends IsComplete as a
// boolean, but some views send it as 1/0 or "true"/"false", and others only
// carry a status text such as "Paid". An explicit "not complete" always wins;
// null means Hub said nothing either way.
const PAID_STATUS=/^(?:paid|completed?|done|success(?:ful)?|đã thanh toán|đã thu|hoàn thành|hoàn tất)$/i;
const UNPAID_STATUS=/^(?:unpaid|pending|waiting|cancel(?:l?ed)?|void|failed|chưa thanh toán|chờ thanh toán|đã hủy|hủy)$/i;
export function hubPaymentPaid(raw){
 const flag=raw?.IsComplete??raw?.IsPaid??raw?.Complete;
 if(flag===true||flag===1||/^(?:true|1)$/i.test(typeof flag==='string'?flag.trim():''))return true;
 if(flag===false||flag===0||/^(?:false|0)$/i.test(typeof flag==='string'?flag.trim():''))return false;
 const status=[raw?.StatusName,raw?.PaymentStatusName,raw?.Status,raw?.PaymentStatus].find(v=>typeof v==='string'&&v.trim());
 if(!status)return null;
 const s=status.trim().replace(/\s+/g,' ');
 return PAID_STATUS.test(s)?true:UNPAID_STATUS.test(s)?false:null;
}
