import {useEffect,useState,useSyncExternalStore} from 'react';
import {REPORT_PROGRAM_EDITION,REPORT_PROGRAM_FILE} from '../core/hub-program.mjs';
import {canPickFolder,pickFolder,resumeFolder,type HubFolder} from './hub-folder.ts';
import {assetPath} from './paths.mjs';

// Set once the program answered a click here, so the setup steps stay closed.
const READY='promotion-hub-program:edition';
const ready=()=>{try{return localStorage.getItem(READY)===String(REPORT_PROGRAM_EDITION);}catch{return false;}};
const remember=(on:boolean)=>{try{if(on)localStorage.setItem(READY,String(REPORT_PROGRAM_EDITION));else localStorage.removeItem(READY);}catch{}};
export const onWindows=()=>/win/i.test((navigator as any).userAgentData?.platform||navigator.platform||'');

type Launch={link:string,state:''|'starting'|'opened'|'silent'};
let launch:Launch={link:'',state:''};
const listeners=new Set<()=>void>();
const show=(next:Launch)=>{launch=next;listeners.forEach(f=>f());};
const subscribe=(f:()=>void)=>{listeners.add(f);return ()=>{listeners.delete(f);};};

/**
 * Asks Windows to start the report program; call it straight from a click. The
 * page is not told whether that worked, only that the browser's question or the
 * program's window took the focus. A link nobody handles does nothing.
 */
export function startProgram(link:string){
 if(!link||launch.state==='starting')return;
 const frame=document.createElement('iframe');let timer=0;
 const done=(state:'opened'|'silent')=>{clearTimeout(timer);window.removeEventListener('blur',opened);if(state==='opened')remember(true);show({link,state});};
 const opened=()=>done('opened');
 show({link,state:'starting'});
 window.addEventListener('blur',opened);timer=window.setTimeout(()=>done(document.hasFocus()?'silent':'opened'),3000);
 // A hidden frame keeps this page in place whatever the browser does with the link.
 frame.hidden=true;frame.src=link;document.body.append(frame);setTimeout(()=>frame.remove(),60000);
}

// intro: show the setup steps before the first start on this computer.
export function HubProgramButton({link,disabled=false,intro=false,children}:{link:string,disabled?:boolean,intro?:boolean,children:any}){
 const now=useSyncExternalStore(subscribe,()=>launch,()=>launch),mine=!!link&&now.link===link?now.state:'',[setup,setSetup]=useState(()=>intro&&!ready());
 useEffect(()=>{if(mine==='opened')setSetup(false);if(mine==='silent')setSetup(true);},[mine]);
 const windows=onWindows();
 return <div className="hub-program">
  <button type="button" className="primary-button hub-program-start" disabled={disabled||!link||!windows||now.state==='starting'} onClick={()=>startProgram(link)}>{children}</button>
  {!windows&&<p className="source-note">Nút này chạy trên máy Windows có Chrome hoặc Edge.</p>}
  {mine==='starting'&&<p className="import-status" role="status">Đang gọi chương trình… Nếu trình duyệt hỏi, chọn <strong>Mở (Open)</strong>.</p>}
  {mine==='opened'&&<p className="import-status" role="status">Đã gọi chương trình. Chương trình tự mở Hub và lưu file; đừng gõ phím khi nó đang chép bảng. Không thấy cửa sổ chương trình? <button type="button" className="manual-report-change" onClick={()=>setSetup(true)}>Xem cách cài</button></p>}
  {mine==='silent'&&<p className="hub-error" role="alert">Chưa mở được chương trình trên máy này. Làm các bước cài bên dưới một lần, rồi bấm lại nút.</p>}
  {windows&&<details className="hub-program-setup" open={setup} onToggle={e=>setSetup(e.currentTarget.open)}>
   <summary>Lần đầu trên máy này: cài một lần</summary>
   <ol>
    <li><a href={assetPath(REPORT_PROGRAM_FILE)} download>Tải chương trình (bản {REPORT_PROGRAM_EDITION})</a>. Máy đã chạy bản cũ cũng cần làm lại bước này.</li>
    <li>Mở thư mục Tải xuống, bấm chuột phải vào file vừa tải, chọn <strong>Run with PowerShell</strong>. Khi cửa sổ báo đã cài xong thì đóng lại.</li>
    <li>Quay lại đây bấm nút ở trên. Trình duyệt hỏi mở Windows PowerShell: tích <strong>Luôn cho phép (Always allow)</strong> rồi chọn <strong>Mở (Open)</strong>.</li>
   </ol>
   <p className="source-note">Từ lần sau chỉ cần bấm nút. Không cần quyền quản trị; nếu Windows không cho chạy, máy đang bị công ty chặn PowerShell: hỏi IT. Muốn gỡ: chạy lại file đó và gõ XOA.</p>
  </details>}
 </div>;
}

/** Which folder Promotion takes the saved files from, or how to choose it. */
export function HubFolderLine({folder}:{folder:HubFolder}){
 const change=<button type="button" className="manual-report-change" onClick={()=>void pickFolder()}>Đổi thư mục</button>;
 return <div className="hub-folder-line">
  {folder.watching?<p>Đang nhận file từ thư mục <strong>{folder.name}</strong>{folder.count?' · đã nhận '+folder.count+' file':''}. {!folder.count&&<button type="button" className="manual-report-change" onClick={()=>folder.again()}>Nhận file đã lưu trong 2 giờ qua</button>} {change}</p>
   :folder.waiting?<p><button type="button" className="secondary-button" onClick={()=>void resumeFolder()}>Cho web nhận file từ thư mục {folder.name}</button> {change}</p>
   :canPickFolder()?<p><button type="button" className="secondary-button" onClick={()=>void pickFolder()}>Chọn thư mục Promotion-Hub</button> trong Documents, để web tự nhận file chương trình lưu. Chỉ chọn một lần.</p>
   :<p>Trình duyệt này không cho web tự nhận file. Dùng Chrome hoặc Edge, hoặc chọn file .html bằng tay khi tải bộ nguồn.</p>}
  {folder.error&&<p className="hub-error" role="alert">{folder.error}</p>}
 </div>;
}
