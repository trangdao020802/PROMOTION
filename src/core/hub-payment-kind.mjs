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
