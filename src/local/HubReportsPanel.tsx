import {useState} from 'react';
import {HUB_REPORTS,reportPeriod} from '../core/hub-report-rules.mjs';
import {defaultReportTarget} from '../core/source-composition.mjs';
import ManualHubReports from './ManualHubReports.tsx';

// The month on the user's clock: in Vietnam it starts 7 hours before UTC.
const thisMonth=(now=new Date())=>now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');

/** Choices for taking Hub reports; each report received goes to onReports(files,range,target). */
export default function HubReportsPanel({disabled=false,datasets=[],currentId,onReports}:any){
 const [month,setMonth]=useState(thisMonth),[history,setHistory]=useState(0),[reports,setReports]=useState(['transfer','export','payment']);
 // null = automatic: a lone report goes to the open batch, a full set starts a new one.
 const [chosen,setChosen]=useState<string|null>(null),usable=datasets.filter((d:any)=>d.usable!==false),openId=usable.some((d:any)=>d.id===currentId)?currentId:'';
 const target=chosen!==null&&(!chosen||usable.some((d:any)=>d.id===chosen))?chosen:defaultReportTarget(reports,openId),range=reportPeriod(month);
 return <section className="hub-reports-panel" aria-label="Lấy báo cáo từ Hub">
  <div className="program-head"><div><h3>Lấy báo cáo từ Hub</h3><p>Chọn tháng và báo cáo, rồi bấm nút: máy tự mở Hub bằng Chrome / Edge đang đăng nhập, lưu báo cáo và web tự nhận. Các nguồn đã lưu có thể dùng lại ở phần trên. Phạm vi North.</p></div></div>
  <div className="hub-report-options">
   <label><span>Tháng tra soát</span><input type="month" min="2000-01" max="2099-12" value={month} disabled={disabled} onChange={e=>setMonth(e.target.value)}/></label>
   <label><span>Báo cáo của các tháng trước</span><select value={history} disabled={disabled} onChange={e=>setHistory(Number(e.target.value))}><option value={0}>Chỉ tháng đang chọn</option><option value={1}>Thêm 1 tháng lịch sử</option><option value={2}>Thêm 2 tháng lịch sử</option></select></label>
   <div><span>Phạm vi</span><strong>North · 1</strong><small>{range?range.from+' → '+range.to:'Chọn tháng hợp lệ'}</small></div>
  </div>
  <div className="hub-report-mapping">{Object.entries(HUB_REPORTS as Record<string,any>).map(([id,report])=><label key={id} className="hub-report-choice"><input type="checkbox" checked={reports.includes(id)} disabled={disabled} onChange={e=>{const on=e.target.checked;setReports(old=>on?[...old,id]:old.filter(r=>r!==id));}}/><strong>{report.label}</strong><span>{report.dateField}</span></label>)}</div>
  <label className="hub-report-target"><span>Thêm báo cáo vào</span><select value={target} disabled={disabled} onChange={e=>setChosen(e.target.value)}><option value="">Bộ nguồn mới</option>{usable.map((d:any)=><option key={d.id} value={d.id}>{d.id===currentId?'Đang mở · ':''}{d.fileName} · {new Date(d.updatedAt??d.createdAt).toLocaleString('vi-VN')}</option>)}</select>
   <small>{target?'Giữ nguyên dữ liệu và kỳ tra soát của bộ nguồn này, chỉ bổ sung các báo cáo vừa lấy. Báo cáo cùng loại, cùng tháng được thay bằng bản mới.':reports.length<3?'Bộ nguồn mới cần đủ 3 loại báo cáo. Để bổ sung báo cáo lẻ, chọn một bộ nguồn đã lưu.':'Tạo bộ nguồn mới từ các báo cáo vừa lấy.'}</small></label>
  <ManualHubReports month={month} history={history} reports={reports} disabled={disabled} onReport={(file:any)=>onReports([file],range??reportPeriod(file.month),target)}/>
  <p className="source-note">PaymentList lọc {(HUB_REPORTS as any).payment.centers.split('_').length} center đã chỉ định và có thể tải lâu theo dữ liệu tháng. Mỗi báo cáo được giữ thành một bản XLSX có thời điểm lấy, bộ lọc và các dòng chi tiết. Nguồn thiếu hóa đơn gốc vẫn CHECK; không dùng báo cáo chuyển tiền để tự xác nhận đã thu đủ.</p>
 </section>;
}
