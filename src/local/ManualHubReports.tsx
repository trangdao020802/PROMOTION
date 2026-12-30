import {useState} from 'react';
import {manualReportLinks,readPastedReport,textTables} from '../core/pasted-report.mjs';
import {HUB_REPORTS} from '../core/hub-report-rules.mjs';
import {reportWorkbook} from '../core/table-exports.mjs';

const monthLabel=(m:string)=>m.split('-').reverse().join('/');
// DOMParser documents are inert: no script runs and no image or link loads.
function htmlTables(html:string){
 const doc=new DOMParser().parseFromString(html,'text/html');
 const text=(cell:Element)=>{let node:any=cell;if(cell.querySelector('script,style,input,select,button,form,iframe,svg')){node=cell.cloneNode(true);for(const e of node.querySelectorAll('script,style,input,select,button,form,iframe,svg'))e.remove();}return (node.textContent??'').replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();};
 const tables=[...doc.querySelectorAll('table')].map(table=>[...table.rows].map(row=>({section:row.parentElement?.tagName==='THEAD'?'head':row.parentElement?.tagName==='TFOOT'?'foot':'body',cells:[...row.cells].map(c=>({text:text(c),colSpan:c.colSpan,rowSpan:c.rowSpan}))})));
 for(const e of doc.querySelectorAll('table,script,style'))e.remove();
 return {tables,outside:doc.body?.textContent??''};
}

/** Takes Hub reports without the browser extension: open, copy, paste. */
export default function ManualHubReports({month,history=0,reports,disabled=false,open=false,onReport}:any){
 const [message,setMessage]=useState(''),[failure,setFailure]=useState(''),[busy,setBusy]=useState(false),[taken,setTaken]=useState<any[]>([]);
 const links=manualReportLinks(month,history,reports),locked=disabled||busy;
 const accept=async(read:()=>any)=>{
  if(locked)return;setBusy(true);setFailure('');setMessage('Đang đọc bảng…');
  // Let the status paint before a long table is parsed.
  await new Promise(done=>setTimeout(done,30));
  try{
   const report=readPastedReport({...await read(),month}),file=await reportWorkbook({...report,capturedAt:new Date().toISOString()},report.report,report.month,(HUB_REPORTS as any)[report.report]);
   const label=(HUB_REPORTS as any)[report.report].label+' · '+monthLabel(report.month),notes=[!report.total?'Hub báo không có dữ liệu, đã ghi là báo cáo trống của tháng đang chọn':report.proven?'khớp số dòng Hub ghi trên trang':'trang không ghi tổng số dòng: hãy so '+report.total.toLocaleString('vi-VN')+' dòng này với Hub'];
   if(report.monthAssumed)notes.push('bảng không có cột '+(HUB_REPORTS as any)[report.report].dateField+', đã ghi theo tháng đang chọn');
   if(!links.some((l:any)=>l.report===report.report&&l.month===report.month))notes.push('báo cáo này nằm ngoài các tháng đang chọn ở trên');
   onReport(file);setTaken(old=>[...old.filter(t=>t.key!==report.report+report.month),{key:report.report+report.month}]);
   setMessage('Đã nhận '+label+': '+report.total.toLocaleString('vi-VN')+' dòng; '+notes.join('; ')+'.');
  }catch(e:any){setMessage('');setFailure(e.message);}
  finally{setBusy(false);}
 };
 const paste=(e:any)=>{
  e.preventDefault();const html=e.clipboardData.getData('text/html'),text=e.clipboardData.getData('text/plain');
  void accept(()=>/<table[\s>]/i.test(html)?htmlTables(html):textTables(text));
 };
 const pick=(file?:File)=>{if(file)void accept(async()=>{
  if(file.size>62914560)throw Error(file.name+': vượt 60 MB. Dùng cách sao chép và dán.');
  const text=await file.text();if(!/<table[\s>]/i.test(text))throw Error(file.name+': không phải trang web có bảng. Nếu là file Excel, mở bằng Excel, lưu thành .xlsx rồi thả vào khung file nguồn bên dưới.');
  return htmlTables(text);
 });};
 return <details className="manual-hub-reports" open={open||undefined}>
  <summary>Trình duyệt chặn tiện ích? Lấy báo cáo bằng tay, không cần cầu nối</summary>
  <ol>
   <li><strong>Mở báo cáo trên Hub</strong> (đã đặt sẵn tháng, miền North và hiện đủ dòng):
    <ul className="manual-report-links">{links.map((l:any)=><li key={l.report+l.month}><a href={l.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{l.label} · {monthLabel(l.month)}</a>{taken.some(t=>t.key===l.report+l.month)&&<span className="manual-report-done"> · đã nhận</span>}</li>)}</ul>
    {!links.length&&<span> chọn tháng và ít nhất một báo cáo ở trên.</span>}</li>
   <li>Đợi bảng hiện đủ, bấm <kbd>Ctrl</kbd>+<kbd>A</kbd> rồi <kbd>Ctrl</kbd>+<kbd>C</kbd> trên trang Hub.</li>
   <li>Quay lại đây, bấm vào ô dưới và <kbd>Ctrl</kbd>+<kbd>V</kbd>. Web tự nhận loại báo cáo và tháng; sai bảng, lẫn tháng hoặc ít dòng hơn tổng Hub ghi trên trang sẽ báo ngay.</li>
  </ol>
  <textarea className="manual-report-paste" aria-label="Dán bảng báo cáo Hub vào đây" placeholder="Bấm vào đây rồi Ctrl+V để dán bảng báo cáo Hub" rows={2} value="" readOnly={locked} onChange={()=>{}} onPaste={paste}/>
  <p className="source-note">Bảng quá dài khó sao chép: trên trang Hub bấm <kbd>Ctrl</kbd>+<kbd>S</kbd>, lưu dạng “Trang web, hoàn chỉnh”, rồi <label className="manual-report-file"><input type="file" accept=".html,.htm,.xls" disabled={locked} onChange={e=>{pick(e.target.files?.[0]);e.target.value='';}}/>chọn file .html đã lưu</label>. Nếu Hub có nút xuất Excel, tải file đó và thả vào khung file nguồn bên dưới. Dữ liệu chỉ lưu trong trình duyệt này.</p>
  {message&&<p className="import-status" role="status">{message}</p>}
  {failure&&<p className="hub-error" role="alert">{failure}</p>}
 </details>;
}
