import {useEffect,useRef,useState} from 'react';
import {copiedStep,manualReportLinks,nextReportLink,readPastedReport,textTables} from '../core/pasted-report.mjs';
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

const parseCopied=({html,text}:any)=>/<table[\s>]/i.test(html)?htmlTables(html):textTables(text);
// The browser asks the user once before a page may see copied content.
async function readCopied(){
 const clipboard:any=navigator.clipboard,copied:any={html:'',text:''};
 const items=await clipboard.read({unsanitized:['text/html']}).catch((e:any)=>{if(e?.name==='NotAllowedError')throw e;return clipboard.read();});
 for(const item of items)for(const [key,type] of [['html','text/html'],['text','text/plain']])if(!copied[key]&&item.types.includes(type))copied[key]=await (await item.getType(type)).text();
 return copied;
}

/** Takes Hub reports without the browser extension: open, copy, come back. */
export default function ManualHubReports({month,history=0,reports,disabled=false,open=false,onReport}:any){
 const [message,setMessage]=useState(''),[failure,setFailure]=useState(''),[busy,setBusy]=useState(false),[taken,setTaken]=useState<string[]>([]);
 // Copied content is looked at only after the user opened a report from here.
 const [waiting,setWaiting]=useState<any>(null),[blocked,setBlocked]=useState(false),seen=useRef(''),reading=useRef(false),returned=useRef<any>(null);
 const links=manualReportLinks(month,history,reports),next=nextReportLink(links,taken) as any,locked=disabled||busy,name=(l:any)=>l.label+' · '+monthLabel(l.month);
 const accept=async(read:()=>any)=>{
  if(locked)return;setBusy(true);setFailure('');setMessage('Đang đọc bảng…');
  // Let the status paint before a long table is parsed.
  await new Promise(done=>setTimeout(done,30));
  try{
   const report=readPastedReport({...await read(),month}),file=await reportWorkbook({...report,capturedAt:new Date().toISOString()},report.report,report.month,(HUB_REPORTS as any)[report.report]);
   const label=(HUB_REPORTS as any)[report.report].label+' · '+monthLabel(report.month),key=report.report+report.month,notes=[!report.total?'Hub báo không có dữ liệu, đã ghi là báo cáo trống của tháng đang chọn. Nếu lúc sao chép Hub chưa tải xong, mở lại báo cáo này và sao chép lại':report.proven?'khớp số dòng Hub ghi trên trang':'trang không ghi tổng số dòng: hãy so '+report.total.toLocaleString('vi-VN')+' dòng này với Hub'];
   if(report.monthAssumed)notes.push('bảng không có cột '+(HUB_REPORTS as any)[report.report].dateField+', đã ghi theo tháng đang chọn');
   if(!links.some((l:any)=>l.report+l.month===key))notes.push('báo cáo này nằm ngoài các tháng đang chọn ở trên');
   onReport(file);setTaken(old=>[...old.filter(k=>k!==key),key]);setWaiting(null);
   setMessage('Đã nhận '+label+': '+report.total.toLocaleString('vi-VN')+' dòng; '+notes.join('; ')+'.');
  }catch(e:any){setMessage('');setFailure(e.message);}
  finally{setBusy(false);}
 };
 returned.current=async()=>{
  if(!waiting||locked||reading.current||document.visibilityState!=='visible')return;
  if(!document.hasFocus()){setMessage('Bấm vào trang này một lần để web nhận bảng vừa sao chép.');return;}
  reading.current=true;
  try{
   const permission=await navigator.permissions?.query({name:'clipboard-read' as any}).catch(()=>null);
   if(permission?.state==='prompt')setMessage('Trình duyệt đang hỏi quyền xem nội dung đã sao chép: chọn Cho phép (Allow) để web tự nhận bảng.');
   const copied=await readCopied(),step=copiedStep(copied,seen.current);setBlocked(false);
   if(step.kind==='read'){seen.current=step.signature;await accept(()=>parseCopied(copied));}
   else if(!failure)setMessage('Chưa có bảng mới. Trên trang '+name(waiting)+' của Hub, bấm Ctrl+A rồi Ctrl+C, sau đó quay lại đây.');
  }catch{setMessage('');setBlocked(true);setFailure('Trình duyệt không cho web tự nhận nội dung vừa sao chép. Bấm vào ô dán bên dưới rồi Ctrl+V; hoặc cho phép quyền “Bảng nhớ tạm” (Clipboard) của trang này ở biểu tượng cạnh thanh địa chỉ.');}
  finally{reading.current=false;}
 };
 useEffect(()=>{
  const back=()=>void returned.current();
  window.addEventListener('focus',back);document.addEventListener('visibilitychange',back);
  return ()=>{window.removeEventListener('focus',back);document.removeEventListener('visibilitychange',back);};
 },[]);
 const paste=(e:any)=>{
  e.preventDefault();const copied={html:e.clipboardData.getData('text/html'),text:e.clipboardData.getData('text/plain')};
  seen.current=copiedStep(copied,'').signature;void accept(()=>parseCopied(copied));
 };
 const pick=(file?:File)=>{if(file)void accept(async()=>{
  if(file.size>62914560)throw Error(file.name+': vượt 60 MB. Dùng cách sao chép.');
  const text=await file.text();if(!/<table[\s>]/i.test(text))throw Error(file.name+': không phải trang web có bảng. Nếu là file Excel, mở bằng Excel, lưu thành .xlsx rồi thả vào khung file nguồn bên dưới.');
  return htmlTables(text);
 });};
 const link=(l:any,className:string,text:string)=><a className={className} href={l.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" onClick={()=>expect(l)} onAuxClick={()=>expect(l)}>{text}</a>;
 const expect=(l:any)=>{setWaiting(l);setFailure('');setMessage('Đang chờ '+name(l)+': trên trang Hub bấm Ctrl+A rồi Ctrl+C, sau đó quay lại đây.');};
 return <details className="manual-hub-reports" open={open||undefined}>
  <summary>Trình duyệt chặn tiện ích? Lấy báo cáo bằng tay, không cần cầu nối</summary>
  <ol>
   <li>{next?link(next,'primary-button manual-report-next','Mở '+name(next)+' trên Hub'):links.length?<strong>Đã nhận đủ {links.length} báo cáo. Kiểm tra bản xem trước bên dưới rồi lưu bộ nguồn.</strong>:<span>Chọn tháng và ít nhất một báo cáo ở trên.</span>}</li>
   <li>Đợi bảng hiện đủ, bấm <kbd>Ctrl</kbd>+<kbd>A</kbd> rồi <kbd>Ctrl</kbd>+<kbd>C</kbd> trên trang Hub.</li>
   <li>Quay lại tab này. Web tự nhận bảng, kiểm tra và thêm vào bộ nguồn; không cần dán hay lưu file. Lần đầu trình duyệt hỏi quyền xem nội dung đã sao chép, chọn <strong>Cho phép</strong>.</li>
  </ol>
  {message&&<p className="import-status" role="status">{message}</p>}
  {failure&&<p className="hub-error" role="alert">{failure}</p>}
  {links.length>1&&<ul className="manual-report-links" aria-label="Các báo cáo cần lấy">{links.map((l:any)=><li key={l.report+l.month}>{link(l,'',name(l))}{taken.includes(l.report+l.month)&&<span className="manual-report-done"> · đã nhận</span>}</li>)}</ul>}
  <details className="manual-report-other" open={blocked||undefined}>
   <summary>Web không tự nhận được? Dán hoặc chọn file</summary>
   <textarea className="manual-report-paste" aria-label="Dán bảng báo cáo Hub vào đây" placeholder="Bấm vào đây rồi Ctrl+V để dán bảng báo cáo Hub" rows={2} value="" readOnly={locked} onChange={()=>{}} onPaste={paste}/>
   <p className="source-note">Có thể <label className="manual-report-file"><input type="file" accept=".html,.htm,.xls" disabled={locked} onChange={e=>{pick(e.target.files?.[0]);e.target.value='';}}/>chọn file .html đã lưu từ trang Hub</label>. Nếu Hub có nút xuất Excel, tải file đó và thả vào khung file nguồn bên dưới.</p>
  </details>
  <p className="source-note">Web chỉ xem nội dung vừa sao chép sau khi bạn mở báo cáo từ đây, và chỉ nhận bảng báo cáo Hub. Dữ liệu lưu trong trình duyệt này.</p>
 </details>;
}
