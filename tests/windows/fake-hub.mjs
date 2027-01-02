// A made-up Hub for the Windows test: same addresses, no real data. As on the
// real site, the page opens with the cursor in a filter box, the rows arrive
// later, and cells cannot be selected (so a copy has rows without text). The first
// page has nothing else to put the cursor on, so leaving the box leaves the page.
import https from 'node:https';
import fs from 'node:fs';

const rows=(n,cells)=>Array.from({length:n},(_,i)=>'<tr>'+cells(i+1).map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('');
const head=cells=>'<tr>'+cells.map(c=>'<th>'+c+'</th>').join('')+'</tr>';
const code=i=>'QA2701-CT-'+String(i).padStart(6,'0');
const pages={
 '/report/TransferPaymentList':{blocked:true,n:40,table:'<table><thead><tr><th rowspan="2">Transfer type</th><th rowspan="2">Transfer date</th><th colspan="2">From</th><th colspan="2">To</th></tr>'+head(['Student ID','Contract/Deposit No','Student ID','Contract No'])+'</thead><tbody>'+rows(40,i=>['Transfer fee','05/01/2027','QA'+i,'QA2612-CT-'+String(i).padStart(6,'0'),'QA'+i,code(i)])+'</tbody></table>'},
 '/report/PaymentByCourse':{blocked:false,n:12,menu:'<a href="#menu">Menu</a>',table:'<table><thead>'+head(['Contract No.','Student code','Final pay amount contract','Total final payment amount invoice','Contract full date'])+'</thead><tbody>'+rows(12,i=>[code(i),'QA'+i,'1000000','1000000','2027-01-05'])+'</tbody></table>'},
 '/contract/list':{blocked:true,n:25,menu:'<a href="#menu">Menu</a>',table:'<table><thead>'+head(['Contract No','Student name','Final amount','Paid amount','Remain amount'])+'</thead><tbody>'+rows(25,i=>['<a class="link" href="/contract/detail/'+(9000+i)+'">'+code(i)+'</a>','Học viên giả '+i,'1.000.000','400.000','600.000'])+'</tbody></table>'},
};
const html=p=>`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Hub24</title><style>${p.blocked?'table{user-select:none}':''}</style></head><body><h1>Hub giả để kiểm thử</h1><input id="filter" autofocus placeholder="Search">${p.menu||''}<div id="list">Loading…</div><script>document.getElementById('filter').focus();setTimeout(()=>{document.getElementById('list').innerHTML=${JSON.stringify(p.table+'<div>Showing 1 to '+p.n+' of '+p.n+' entries</div>')};},4000);</script></body></html>`;
https.createServer({pfx:fs.readFileSync(process.argv[2]),passphrase:process.argv[3]},(req,res)=>{
 const page=pages[new URL(req.url,'https://hub').pathname];console.log(req.url);
 res.writeHead(page?200:404,{'Content-Type':'text/html; charset=utf-8'});res.end(page?html(page):'');
}).listen(7777,'127.0.0.1',()=>console.log('ready'));
