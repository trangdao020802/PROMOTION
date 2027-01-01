// The sources stay in this browser, so the only reason for a ceiling is the
// time a calculation takes: payment lines of one period, and all related lines.
export const MAX_PERIOD_ROWS=50000,MAX_RELATED_ROWS=150000;
const count=n=>n.toLocaleString('vi-VN'),DAY=86400000,EPOCH=Date.UTC(1899,11,30);
const dateOf=serial=>new Date(EPOCH+Math.floor(serial)*DAY),iso=date=>date.toISOString().slice(0,10);
const shown=serial=>iso(dateOf(serial)).split('-').reverse().join('/');
const same=(value,center)=>String(value??'').trim().toUpperCase()===center.toUpperCase();
export const tooManyLines=lines=>`Kỳ đang chọn có ${count(lines)} dòng thanh toán, vượt mức ${count(MAX_PERIOD_ROWS)} dòng mỗi bộ nguồn. Chọn khoảng ngày ngắn hơn hoặc ít trung tâm hơn.`;
/** Why no payment line falls in the chosen period. An empty period used to read
 * like a row limit; say what the PaymentList holds and, when the dates are the
 * cause, which whole months contain its lines (latest month first). */
export function emptyPeriod(rows,{from,to,center=''}) {
 if(!rows.length)return {message:'PaymentList không có dòng thanh toán nào. Kiểm tra lại file, sheet và dòng tiêu đề đã chọn.'};
 if(rows.some(row=>row.cells.O>=from&&row.cells.O<to+1))return {message:`Trung tâm ${center} không có dòng thanh toán nào từ ${shown(from)} đến ${shown(to)}. Chọn trung tâm khác hoặc để trống để lấy tất cả.`};
 const own=center?rows.filter(row=>same(row.cells.C,center)):[],held=own.length?own:rows;
 let first=Infinity,last=-Infinity;
 for(const row of held){first=Math.min(first,row.cells.O);last=Math.max(last,row.cells.O);}
 const month=(serial,offset,day)=>{const date=dateOf(serial);return iso(new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+offset,day)));};
 const end=month(last,1,0),periods=[{from:month(last,0,1),to:end}];
 if(month(first,0,1)!==periods[0].from)periods.push({from:month(first,0,1),to:end});
 return {message:`Kỳ đang chọn ${shown(from)} → ${shown(to)} không có dòng thanh toán nào. PaymentList${own.length?` của trung tâm ${center}`:''} có ${count(held.length)} dòng, từ ${shown(first)} đến ${shown(last)}. Chọn lại Từ ngày / Đến ngày cho khớp.`,periods};
}
