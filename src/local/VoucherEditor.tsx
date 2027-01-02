import React,{useCallback,useEffect,useRef,useState} from 'react';
import {voucherInput,VOUCHER_POLICIES} from '../core/vouchers.mjs';
import {HUB_VOUCHERS,giftcodeKey,voucherRequest,withVoucherProfile,voucherDetailURL,inferVoucherFromCode,withInferredVoucher} from '../core/hub-voucher.mjs';

const hubStatus:any={ACTIVE:'Đang áp dụng',CLOSED:'Đã đóng / đã sử dụng',INACTIVE:'Không áp dụng',UNKNOWN:'Chưa rõ'};
export default function VoucherEditor({initial={},profile={},disabled=false,onSave,onCancel,onDirty}:any){
 const base=JSON.stringify(voucherInput(initial));
 const[draft,setDraft]=useState(()=>withVoucherProfile(voucherInput(initial),profile)),[saving,setSaving]=useState(false),[message,setMessage]=useState(''),[failure,setFailure]=useState(''),[conflict,setConflict]=useState(false);
 const ref=useRef(draft),attempted=useRef('');ref.current=draft;
 const dirty=JSON.stringify(draft)!==base,locked=disabled||saving;
 useEffect(()=>{setDraft(withVoucherProfile(voucherInput(initial),profile));setFailure('');setMessage('');setConflict(false);attempted.current='';},[initial.code,initial.version,profile.ct,profile.studentId]);
 useEffect(()=>{onDirty?.(dirty||saving);return()=>onDirty?.(false);},[dirty,saving,onDirty]);
 useEffect(()=>{if(!dirty)return;const prevent=(e:any)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',prevent);return()=>window.removeEventListener('beforeunload',prevent);},[dirty]);
 // A code such as 20%DACQUYEN… names its discount: fill what is still missing,
 // valid for the Contract's month, and keep it PENDING for review.
 const infer=useCallback(()=>{
  const current=ref.current,code=giftcodeKey(current.code);if(!voucherRequest({code})||disabled||saving)return;
  attempted.current=code;
  const guess=inferVoucherFromCode(code,{ct:profile.ct}),inferred=withInferredVoucher(current,guess);
  if(!guess){setMessage('Tên mã không ghi rõ mức giảm. Mở danh sách Voucher trên Hub, đối chiếu rồi điền vào đây.');return;}
  if(!inferred?.filled.length){setMessage('Mức giảm và ngày hiệu lực đã có, không thay đổi.');return;}
  setDraft(inferred.voucher);const day=(d:string)=>d.split('-').reverse().join('/');
  setMessage('Đã điền tạm theo tên mã: giảm '+guess.percent+'%, hiệu lực '+day(inferred.voucher.startDate)+' – '+day(inferred.voucher.endDate)+' ('+(guess.monthSource==='ct'?'tháng của CT':'tháng hiện tại')+'). Đối chiếu trên Hub rồi bấm Lưu voucher & tính lại.');
 },[disabled,saving,profile.ct]);
 useEffect(()=>{
  const request=voucherRequest({code:draft.code});
  const missing=['label','studentId','studentName','center','startDate','endDate','type'].some(k=>!draft[k])||(draft.type==='percent'?!(draft.rate>0):draft.type==='amount'?!(draft.amount>0):true);
  if(disabled||saving||!request||draft.status!=='PENDING'||attempted.current===request.code||draft.hubUrl&&!missing)return;
  const timer=setTimeout(infer,450);return()=>clearTimeout(timer);
 },[draft.code,draft.status,draft.hubUrl,draft.type,draft.amount,draft.rate,initial.version,disabled,saving,infer]);
 const change=(key:string,value:any)=>{
  if(key==='code'&&value!==ref.current.code){attempted.current='';setMessage('');setFailure('');}
  setDraft((old:any)=>key==='code'&&value!==old.code?old.hubUrl?withVoucherProfile(voucherInput({code:value}),profile):{...old,code:value,status:'PENDING',hubUrl:'',hubCheckedAt:'',hubStatus:''}:{...old,[key]:value,...(old.inferredFrom==='code'&&['type','amount','rate','startDate','endDate'].includes(key)?{inferredFrom:''}:{})});
 };
 const save=async()=>{setSaving(true);setFailure('');setConflict(false);try{setDraft(voucherInput(await onSave(draft,initial.version??0)));setMessage('Đã lưu voucher và tính lại.');}catch(e:any){setFailure(e.message||'Chưa lưu được voucher.');setConflict(!!e.conflict);}finally{setSaving(false);}};
 const input=(key:string,label:string,extra:any={})=><label key={key}><span>{label}</span><input {...extra} value={draft[key]??''} readOnly={!!profile.studentId&&['studentId','studentName'].includes(key)} disabled={disabled||saving||(key==='code'&&!!initial.code)} onChange={e=>change(key,e.target.value)}/></label>;
 const numberInput=(key:string,label:string,max=1e13)=><label key={key}><span>{label}</span><input type="number" min="0" max={max} step="any" value={draft[key]??''} disabled={locked} onChange={e=>change(key,e.target.value===''?null:Number(e.target.value))}/></label>;
 const source=voucherDetailURL(draft.hubUrl);
 return <section className="voucher-editor" aria-label="Bổ sung voucher">
  <div className="verification-heading"><h3>{initial.version?'Voucher đã nhập':'Bổ sung voucher mới'}</h3><span className="policy-badge partial">{initial.version?'Phiên bản '+initial.version:'Chưa lưu'}</span></div>
  <p className="evidence-caption">Thông tin học viên lấy từ hồ sơ CT đang mở. Mở Voucher và List gift code trên Hub để tra mã đầy đủ: đơn vị % hoặc đ ở cạnh Discount amount, center ở cột Center code, ngày và căn cứ ở trang chi tiết.</p>
  <div className="voucher-hub-tools">
   <button type="button" className="secondary-button" disabled={locked||!voucherRequest({code:draft.code})} onClick={infer}>Điền mức giảm theo tên mã</button>
   <a href={source||HUB_VOUCHERS} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{source?'Mở chi tiết Voucher trên Hub':'Mở danh sách Voucher trên Hub'}</a>
   <button type="button" className="quiet-button" disabled={!draft.code} onClick={()=>void navigator.clipboard.writeText(draft.code).then(()=>setMessage('Đã sao chép Giftcode đầy đủ.')).catch(()=>setFailure('Chưa sao chép được mã.'))}>Sao chép mã</button>
  </div>
  {message&&<p className="voucher-hub-message" role="status">{message}</p>}
  {draft.inferredFrom==='code'&&<p className="evidence-caption voucher-inferred">Loại giảm và ngày hiệu lực đang được suy từ tên Giftcode, chưa xác minh trên Hub. Đối chiếu trước khi duyệt.</p>}
  {source&&<p className="evidence-caption">Nguồn Hub: <a href={source} target="_blank" rel="noopener noreferrer">{draft.code}</a> · {hubStatus[draft.hubStatus]||'Chưa rõ'}{draft.hubCheckedAt?' · đọc lúc '+new Date(draft.hubCheckedAt).toLocaleString('vi-VN'):''}. Dữ liệu tự điền cần được lưu; trạng thái duyệt của hồ sơ kiểm tra riêng.</p>}
  <div className="verification-grid">
   {input('code','Giftcode No *',{maxLength:150,placeholder:'Nhập mã đầy đủ trên Hub',onKeyDown:(e:any)=>{if(e.key==='Enter'){e.preventDefault();infer();}}})}{input('label','Tên / mô tả voucher',{maxLength:200})}
   {input('studentId','Student ID *',{maxLength:200})}{input('studentName','Tên học viên *',{maxLength:200})}
   {input('center','Center / phạm vi *',{maxLength:2000,placeholder:'Mã từ cột Center code trên Hub, phân cách bằng dấu phẩy'})}
   <label><span>Trạng thái</span><select value={draft.status} disabled={locked} onChange={e=>change('status',e.target.value)}><option value="PENDING">Chờ bổ sung / duyệt</option><option value="APPROVED">Đã duyệt</option><option value="CLOSED">Đã đóng · có duyệt</option><option value="REJECTED">Từ chối</option><option value="INACTIVE">Không áp dụng</option></select></label>
   {input('startDate','Từ ngày *',{type:'date'})}{input('endDate','Đến hết ngày *',{type:'date'})}
   <label><span>Chính sách áp dụng</span><select value={draft.policyId??'case-specific'} disabled={locked} onChange={e=>change('policyId',e.target.value)}>{Object.entries(VOUCHER_POLICIES).map(([id,label])=><option key={id} value={id}>{String(label)}</option>)}</select></label>
   <label><span>Cơ sở tính voucher %</span><select value={draft.percentBasis??'policy-default'} disabled={locked||draft.type==='amount'} onChange={e=>change('percentBasis',e.target.value)}><option value="policy-default">Theo bộ ca đối chiếu · cần xác minh nếu cộng Discount</option><option value="gross">Giá gốc trước Discount · theo căn cứ của mã</option><option value="after-discount">Giá gốc − Discount · theo căn cứ của mã</option></select></label>
   <label><span>Loại giảm *</span><select value={draft.type} disabled={locked} onChange={e=>change('type',e.target.value)}><option value="">Chưa xác định</option><option value="amount">Số tiền (VND)</option><option value="percent">Phần trăm</option></select></label>
   {draft.type==='percent'?<label><span>Tỷ lệ giảm (%) *</span><input type="number" min="0" max="100" step="any" value={draft.rate===null?'':Number((draft.rate*100).toPrecision(15))} disabled={locked} onChange={e=>change('rate',e.target.value===''?null:Number(e.target.value)/100)}/></label>:numberInput('amount','Số tiền giảm (VND) *')}
   {numberInput('minimum','Mức sàn (VND)')}{numberInput('maximum','Mức trần (VND) · 0 = không giới hạn')}
  </div>
  <p className="evidence-caption">Chọn chính sách theo hồ sơ của mã, không theo tiền tố Giftcode. Duyệt voucher xác nhận hồ sơ mã; các kiểm tra sai gói, sai đối tượng, cộng trùng và ngoài hạn vẫn giữ CHECK.</p>
  <label className="verification-note"><span>Căn cứ / phê duyệt và điều kiện áp dụng *</span><textarea rows={3} maxLength={2000} value={draft.approvalNote} disabled={locked} onChange={e=>change('approvalNote',e.target.value)} placeholder="Ghi tài liệu/người duyệt/ngày duyệt và điều kiện của mã này…"/></label>
  {failure&&<div className="verification-error" role="alert"><p>{failure}</p>{conflict&&<button className="secondary-button" onClick={()=>window.location.reload()}>Tải bản voucher mới</button>}</div>}
  <div className="verification-footer"><span>{initial.updatedAt?'Lưu lần cuối '+new Date(initial.updatedAt).toLocaleString('vi-VN'):'Các mục * cần đủ trước khi duyệt.'}</span>{onCancel&&<button type="button" className="quiet-button" disabled={locked} onClick={onCancel}>Đóng chỉnh sửa</button>}<button type="button" className="primary-button" disabled={locked||!dirty&&!!initial.version} onClick={()=>void save()}>{saving?'Đang lưu…':'Lưu voucher & tính lại'}</button></div>
 </section>;
}
