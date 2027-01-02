import {useMemo,useRef,useState} from 'react';
import {LIST_LIMIT,hubListFile,hubListMonths,listProgramLink} from '../core/hub-program.mjs';
import {detailLinks} from '../core/hub-list-links.mjs';
import {isHubReport} from '../core/pasted-report.mjs';
import {readHubPage,useHubFolder,type HubFolder} from './hub-folder.ts';
import {HubFolderLine,HubProgramButton,startProgram} from './HubProgram.tsx';
import {localFetch as fetch} from './api.mjs';

const monthLabel=(m:string)=>m.split('-').reverse().join('/');
const listLabel=(l:any)=>(l.kind==='contract'?'Contract ':'Deposit ')+monthLabel(l.month);
const vn=(n:number)=>n.toLocaleString('vi-VN');

/**
 * Attaches the contract and deposit links found in every Hub page saved to the
 * folder, as long as Promotion is open. A saved link is never replaced.
 */
export function useHubLinks(onSaved:(links:any[])=>void){
 const [received,setReceived]=useState<Set<string>>(()=>new Set()),[bare,setBare]=useState<string[]>([]),[conflicts,setConflicts]=useState<string[]>([]),[saved,setSaved]=useState(0),[message,setMessage]=useState(''),[error,setError]=useState('');
 const callback=useRef(onSaved);callback.current=onSaved;
 const take=async(file:File)=>{
  const list=hubListFile(file.name);
  try{
   const page=await readHubPage(file),found=detailLinks(page.rows,{wholeRow:!isHubReport(page.tables)});
   if(!list&&!found.links.length)return false;
   let result:any={saved:[],existing:0,conflicts:[]};
   if(found.links.length){
    const res=await fetch('/api/hub-links',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({links:found.links})});
    result=await res.json();if(!res.ok)throw Error(result.error||'Chưa lưu được link vừa nhận.');
    if(result.saved.length){callback.current(result.saved);setSaved(n=>n+result.saved.length);}
   }
   const clash=[...found.conflicts,...result.conflicts];
   if(clash.length)setConflicts(old=>[...new Set([...old,...clash])]);
   if(list){
    setReceived(old=>new Set(old).add(list.key));
    const name=listLabel(list);setBare(old=>[...old.filter(n=>n!==name),...(found.links.length?[]:[name])]);
   }
   setMessage((list?'Danh sách '+listLabel(list):file.name)+': gắn '+vn(result.saved.length)+' link mới'+(result.existing?', '+vn(result.existing)+' mã đã có link':'')+'.');setError('');
   return true;
  }catch(e:any){if(list)setError(e.message);return false;}
 };
 const folder=useHubFolder({recent:true,take});
 return {folder,received,bare,conflicts,saved,message,error};
}
export type HubLinks=ReturnType<typeof useHubLinks>;

/** Starts the program for the lists that hold these codes; call from a click. */
export const startListProgram=(codes:string[])=>startProgram(listProgramLink(hubListMonths(codes).lists));

/** codes: contracts and deposits in the filtered table that have no link yet. */
export function HubLinksPanel({links,codes,onClose}:{links:HubLinks,codes:string[],onClose:()=>void}){
 const plan=useMemo(()=>hubListMonths(codes,links.received),[codes.join('|'),links.received]);
 const next=plan.lists.slice(0,LIST_LIMIT),rest=plan.lists.length-next.length,left=plan.lists.filter(l=>links.received.has(l.key)).flatMap(l=>l.codes),manual=[...plan.unknown,...left];
 return <section className="hub-auto-panel" aria-label="Tự gắn link CT / DEP Hub">
  <div className="hub-panel-heading"><div><h2>Tự gắn link Hub</h2><p>Bấm nút: máy tự mở danh sách Contract / Deposit trên Hub theo tháng của mã, lưu lại, rồi web gắn link chi tiết ghi cùng dòng với mã. Link đã gắn từ trước được giữ nguyên.</p></div><button type="button" className="quiet-button" onClick={onClose}>Đóng</button></div>
  {codes.length?<p>Còn <strong>{vn(codes.length)} mã</strong> CT / DEP đang lọc chưa có link{plan.lists.length?', thuộc '+vn(plan.lists.length)+' danh sách tháng':''}.</p>:<p role="status"><strong>Mọi mã CT / DEP đang lọc đều đã có link.</strong></p>}
  {next.length>0&&<>
   <HubProgramButton intro link={listProgramLink(next)}>{(next.every(l=>links.received.has(l.key))?'Lấy lại ':'Lấy ')+next.length+(rest>0?' danh sách đầu':' danh sách')+' và gắn link'}</HubProgramButton>
   <p className="source-note">{next.slice(0,8).map(l=>listLabel(l)+' ('+vn(l.codes.length)+' mã)').join(' · ')}{next.length>8?' · …':''}{rest>0?'. Còn '+rest+' danh sách nữa, bấm lại nút sau khi lượt này xong':''}.</p>
  </>}
  <HubFolderLine folder={links.folder}/>
  {links.message&&<p className="import-status" role="status">{links.message}</p>}
  {links.error&&<p className="hub-error" role="alert">{links.error}</p>}
  {links.bare.length>0&&<p className="hub-error" role="alert">Hub không ghi link chi tiết trong danh sách {links.bare.join(', ')}. Gửi file nhat-ky.txt trong thư mục Promotion-Hub để được chỉnh đúng trang Hub.</p>}
  {links.conflicts.length>0&&<details className="hub-link-leftover"><summary>{vn(links.conflicts.length)} mã có link khác nhau, chưa thay</summary><p>{links.conflicts.slice(0,200).join(', ')}</p></details>}
  {manual.length>0&&<details className="hub-link-leftover"><summary>{vn(manual.length)} mã cần gắn thủ công</summary><p className="source-note">Danh sách đúng tháng đã nhận nhưng không có mã, hoặc mã không ghi tháng. Mở hồ sơ, chọn Liên kết CT / DEP trên Hub và dán link.</p><p>{manual.slice(0,200).join(', ')}{manual.length>200?' …':''}</p></details>}
 </section>;
}

/** The same for one code, inside its record. */
export function HubLinkButton({ct,folder,disabled=false,children}:{ct:string,folder?:HubFolder,disabled?:boolean,children:any}){
 const link=listProgramLink(hubListMonths([ct]).lists);
 return link?<div className="hub-link-one"><HubProgramButton link={link} disabled={disabled}>{children}</HubProgramButton>{folder&&<HubFolderLine folder={folder}/>}</div>:null;
}
