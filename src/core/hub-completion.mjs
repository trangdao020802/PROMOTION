import {voucherCode,voucherInput,voucherMissing,voucherForStudent} from './vouchers.mjs';
import {mergeHubVoucher,voucherRecordProfile,voucherDetailURL,withVoucherProfile,inferVoucherFromCode,withInferredVoucher,skippableVoucherError} from './hub-voucher.mjs';
const blank=v=>v==null||String(v).trim()==='';
export function newCompletionRequest(scope='filtered',crypto=globalThis.crypto){
 const bytes=crypto.getRandomValues(new Uint8Array(16));return {id:'complete-'+Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join(''),scope};
}
export function voucherNeedsRead(voucher){
 return !voucher||!!voucherMissing(voucherInput(voucher))||(!voucherDetailURL(voucher.hubUrl)&&voucher.status==='PENDING');
}
export function rowNeedsVoucher(row,vouchers=[]){
 const code=voucherCode(row.cells?.K);return !!code&&voucherNeedsRead(voucherForStudent(vouchers instanceof Map?[...vouchers.values()]:vouchers,code,row.cells?.F,row.cells?.G));
}
// Enrich only the receiving CT's saved/manual-effective code. A source write is
// checkpointed only after its voucher read has also finished or is already known.
export async function completeContractVoucher(row,payload,saved,io){
 const current=saved?.row??row,code=voucherCode(current.cells?.K??payload.giftcode);
 if(!code){if(Number(current.cells?.V)>0)throw Object.assign(Error('CT có tiền Giftcode nhưng chưa xác định được Giftcode No đầy đủ.'),{code:'course_unavailable'});return {state:'none'};}
 const previous=await io.loadVoucher(code,current);
 if(!voucherNeedsRead(previous)){if(previous?.version===0&&!previous.id){await io.saveVoucher(voucherInput(previous),0);return {state:'saved',code,status:previous.status};}return {state:'known',code};}
 io.progress?.('Đang đọc Voucher '+code+' trong nền…');
 let source;
 try{source=await io.readVoucher(code,previous?.hubUrl);}
 catch(e){
  // Hub could not confirm the code: fill the discount and month from a code
  // such as 20%DACQUYEN…, keep it PENDING and retry Hub on the next run.
  if(io.signal?.aborted||!skippableVoucherError(e.code))throw e;
  const guess=inferVoucherFromCode(code,{ct:voucherRecordProfile(current).ct}),inferred=withInferredVoucher(withVoucherProfile(voucherInput({...previous,code}),voucherRecordProfile(current)),guess,{reason:e.message});
  if(inferred?.filled.length){await io.saveVoucher(inferred.voucher,previous?.version??0);e.message=String(e.message??'')+' Đã điền tạm theo tên mã: giảm '+guess.percent+'%, hiệu lực tháng '+guess.month+'; cần đối chiếu trước khi duyệt.';}
  throw e;
 }
 if(io.signal?.aborted)throw Object.assign(Error('Đã dừng tra Voucher.'),{code:'cancelled'});
 const initial=voucherInput({...previous,code});let merged;
 try{merged=mergeHubVoucher(initial,source,voucherRecordProfile(current));}
 catch(e){throw Object.assign(Error(String(e.message??e)),{code:'voucher_invalid'});}
 // Automatic completion fills gaps. Explicit values remain visible for review.
 const conflicts=[];
 // Values earlier guessed from the code name are not explicit inputs.
 const explicit=initial.inferredFrom==='code'?{...initial,label:'',startDate:'',endDate:'',type:'',amount:null,rate:null}:initial;
 for(const key of ['label','center','startDate','endDate','type','amount','rate','minimum','maximum']){
  if(!blank(explicit[key])&&explicit[key]!==merged[key]){if(!['label','studentName'].includes(key))conflicts.push(key);merged[key]=initial[key];}
 }
 if(conflicts.length){merged.status='PENDING';merged.approvalNote=(merged.approvalNote+'\nHub khác giá trị đang giữ: '+conflicts.join(', ')+'. Cần đối chiếu trước khi duyệt.').slice(-2000);}
 const result=await io.saveVoucher(merged,previous?.version??0);
 const missing=voucherMissing(voucherInput({...merged,...result}));
 if(missing)throw Object.assign(Error('Đã lưu phần Voucher đọc được; '+missing),{code:'voucher_incomplete'});
 return {state:conflicts.length?'review':'saved',code,status:result.status??merged.status};
}
