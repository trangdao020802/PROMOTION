import test from 'node:test';
import assert from 'node:assert/strict';
import {inflateRawSync} from 'node:zlib';
import {readPastedReport,textTables,manualReportLinks,copiedStep,nextReportLink} from '../src/core/pasted-report.mjs';
import {reportWorkbook} from '../src/core/table-exports.mjs';
import {HUB_REPORTS} from '../src/core/hub-report-rules.mjs';
import {hubReportFile} from '../src/core/source-composition.mjs';

// Companies may block browser extensions. The user then copies the report
// table from the Hub page, or saves the page, and hands it to Promotion.
const row=(cells,section='body')=>({section,cells:cells.map(c=>typeof c==='object'?c:{text:String(c)})});
// The workbook parts are deflated: read them before looking for text.
function workbookText(bytes){
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let at=0,out='';
 while(view.getUint32(at,true)===0x04034b50){const method=view.getUint16(at+8,true),size=view.getUint32(at+18,true),start=at+30+view.getUint16(at+26,true)+view.getUint16(at+28,true),data=bytes.subarray(start,start+size);out+=new TextDecoder().decode(method?inflateRawSync(data):data);at=start+size;}
 return out;
}
const PAY=['Payment code','Contract No.','Student ID','Invoice date','VAT Invoice No.','Discount apply'];
const pay=(i,date='04/12/2026')=>['QA-PAY-'+i,'QA26-CT-'+i,'QA'+i,date,'0000'+i,''];
const table=(headers,rows)=>[row(headers,'head'),...rows.map(r=>row(r))];
const read=(tables,more={})=>readPastedReport({tables,outside:'',month:'2026-12',...more});

test('a pasted PaymentList is recognised with its month and every row, without choosing anything',()=>{
 const r=read([table(PAY,[pay(1),pay(2),pay(3)])],{month:'2026-01'});
 assert.deepEqual([r.report,r.month,r.total,r.headers,r.rows[1]],['payment','2026-12',3,PAY,pay(2)]);
 assert.equal(r.proven,false);
 assert.equal(read([table(PAY,[pay(1)])],{outside:'Showing 1 to 1 of 1 entries'}).proven,true);
});

test('Payment By Course and the two-row Transfer header use the same column rules as the bridge',()=>{
 const course=['Contract No.','Student code','Final pay amount contract','Total final payment amount invoice','Contract full date'];
 assert.equal(read([table(course,[['QA26-CT-1','QA1','100','100','2026-12-05']])]).report,'export');
 const rows=[row([{text:'Transfer type',rowSpan:2},{text:'Transfer date',rowSpan:2},{text:'From',colSpan:2},{text:'To',colSpan:2}],'head'),row(['Student ID','Contract/Deposit No','Student ID','Contract No'],'head'),row(['Deposit to contract','04/12/2026','QA1','QA26-DEP-1','QA1','QA26-CT-1'])];
 const moved=read([rows]);
 assert.equal(moved.report,'transfer');assert.deepEqual(moved.headers.slice(2),['From Student ID','From Contract/Deposit No','To Student ID','To Contract No']);
});

test('filters and summaries above the detail header, footers and other tables are left out',()=>{
 const mixed=[row(['Center','Total']),row(['QA1','3']),row(PAY),row(pay(1)),row(pay(2)),row(['','','','','','sum'],'foot')];
 const r=read([[row(['Menu'])],mixed]);
 assert.deepEqual([r.report,r.total,r.rows[0][0]],['payment',2,'QA-PAY-1']);
});

test('an incomplete, mixed or foreign table is refused with the reason',()=>{
 const refuse=(tables,pattern,more)=>assert.throws(()=>read(tables,more),pattern);
 refuse([table(PAY,[pay(1),pay(2)])],/2\/2\.262 dòng/,{outside:'Showing 1 to 2 of 2,262 entries'});
 refuse([table(PAY,[pay(1),pay(2,'01/11/2026')])],/nhiều tháng.*11\/2026.*12\/2026/);
 refuse([table(['Name','Phone'],[['a','b']])],/PaymentList.*Payment By Course.*Transfer/);
 refuse([],/Chưa thấy bảng/);
 refuse([table(PAY,[pay(1),['QA-PAY-2','merged']])],/dòng 2/);
 refuse([table(PAY,[pay(1,'chưa rõ')])],/Invoice date/);
 refuse([table(PAY,[])],/không có dòng/);
 refuse([table(PAY,[pay(1)]),table(PAY,[pay(2)])],/nhiều bảng/);
});

test('a copy whose cells Hub does not let be selected says to save the page instead',()=>{
 const bare=Array.from({length:41},()=>({section:'body',cells:[]}));
 assert.throws(()=>read([bare,bare],{outside:'Showing 1 to 40 of 40 entries'}),/Hub không cho sao chép.*Ctrl\+S/);
 assert.throws(()=>read([[row(['','']),row(['',''])]]),/Hub không cho sao chép/);
 // A table with text is judged by its columns, as before; the filter form of the page does not count.
 assert.throws(()=>read([table(['Name','Phone'],[['a','b']]),[row([''])]]),/không phải/);
 assert.equal(read([bare,table(PAY,[pay(1)])]).total,1);
});

test('an explicit empty Hub report is kept for the chosen month',()=>{
 const r=read([[row(PAY,'head'),row([{text:'No data available in table',colSpan:6}])]]);
 assert.deepEqual([r.report,r.month,r.total,r.monthAssumed],['payment','2026-12',0,false]);
});

test('Payment By Course without its date column takes the chosen month and says so',()=>{
 const headers=['Contract No.','Student code','Final pay amount contract','Total final payment amount invoice','Invoice date'];
 const r=read([table(headers,[['QA26-CT-1','QA1','100','100','05/11/2026']])],{month:'2026-12'});
 assert.deepEqual([r.report,r.month,r.monthAssumed],['export','2026-12',true]);
});

test('plain tab-separated text works when the clipboard has no table',()=>{
 const {tables,outside}=textTables(['PaymentList','Showing 1 to 2 of 2 entries',PAY.join('\t'),pay(1).join('\t'),pay(2).join('\t')].join('\r\n'));
 const r=read(tables,{outside});assert.deepEqual([r.report,r.total,r.proven,r.rows[0].length],['payment',2,true,6]);
});

test('the pasted report becomes the same workbook name as the bridge and records how it was taken',async()=>{
 const r=read([table(PAY,[pay(1)])]),file=await reportWorkbook({...r,capturedAt:'2026-12-30T08:00:00.000Z'},r.report,r.month,HUB_REPORTS[r.report]);
 assert.deepEqual(hubReportFile(file.fileName),{report:'payment',month:'2026-12'});assert.equal(file.total,1);
 const text=workbookText(file.bytes);assert.match(text,/chưa kiểm tra/);assert.match(text,/QA-PAY-1/);assert.doesNotMatch(text,/North \(1\)/);
});

test('manual links open the exact month, region and centers with every row on one page',()=>{
 const links=manualReportLinks('2026-12',1,['payment','transfer']);
 assert.deepEqual(links.map(l=>l.report+' '+l.month),['transfer 2026-12','payment 2026-12','payment 2026-11','transfer 2026-11']);
 const url=new URL(links[1].url);
 assert.equal(url.origin+url.pathname,'https://hub24.apollo.vn:7777/report/PaymentList');
 assert.deepEqual(['fromDate','toDate','region','ps'].map(k=>url.searchParams.get(k)),['2026-12-01','2026-12-31','1','10000']);
 assert.equal(url.searchParams.get('centers').split('_').length,14);
 assert.deepEqual(manualReportLinks('',0,['payment']),[]);
});

test('coming back to Promotion reads a newly copied table once and ignores anything else',()=>{
 const table='<table><tr><td>Payment code</td></tr></table>',first=copiedStep({html:table,text:'Payment code'},'');
 assert.equal(first.kind,'read');
 assert.equal(copiedStep({html:table,text:'Payment code'},first.signature).kind,'same');
 assert.equal(copiedStep({html:table.replace('code','no'),text:'Payment no'},first.signature).kind,'read');
 assert.equal(copiedStep({html:'',text:'a\tb\nc\td'},'').kind,'read');
 for(const other of [{html:'',text:''},{html:'<p>note</p>',text:'mật khẩu riêng'},{html:'',text:'một dòng chữ'}])assert.deepEqual(copiedStep(other,''),{kind:'none',signature:''});
});

test('the next report to open is the first one not received yet',()=>{
 const links=manualReportLinks('2026-12',0,['transfer','export','payment']);
 assert.equal(nextReportLink(links,[]).report,links[0].report);
 assert.equal(nextReportLink(links,[links[0].report+links[0].month]).report,links[1].report);
 assert.equal(nextReportLink(links,links.map(l=>l.report+l.month)),null);
});
