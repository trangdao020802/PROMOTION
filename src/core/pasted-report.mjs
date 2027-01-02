// Hub reports taken by hand: the user copies the report table (or saves the
// page) in their own Hub tab and gives it to Promotion.
import {HUB_REPORTS,MAX_REPORT_ROWS,MAX_REPORT_BYTES,detailHeaders,flattenHeaders,reportDateStatus,reportPeriod,reportURL} from './hub-report-rules.mjs';
import {hubReportPlan} from './source-composition.mjs';

const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const vn=n=>n.toLocaleString('vi-VN');
const monthLabel=month=>month.split('-').reverse().join('/');
const REPORT_NAMES=['payment','export','transfer'].map(r=>HUB_REPORTS[r].label).join(', ');
const NO_DATA=/no\s+(?:matching\s+)?(?:data|records?|results?)|không\s+(?:có|tìm thấy)\s+(?:dữ liệu|kết quả)/i;

/** Hub pages for the chosen months, opened by the user; every row on one page. */
export function manualReportLinks(month,history=0,reports=['transfer','export','payment']){
 if(!reportPeriod(month)||!reports.length)return [];
 return hubReportPlan(month,history,reports).map(({report,month})=>({report,month,label:HUB_REPORTS[report].label,url:reportURL(report,month,MAX_REPORT_ROWS)}));
}

/** First report of the plan that has not been received; taken: report+month keys. */
export const nextReportLink=(links,taken)=>links.find(l=>!taken.includes(l.report+l.month))??null;

/**
 * What to do with the copied content when the user returns from Hub: only a
 * table that has not been looked at yet is read; other content is left alone.
 */
export function copiedStep({html='',text=''},seen){
 const source=/<table[\s>]/i.test(html)?html:/\t/.test(text)?text:'';
 if(!source)return {kind:'none',signature:''};
 let hash=2166136261;for(let i=0;i<source.length;i++)hash=Math.imul(hash^source.charCodeAt(i),16777619);
 const signature=source.length+':'+(hash>>>0);
 return {kind:signature===seen?'same':'read',signature};
}

/** Tab-separated text, for a clipboard that carries no HTML table. */
export function textTables(text){
 const lines=String(text??'').split(/\r?\n/),rows=lines.filter(l=>l.includes('\t'));
 return {tables:rows.length?[rows.map(l=>({section:'body',cells:l.split('\t').map(text=>({text:text.trim()}))}))]:[],outside:lines.filter(l=>!l.includes('\t')).join('\n')};
}

/** Row count stated by the Hub page, else null. */
function statedTotal(text){
 for(const rx of [/\bof\s+([\d., ]*\d)\s+(?:entries|records?|rows?)\b/i,/(?:tổng(?:\s+số)?|total)\s*(?:records?|rows?|entries|bản ghi|dòng)\s*:?\s*([\d., ]*\d)/i]){
  const found=rx.exec(String(text??''))?.[1].trim();
  if(found&&/^\d+(?:[., ]\d{3})*$/.test(found))return Number(found.replace(/[., ]/g,''));
 }
 return null;
}

// The detail header can follow filter and summary rows in the same table.
function findHeader(rows){
 const read=(start,size)=>{
  const part=rows.slice(start,start+size);if(part.length<size)return null;
  let headers;try{headers=flattenHeaders(part.map(r=>r.cells));}catch{return null;}
  const report=Object.keys(HUB_REPORTS).find(r=>detailHeaders(headers,r));
  return report?{report,headers,end:start+size}:null;
 };
 const head=rows.findIndex(r=>r.section!=='head');
 if(head>0&&head<=8){const found=read(0,head);if(found)return found;}
 for(let start=0;start<rows.length;start++){
  if(start>=8){const labels=rows[start].cells.map(c=>norm(c.text));if(!labels.includes('invoicedate')||!labels.includes('vatinvoiceno'))continue;}
  for(let size=1;size<=(start<8?8-start:1);size++){const found=read(start,size);if(found)return found;}
 }
 return null;
}

/** Whether one of the tables is a Hub report (not a contract or deposit list). */
export const isHubReport=tables=>(tables??[]).some(rows=>!!findHeader(rows));

function monthsOf(headers,rows,report){
 const name=norm(HUB_REPORTS[report].dateField),column=headers.findIndex(h=>norm(h)===name);
 if(column<0)return null;
 return [...new Set(rows.map((row,i)=>{
  const text=row[column].trim(),iso=/^(20\d{2})-(\d{2})-\d{2}/.exec(text),dmy=/^\d{1,2}[-/](\d{1,2})[-/](20\d{2})\b/.exec(text);
  if(!iso&&!dmy)throw Error(`Cột ${HUB_REPORTS[report].dateField} ở dòng ${i+1} chưa có ngày đọc được; chưa nhập báo cáo.`);
  return iso?iso[1]+'-'+iso[2]:dmy[2]+'-'+dmy[1].padStart(2,'0');
 }))].sort();
}

// Hub may forbid selecting its table: the copy then keeps the rows without any cell text.
const unreadable=rows=>rows.length>1&&rows.every(r=>r.cells.every(c=>!String(c.text??'').trim()));

/**
 * tables: [[{section:'head'|'body'|'foot',cells:[{text,colSpan,rowSpan}]}]];
 * outside: page text around the tables; month: the month chosen on screen.
 * Throws a message for the user instead of accepting a partial report.
 */
export function readPastedReport({tables=[],outside='',month=''}){
 if(!tables.some(t=>t.length))throw Error('Chưa thấy bảng nào trong nội dung vừa nhận. Trên trang báo cáo Hub, đợi bảng hiện đủ rồi bấm Ctrl+A, Ctrl+C.');
 let found=tables.map(rows=>{const header=findHeader(rows);return header&&{...header,body:rows.slice(header.end).filter(r=>r.section==='body')};}).filter(Boolean);
 if(!found.length&&tables.some(unreadable))throw Error('Hub không cho sao chép chữ trong bảng này, nên phần vừa nhận chỉ có dòng trống. Trên trang báo cáo Hub bấm Ctrl+S, chọn kiểu “Webpage, Complete”, lưu lại, rồi chọn file .html đó ở mục “Dán hoặc chọn file” bên dưới.');
 if(!found.length)throw Error(`Bảng này không phải ${REPORT_NAMES}, hoặc phần sao chép thiếu dòng tiêu đề. Bấm Ctrl+A trên trang báo cáo rồi sao chép lại.`);
 if(found.some(f=>f.body.length))found=found.filter(f=>f.body.length);
 if(found.length>1)throw Error('Trang có nhiều bảng chi tiết báo cáo. Dán từng báo cáo một.');
 const {report,headers,body}=found[0],label=HUB_REPORTS[report].label,rows=[];
 let empty=false,size=0;
 for(const row of body){
  const cells=row.cells;
  if(cells.length===1&&NO_DATA.test(cells[0].text)){empty=true;continue;}
  if(cells.length!==headers.length||cells.some(c=>(c.colSpan??1)!==1||(c.rowSpan??1)!==1))throw Error(`${label}: dòng ${rows.length+1} có ${cells.length} ô, tiêu đề có ${headers.length} cột. Chưa nhập báo cáo; hãy sao chép lại cả trang bằng Ctrl+A.`);
  const values=cells.map(c=>String(c.text??''));size+=values.reduce((n,v)=>n+v.length,0);
  if(rows.length>=MAX_REPORT_ROWS||size>MAX_REPORT_BYTES)throw Error(`${label}: vượt ${vn(MAX_REPORT_ROWS)} dòng hoặc 12 MB. Chọn khoảng ngày nhỏ hơn trên Hub.`);
  rows.push(values);
 }
 const stated=statedTotal(outside);
 if(stated!==null&&stated!==rows.length)throw Error(`${label}: mới có ${vn(rows.length)}/${vn(stated)} dòng Hub đang ghi. Mở báo cáo bằng link ở bước 1 để hiện đủ dòng trên một trang, rồi sao chép lại.`);
 if(!rows.length&&!empty)throw Error(`${label}: bảng không có dòng dữ liệu. Đợi Hub tải xong rồi sao chép lại.`);
 const months=rows.length?monthsOf(headers,rows,report):null;
 if(months?.length>1)throw Error(`${label}: bảng có nhiều tháng (${months.map(monthLabel).join(', ')}). Lấy từng tháng một.`);
 const actual=months?.[0]??month;
 if(!reportPeriod(actual))throw Error('Chọn tháng tra soát trước khi dán báo cáo này.');
 if(!['ok','not_rendered'].includes(reportDateStatus(headers,rows,report,actual)))throw Error(`${label}: cột ${HUB_REPORTS[report].dateField} không khớp tháng ${monthLabel(actual)}; chưa nhập báo cáo.`);
 return {report,month:actual,monthAssumed:rows.length>0&&!months,headers,rows,total:rows.length,proven:stated!==null,manual:true};
}
