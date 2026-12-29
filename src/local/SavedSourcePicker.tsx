import React,{useEffect,useRef,useState} from 'react';
import {localFetch} from './api.mjs';
import {selectReusableSources,replacedByNewReport} from '../core/source-composition.mjs';
const roles={payment:'PaymentList',export:'Export ByCourse',transfer:'Transfer'};
// attach: {id,nonce} adds one saved batch with every retained row, for reports fetched into it.
// newFileNames: files waiting to be saved; the saved copy of the same Hub report is left out while they are selected.
export default function SavedSourcePicker({datasets,currentId,disabled,attach,newFileNames=[],onChange,onBusy}) {
 const [choice,setChoice]=useState(''),[batches,setBatches]=useState([]),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const replaced=source=>replacedByNewReport(source,newFileNames),used=batch=>batch.sources.filter(source=>batch.keys.includes(source.key)&&!replaced(source)).map(source=>source.key);
 const emitted=useRef(false),fresh=newFileNames.join('|');
 useEffect(()=>{
  if(!batches.length&&!emitted.current)return;
  emitted.current=true;
  onChange(batches.flatMap(batch=>selectReusableSources(batch.sources,used(batch),{includeHistory:batch.includeHistory})),
   batches.map(batch=>({id:batch.dataset.id,version:batch.dataset.version??0,name:batch.dataset.fileName,from:batch.dataset.from,to:batch.dataset.to,includeHistory:batch.includeHistory,sheets:used(batch).length})));
 },[batches,fresh]);
 const update=next=>setBatches(next);
 async function open(id,includeHistory){
  if(!id||busy)return;
  setBusy(true);onBusy(true);setError('');
  try{
   const response=await localFetch('/api/datasets/sources?id='+encodeURIComponent(id)),data=await response.json();
   if(!response.ok)throw Error(data.error||'Chưa đọc được bộ nguồn đã lưu.');
   setBatches(list=>[...list.filter(batch=>batch.dataset.id!==id),{...data,keys:data.sources.map(source=>source.key),includeHistory}]);setChoice('');
  }catch(e){setError(e.message);}finally{setBusy(false);onBusy(false);}
 }
 const add=()=>disabled?undefined:open(choice,false);
 useEffect(()=>{
  if(!attach?.id)return;
  if(batches.some(batch=>batch.dataset.id===attach.id))setBatches(list=>list.map(batch=>batch.dataset.id===attach.id?{...batch,includeHistory:true}:batch));
  else void open(attach.id,true);
 },[attach?.nonce]);
 return <section className="saved-source-picker" aria-labelledby="reuse-source-title">
  <h3 id="reuse-source-title">Kết hợp nguồn đã lưu</h3>
  <p>Chọn bộ nguồn đã chỉnh sửa, giữ từng sheet cần dùng rồi bổ sung file hoặc báo cáo mới từ Hub. Các ô đã sửa, voucher và thông tin Hub được dùng lại theo đúng Contract và học viên.</p>
  <div className="reuse-source-controls">
   <label><span>Bộ nguồn có sẵn trên trình duyệt này</span><select value={choice} disabled={disabled||busy} onChange={e=>setChoice(e.target.value)}>
    <option value="">Chọn bộ nguồn đã lưu</option>
    {datasets.filter(d=>d.usable!==false&&!batches.some(b=>b.dataset.id===d.id)).map(d=><option key={d.id} value={d.id}>{d.id===currentId?'Đang mở · ':''}{d.fileName} · {new Date(d.createdAt).toLocaleString('vi-VN')}</option>)}
   </select></label>
   <button type="button" className="secondary-button" disabled={disabled||busy||!choice} onClick={()=>void add()}>{busy?'Đang mở nguồn…':'Thêm nguồn đã lưu'}</button>
  </div>
  {!datasets.length&&<p className="source-note">Chưa có bộ nguồn đã lưu trên trình duyệt này.</p>}
  {batches.map(batch=><fieldset key={batch.dataset.id} className="reuse-source-batch" disabled={disabled||busy}>
   <legend>{batch.dataset.fileName}</legend>
   <p className="source-note">{batch.dataset.from} – {batch.dataset.to} · {batch.editedRecords} hồ sơ có chỉnh sửa đã lưu</p>
   <label className="reuse-history"><input type="checkbox" checked={batch.includeHistory} onChange={e=>update(batches.map(b=>b===batch?{...b,includeHistory:e.target.checked}:b))}/><span>Dùng cả thu / chuyển trước kỳ đã lưu</span></label>
   <p className="source-note">Mặc định chỉ lấy thu và chuyển trong kỳ gốc. Bật lịch sử khi cần cọc hoặc chuyển tiền cũ. Chỉ các dòng đã được giữ trong bộ nguồn này có thể dùng lại.</p>
   {batch.sources.map(source=>{
    const count=selectReusableSources([source],[source.key],{includeHistory:batch.includeHistory})[0]?.records.length??0,swapped=replaced(source);
    return <label className="reuse-sheet" key={source.key}><input type="checkbox" disabled={swapped} checked={!swapped&&batch.keys.includes(source.key)} onChange={e=>update(batches.map(b=>b===batch?{...b,keys:e.target.checked?[...b.keys,source.key]:b.keys.filter(k=>k!==source.key)}:b))}/><span><strong>{roles[source.role]}</strong> · {source.fileName} · {source.sheetName}<small>{swapped?'Thay bằng báo cáo cùng tháng vừa chọn':count.toLocaleString('vi-VN')+' dòng dùng lại'}</small></span></label>;
   })}
   <button type="button" className="quiet-button" onClick={()=>update(batches.filter(b=>b!==batch))}>Bỏ bộ nguồn này</button>
  </fieldset>)}
  {error&&<p className="hub-error" role="alert">{error}</p>}
 </section>;
}
