import React,{useEffect,useRef,useState} from 'react';
import {readBackup} from '../core/backup.mjs';
import {makeBackup,restoreBackup,storedCounts,lastBackup,rememberBackup,onRestoredElsewhere} from './backup.mjs';
import {APP_BASE_PATH} from './paths.mjs';

const OPEN='open-backup',RESTORED='promotion-restored-from';
const LABELS:[string,string][]=[['datasets','Bộ nguồn'],['files','File nguồn gốc'],['edits','Hồ sơ đã sửa hoặc duyệt'],['vouchers','Voucher đã nhập'],['links','Link Hub'],['courseSources','Khóa học đọc từ Hub'],['evidence','File minh chứng'],['settings','Chính sách và dữ liệu thu từ Hub']];
const time=(iso:string)=>new Date(iso).toLocaleString('vi-VN',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'});
const amount=(n:number)=>n.toLocaleString('vi-VN');
const size=(bytes:number)=>bytes<1e6?amount(Math.max(1,Math.round(bytes/1e3)))+' KB':(bytes/1e6).toLocaleString('vi-VN',{maximumFractionDigits:1})+' MB';
const isEmpty=(counts:any)=>LABELS.every(([key])=>!counts[key]);
const reload=()=>window.location.assign(APP_BASE_PATH);
export const openBackup=(blocked=false)=>window.dispatchEvent(new CustomEvent(OPEN,{detail:{blocked}}));

export function BackupMenuItem({onClick}:any){
 const last=lastBackup();
 return <button type="button" onClick={onClick}><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect width="20" height="5" x="2" y="3" rx="1"/><path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8"/><path d="M12 11v6"/><path d="m9 14.5 3 3 3-3"/></svg><span>Sao lưu &amp; khôi phục<small className="backup-last">{last?'Lần gần nhất: '+time(last):'Chưa sao lưu lần nào'}</small></span></button>;
}

function Saved({file}:any){
 return <div className="backup-saved" role="status"><p>Đã tạo {file.fileName} ({size(file.blob.size)}). Xem trong thư mục Tải xuống, rồi chép thêm một bản sang nơi khác. <a href={file.url} download={file.fileName}>Tải lại file</a></p>
  {file.unreadable.length>0&&<p className="backup-warning">Không đọc được file gốc: {file.unreadable.join(', ')}. Các dữ liệu khác vẫn có trong bản sao lưu.</p>}</div>;
}

export function RestoredNotice({restored,onClose}:any){
 return <div className="local-file-error backup-restored" role="status"><span>Đã khôi phục bản sao lưu lúc {time(restored.createdAt)}.{!restored.paidSaved&&' Riêng số đã đóng chưa lưu lại được vì trình duyệt hết chỗ. Bấm “Đọc số đã đóng từ Hub” để lấy lại.'}</span><button aria-label="Đóng thông báo" onClick={onClose}>×</button></div>;
}

export function RestorePreview({backup,current,saved=null,confirmed,blocked=false,busy=false,onConfirm,onSaveCurrent,onRestore}:any){
 const empty=isEmpty(current);
 return <div className="backup-preview">
  <p><strong>Bản sao lưu lúc {time(backup.createdAt)}</strong></p>
  <table><thead><tr><th scope="col">Dữ liệu</th><th scope="col">Trong file</th><th scope="col">Đang có</th></tr></thead>
   <tbody>{LABELS.map(([key,label])=><tr key={key}><th scope="row">{label}</th><td>{amount(backup.counts[key]??0)}</td><td>{amount(current[key]??0)}</td></tr>)}</tbody></table>
  {backup.unreadable.length>0&&<p className="backup-warning">Khi sao lưu, trình duyệt không đọc được file gốc: {backup.unreadable.join(', ')}. Phần còn lại vẫn đầy đủ.</p>}
  {!empty&&<><p className="backup-warning">Khôi phục sẽ thay toàn bộ dữ liệu đang có trên trình duyệt này, không gộp hai bên.</p>
   <button type="button" className="secondary-button" disabled={busy} onClick={onSaveCurrent}>Tải bản sao lưu dữ liệu đang có</button>
   {saved&&<Saved file={saved}/>}
   <label className="backup-confirm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={e=>onConfirm(e.target.checked)}/><span>Tôi đã lưu file đó, hoặc không cần giữ dữ liệu đang có</span></label></>}
  {blocked&&<p className="backup-warning">Trang đang lưu, đang đọc Hub hoặc còn thay đổi chưa lưu. Xử lý xong rồi mở lại hộp này để khôi phục.</p>}
  <button type="button" className="primary-button" data-action="restore" disabled={busy||blocked||(!empty&&!confirmed)} onClick={onRestore}>{empty?'Khôi phục bản này':'Thay dữ liệu đang có bằng bản này'}</button>
 </div>;
}

export default function BackupDialog(){
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null);
 const [current,setCurrent]=useState<any>(null),[blocked,setBlocked]=useState(false),[working,setWorking]=useState(''),[error,setError]=useState('');
 const [saved,setSaved]=useState<any>(null),[backup,setBackup]=useState<any>(null),[confirmed,setConfirmed]=useState(false),[restored,setRestored]=useState<any>(null);
 const run=async(label:string,action:()=>Promise<void>)=>{setWorking(label);setError('');try{await action();}catch(e:any){setError(e?.message||'Chưa thực hiện được.');}finally{setWorking('');}};
 useEffect(()=>{
  onRestoredElsewhere(reload);
  try{const note=sessionStorage.getItem(RESTORED);if(note){sessionStorage.removeItem(RESTORED);setRestored(JSON.parse(note));}}catch{}
  const open=(e:any)=>{setBlocked(!!e.detail?.blocked);setBackup(null);setConfirmed(false);setError('');setCurrent(null);dialog.current?.showModal();void run('',async()=>setCurrent(await storedCounts()));};
  window.addEventListener(OPEN,open);return()=>window.removeEventListener(OPEN,open);
 },[]);
 useEffect(()=>()=>{if(saved)URL.revokeObjectURL(saved.url);},[saved]);
 useEffect(()=>{if(backup)dialog.current?.querySelector('.backup-preview')?.scrollIntoView({block:'start'});},[backup]);
 const close=()=>dialog.current?.close();
 const save=(beforeRestore:boolean)=>run('Đang tạo bản sao lưu…',async()=>{
  // Asks the browser not to clear this page's data when the disk fills up.
  void navigator.storage?.persist?.().catch(()=>{});
  const result=await makeBackup({beforeRestore}),url=URL.createObjectURL(result.blob);
  const link=document.createElement('a');link.href=url;link.download=result.fileName;link.click();
  rememberBackup(result.createdAt);setSaved({...result,url,beforeRestore});
 });
 const choose=(file?:File)=>file&&run('Đang kiểm tra file…',async()=>{setBackup(null);setConfirmed(false);const value=await readBackup(file);setCurrent(await storedCounts());setBackup(value);});
 const restore=()=>run('Đang khôi phục…',async()=>{const {paidSaved}=await restoreBackup(backup);try{sessionStorage.setItem(RESTORED,JSON.stringify({createdAt:backup.createdAt,paidSaved}));}catch{}reload();await new Promise(()=>{/* stays busy until the page reloads */});});
 const busy=!!working,empty=!current||isEmpty(current);
 return <>{restored&&<RestoredNotice restored={restored} onClose={()=>setRestored(null)}/>}
 <dialog ref={dialog} className="upload-dialog backup-dialog" aria-labelledby="backup-title" onCancel={e=>{if(busy)e.preventDefault();}} onClick={e=>{if(e.target===dialog.current&&!busy)close();}} onClose={()=>document.querySelector<HTMLElement>('.settings-trigger')?.focus()}>
  <div className="upload-inner">
   <header className="upload-header"><div><h2 id="backup-title">Sao lưu &amp; khôi phục</h2><p>Dữ liệu Promotion chỉ nằm trong trình duyệt này. Bản sao lưu giúp bạn lấy lại khi xóa dữ liệu trình duyệt, đổi máy hoặc máy hỏng.</p></div>
    <button type="button" className="icon-button" disabled={busy} onClick={close} aria-label="Đóng sao lưu"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button></header>
   {working&&<p className="backup-status" role="status">{working}</p>}
   {error&&<p className="backup-error" role="alert">{error}</p>}
   <div className="upload-body">
    <section><h3>Tạo bản sao lưu</h3>
     <p>Một file ZIP gồm bộ nguồn, chỉnh sửa, phê duyệt, voucher, link Hub, chính sách đã cập nhật và file gốc.</p>
     <p className="backup-warning">File có thông tin học viên và không đặt mật khẩu. Chỉ lưu ở nơi riêng tư.</p>
     <button type="button" className="primary-button" disabled={busy||empty} onClick={()=>save(false)}>Tải bản sao lưu</button>
     {current&&empty&&<p className="backup-none">Trình duyệt này chưa có dữ liệu để sao lưu.</p>}
     {saved&&!saved.beforeRestore&&<Saved file={saved}/>}
    </section>
    <section><h3>Khôi phục từ bản sao lưu</h3>
     <p>Chọn file ZIP đã tải trước đây. Trang kiểm tra và cho bạn xem nội dung trước khi thay đổi bất cứ gì.</p>
     <button type="button" className="secondary-button" disabled={busy} onClick={()=>input.current?.click()}>{backup?'Chọn file khác':'Chọn file sao lưu'}</button>
     <input ref={input} type="file" hidden accept=".zip,application/zip" aria-label="File sao lưu" onChange={e=>{const file=e.target.files?.[0];e.target.value='';void choose(file);}}/>
     {backup&&current&&<RestorePreview backup={backup} current={current} saved={saved?.beforeRestore?saved:null} confirmed={confirmed} blocked={blocked} busy={busy} onConfirm={setConfirmed} onSaveCurrent={()=>save(true)} onRestore={restore}/>}
    </section>
   </div>
  </div>
 </dialog></>;
}
