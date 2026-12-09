import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {build} from 'esbuild';
import {backgroundRuntime} from './helpers/existing-hub-runtime.mjs';
import {projectContractAmounts,mergeContractAmounts,amountsFromTable,filterContractAmounts,contractAmountsReadable,hubMoney} from '../src/core/hub-contract-amounts.mjs';
import {amountGroups,readContractAmounts} from '../src/local/hub-contract-amounts-bridge.mjs';
import {HUB_BRIDGE_VERSION} from '../src/core/hub-bridge-version.mjs';
const origin='https://hub24.apollo.vn:7777',channel='promotion-hub/existing-tab/v1';
const load=(context,names)=>{for(const name of names)vm.runInContext(fs.readFileSync(new URL('../reference/hub/'+name,import.meta.url),'utf8'),context);};
const drain=async()=>{for(let i=0;i<40;i++)await Promise.resolve();};
const SITE='https://promotion-installment.trangdao2802.chatgpt.site';
const A='QA2610-CT-000101',B='QA2610-CT-000102',C='QA2610-CT-000103';
const list=()=>[
 {ContractId:9101,ContractNo:A,StudentCode:'QA-S1',StudentName:'Học viên Một',FinalAmount:12000000,PaidAmount:7000000,RemainAmount:5000000,CenterId:87,Phone:'PRIVATE-DO-NOT-COPY'},
 {ContractId:9102,ContractNo:B,StudentCode:'QA-S2',StudentName:'Học viên Hai',FinalAmount:'9.600.000',PaidAmount:'9,600,000',RemainAmount:0,CenterId:87,Phone:'PRIVATE-DO-NOT-COPY'},
 {ContractId:9199,ContractNo:'QA2610-CT-000199',StudentCode:'QA-OTHER',StudentName:'Không yêu cầu',FinalAmount:1,PaidAmount:1,RemainAmount:0},
];

test('Hub money values accept JSON numbers and Vietnamese or English formatted text',()=>{
 for(const [value,expected]of [[7000000,7000000],['9.600.000',9600000],['9,600,000',9600000],['1.234.567 ₫',1234567],['1,234,567.50',1234567.5],['-250.000',-250000],['0',0]])assert.equal(hubMoney(value),expected,String(value));
 for(const value of ['','abc','12/10/2026',true,null,undefined,'1e20',Infinity])assert.equal(hubMoney(value),null,String(value));
});

test('the paid field of the Contract list response is recognised by name and travels with each CT amount',()=>{
 const result=projectContractAmounts(list());
 assert.deepEqual(result.fields,{paid:'PaidAmount',total:'FinalAmount',remaining:'RemainAmount',student:'StudentCode',studentName:'StudentName'});
 assert.equal(result.derived,false);assert.equal(result.count,3);
 assert.deepEqual(result.rows.find(r=>r.ct===B),{ct:B,paid:9600000,total:9600000,remaining:0,student:'QA-S2',studentName:'Học viên Hai'});
 assert.ok(!JSON.stringify(result).includes('PRIVATE-DO-NOT-COPY'));
 // Wrapped responses and lower-case keys are read the same way.
 assert.equal(projectContractAmounts({Data:{ListData:list()}}).rows.length,3);
 // Without a paid field, Final − Remain is the paid amount and is marked as derived.
 const derived=projectContractAmounts(list().map(({PaidAmount,...r})=>r));
 assert.equal(derived.fields.paid,null);assert.equal(derived.derived,true);assert.equal(derived.rows[0].paid,7000000);assert.ok(contractAmountsReadable(derived));
 // No recognisable money field: only field names are reported for diagnosis.
 const unknown=projectContractAmounts([{ContractId:1,ContractNo:A,Tien1:5,Tien2:6}]);
 assert.equal(contractAmountsReadable(unknown),false);assert.deepEqual(unknown.numericKeys,['ContractId','Tien1','Tien2']);
 // Two candidate paid fields are ambiguous and are not guessed.
 assert.equal(projectContractAmounts([{ContractNo:A,PaidCash:1,PaidTransfer:2}]).fields.paid,null);
 assert.equal(projectContractAmounts('not json'),null);
});

test('several Contract list responses merge by CT and a rendered table is read from its headers',()=>{
 const first=projectContractAmounts(list().slice(0,1)),second=projectContractAmounts(list().slice(1));
 const merged=mergeContractAmounts(first,second);assert.equal(merged.rows.length,3);assert.equal(merged.count,3);assert.equal(merged.fields.paid,'PaidAmount');
 const table=amountsFromTable({headers:['STT','Contract No.','Mã học viên','Học viên','Giá trị hợp đồng','Đã đóng','Còn lại'],rows:[['1',A+' ','QA-S1','Học viên Một','12.000.000','7.000.000','5.000.000'],['2','QA2610-CT-000102','QA-S2','Học viên Hai','9.600.000','9.600.000','0'],['','Tổng','','','','','']]});
 assert.equal(table.fields.paid,'Đã đóng');assert.equal(table.rows.length,2);assert.equal(table.rows[0].paid,7000000);assert.equal(table.rows[0].student,'QA-S1');assert.equal(table.rows[1].total,9600000);
 const derived=amountsFromTable({headers:['Contract No','Total amount','Remain'],rows:[[A,'12,000,000','2,000,000']]});assert.equal(derived.derived,true);assert.equal(derived.rows[0].paid,10000000);
 assert.equal(contractAmountsReadable(amountsFromTable({headers:['Contract No','Ghi chú'],rows:[[A,'x']]})),false);
});

test('amounts are validated and limited to the requested CTs at each hop',()=>{
 const value=projectContractAmounts(list()),filtered=filterContractAmounts(value,[A,B,C]);
 assert.deepEqual(filtered.rows.map(r=>r.ct),[A,B]);assert.equal(filtered.fields.paid,'PaidAmount');
 for(const bad of [{...value,source:'guess'},{...value,rows:[{...value.rows[0],paid:'7000000'}]},{...value,rows:[{...value.rows[0],ct:'NOT-A-CODE'}]},{...value,fields:{...value.fields,paid:'<b>x</b>'}},{...value,rows:[{...value.rows[0],student:'bad student!'}]}])assert.equal(filterContractAmounts(bad,[A]),null);
 assert.equal(filterContractAmounts(null,[A]),null);
});

function managedMain(codes){
 const messages=[],listeners=[];
 const indexURL=()=>{const I=context.PromotionHubIndex;return I.indexURL(codes,'qa-main');};
 const response=(url,value)=>{const bytes=new TextEncoder().encode(JSON.stringify(value));return {ok:true,url,body:{getReader:()=>{let read=false;return {read:async()=>read?{done:true}:(read=true,{done:false,value:bytes}),cancel:async()=>{}};}},clone(){return response(url,value);}};};
 const context=vm.createContext({URL,Date,Promise,WeakMap,TextDecoder,TextEncoder,AbortController,console,setTimeout,clearTimeout,location:{origin,pathname:'/contract/list',href:''}});
 context.window={name:'promotion-hub-read:qa-main',fetch:async url=>response(url,list()),XMLHttpRequest:class{open(){}addEventListener(){}},addEventListener:(type,fn)=>{if(type==='message')listeners.push(fn);},postMessage:m=>messages.push(m)};
 context.window.parent={postMessage:m=>messages.push(m)};context.window.top={};
 load(context,['core.js','index-core.js','course-core.js','course-network-core.js']);
 context.location.href=indexURL();
 load(context,['reuse-agent-main.js']);
 const send=m=>listeners.forEach(fn=>fn({source:context.window.parent,origin,data:{channel,id:'qa-main',...m}}));
 return {context,messages,send};
}
test('the hidden Contract list frame projects pairs and amounts of the page\'s own GetAllContracts response',async()=>{
 const r=managedMain([A,B]);
 await r.context.window.fetch(origin+'/api/Contract/GetAllContracts?startDate=2026-10-01&endDate=2026-10-31');await drain();
 r.send({type:'activate',codes:[A,B]});
 const index=r.messages.filter(m=>m.type==='index').at(-1);assert.ok(index,JSON.stringify(r.messages));
 assert.equal(index.amounts.fields.paid,'PaidAmount');assert.equal(index.amounts.rows.length,3);assert.ok(index.pairs.some(p=>p.ct===A&&p.id==='9101'));
 assert.ok(!JSON.stringify(index).includes('PRIVATE-DO-NOT-COPY'));
});

function broker(){
 let clock=0,next=1;const listeners=[],timers=new Map(),deadlines=new Map(),messages=[],posts=[],frames=[];
 let tables=[];const root={querySelectorAll:s=>s==='table'?tables:[]};
 class Clock extends Date{static now(){return clock;}}
 const context=vm.createContext({URL,Date:Clock,Promise,Set,Map,console,crypto:{randomUUID:()=> 'qa-agent'},location:{origin,pathname:'/home',href:origin+'/home'},setInterval:fn=>{const id=next++;timers.set(id,fn);return id;},clearInterval:id=>timers.delete(id),setTimeout:(fn,ms=0)=>{const id=next++;timers.set(id,fn);deadlines.set(id,clock+ms);return id;},clearTimeout:id=>{deadlines.delete(id);timers.delete(id);},fetch:()=>{throw Error('An amounts read must not fetch inert HTML');},DOMParser:class{}});
 context.window={addEventListener:(type,fn)=>listeners.push({type,fn}),postMessage:m=>posts.push(m)};context.window.top=context.window;
 context.document={documentElement:{appendChild:e=>frames.push(e)},createElement:()=>{const e={style:{},setAttribute:(k,v)=>{e[k]=v;},addEventListener:(type,fn)=>{e[type]=fn;},remove:()=>{e.removed=true;},contentDocument:root,contentWindow:{location:{href:'about:blank'},postMessage:m=>posts.push(m)}};return e;}};
 const chromeMessages=[];context.chrome={runtime:{id:'qa-extension',sendMessage:async m=>{messages.push(m);return {};},onMessage:{addListener:fn=>chromeMessages.push(fn)}}};
 load(context,['core.js','report-core.js','voucher-core.js','index-core.js','course-core.js','course-network-core.js','reuse-agent.js']);
 const send=m=>{let reply;chromeMessages[0](m,{id:'qa-extension'},v=>{reply=v;});return reply;};
 const packet=(m,source)=>listeners.filter(l=>l.type==='message').forEach(l=>l.fn({source,origin,data:{channel,id:'qa-isolated',...m}}));
 const tick=ms=>{clock+=ms;for(const [id,fn]of [...timers]){if(!timers.has(id)||deadlines.has(id)&&clock<deadlines.get(id))continue;if(deadlines.has(id)){deadlines.delete(id);timers.delete(id);}fn();}};
 return {context,send,packet,tick,messages,posts,frames,setTables:v=>{tables=v;}};
}
const cellTable=(headers,rows)=>({getClientRects:()=>[{}],hidden:false,getAttribute:()=>null,querySelector:s=>s==='thead'?{textContent:headers.join(' ')}:null,
 querySelectorAll:s=>s==='th'||s==='thead th'?headers.map(h=>({textContent:h})):s==='tbody tr'?rows.map(cells=>({querySelectorAll:q=>q==='td'?cells.map(c=>({textContent:c})):[]})):s==='tbody a[href]'?[]:[]});
test('a paid-amount read uses the running list page and returns only the requested CTs with their Hub field',()=>{
 const r=broker(),codes=[A,B,C];
 assert.equal(r.send({type:'hub-agent-run',id:'qa-isolated',agentKey:'qa-agent',kind:'index',codes,amounts:true}).accepted,true);
 assert.equal(r.frames.length,1,'the amounts read starts the managed list frame at once');
 const f=r.frames[0];f.contentWindow.location.href=r.context.PromotionHubIndex.indexURL(codes,'qa-isolated');f.load();
 assert.equal(r.messages.length,0);assert.ok(r.posts.some(p=>p.type==='activate'));
 const amounts=projectContractAmounts(list());
 r.packet({type:'index',pairs:[{ct:A,id:'9101'},{ct:B,id:'9102'}],conflicts:[],amounts},f.contentWindow);
 const done=r.messages.find(m=>m.type==='agent-complete');assert.ok(done,JSON.stringify(r.messages));
 assert.equal(JSON.stringify(done.amounts.rows.map(x=>x.ct)),JSON.stringify([A,B]));assert.equal(done.amounts.fields.paid,'PaidAmount');assert.equal(done.links.length,2);assert.equal(f.removed,true);
});
test('without a paid field in the response the rendered list table supplies the amounts, else field names are reported',()=>{
 for(const withTable of [true,false]){
  const r=broker(),codes=[A,B];r.send({type:'hub-agent-run',id:'qa-isolated',agentKey:'qa-agent',kind:'index',codes,amounts:true});
  const f=r.frames[0];f.contentWindow.location.href=r.context.PromotionHubIndex.indexURL(codes,'qa-isolated');f.load();
  if(withTable)r.setTables([cellTable(['Contract No.','Học viên','Đã đóng'],[[A,'Học viên Một','7.000.000'],[B,'Học viên Hai','9.600.000']])]);
  r.packet({type:'index',pairs:[{ct:A,id:'9101'}],conflicts:[],amounts:projectContractAmounts([{ContractNo:A,ContractId:9101,Tien1:5}])},f.contentWindow);
  assert.equal(r.messages.length,0,'waits for the table to render the response');
  r.tick(2100);
  const done=r.messages.find(m=>m.type==='agent-complete');assert.ok(done);
  if(withTable){assert.equal(done.amounts.source,'table');assert.equal(done.amounts.fields.paid,'Đã đóng');assert.equal(done.amounts.rows.find(x=>x.ct===B).paid,9600000);}
  else{assert.equal(contractAmountsReadable(done.amounts),false);assert.equal(JSON.stringify(done.amounts.numericKeys),JSON.stringify(['ContractId','Tien1']));}
 }
});

test('the background accepts paid-amount reads only for CT lists and returns validated amounts with the links',async()=>{
 const r=backgroundRuntime();
 assert.match((await r.send({type:'index-start',id:'qa-dep',codes:['QA2610-DEP-000004'],amounts:true})).error,/danh sách CT/);
 await r.send({type:'index-start',id:'qa-paid',codes:[A,B],amounts:true});assert.equal(r.store.job.amounts,true);assert.equal(r.store.job.expires>Date.now()+100000,true);
 assert.equal(r.messages.find(m=>m.type==='hub-agent-run').amounts,true);
 const amounts=projectContractAmounts(list());
 await r.send({type:'agent-complete',id:'qa-paid',agentKey:'qa-agent',links:[{ct:A,url:origin+'/contract/detail/9101'}],amounts},20,r.tabs[0].url);
 const result=r.messages.find(m=>m.type==='index-result');assert.ok(result);assert.equal(JSON.stringify(result.amounts.rows.map(x=>x.ct)),JSON.stringify([A,B]));assert.equal(r.store.job,undefined);
 // A plain link read keeps its old result shape.
 const plain=backgroundRuntime();await plain.send({type:'index-start',id:'qa-links',codes:[A]});await plain.send({type:'agent-complete',id:'qa-links',agentKey:'qa-agent',links:[],amounts},20,plain.tabs[0].url);
 assert.equal(plain.messages.find(m=>m.type==='index-result').amounts,undefined);
});

test('the Promotion relay advertises contract amounts and forwards the amounts flag',async()=>{
 const sent=[],posts=[],listeners=[];
 const context=vm.createContext({URL,console,location:{origin:SITE},chrome:{runtime:{id:'qa',sendMessage:async m=>{sent.push(m);return {};},onMessage:{addListener(){}}}}});
 context.window={addEventListener:(t,fn)=>listeners.push(fn),postMessage:m=>posts.push(m)};context.window.top=context.window;
 load(context,['core.js','report-core.js','index-core.js','course-core.js','voucher-core.js','promotion.js']);
 const post=m=>listeners.forEach(fn=>fn({source:context.window,origin:SITE,data:{channel:'promotion-hub/v1',direction:'request',...m}}));
 post({action:'ping',id:'p1'});assert.ok(posts.at(-1).capabilities.includes('contract-amounts'));assert.equal(posts.at(-1).version,HUB_BRIDGE_VERSION);
 post({action:'index',id:'p2',codes:[A,B],amounts:true});await drain();assert.deepEqual(JSON.parse(JSON.stringify(sent.at(-1))),{type:'index-start',id:'p2',codes:[A,B],amounts:true});
 post({action:'index',id:'p3',codes:[A]});await drain();assert.equal(sent.at(-1).amounts,undefined);
});

function fakePage(reply){
 const listeners=[],requests=[];
 const w={location:{origin:SITE},addEventListener:(t,fn)=>listeners.push(fn),removeEventListener:(t,fn)=>{const i=listeners.indexOf(fn);if(i>=0)listeners.splice(i,1);},
  postMessage:m=>{requests.push(m);const answer=reply(m);if(answer)queueMicrotask(()=>[...listeners].forEach(fn=>fn({source:w,origin:w.location.origin,data:{channel:'promotion-hub/v1',direction:'response',id:m.id,...answer}})));}};
 return {w,requests};
}
test('the web reads each CT month separately and keeps the Hub field of every amount',async()=>{
 assert.deepEqual(amountGroups([A,'QA2611-CT-000001',B,'QA2610-DEP-000004','bad']).map(g=>[g.month,g.codes.length]),[['2026-10',2],['2026-11',1]]);
 const page=fakePage(m=>m.action==='ping'?{type:'ready',version:HUB_BRIDGE_VERSION,capabilities:['contract-amounts']}:m.action==='index'?(m.codes.includes(A)?{type:'index-result',links:[],amounts:projectContractAmounts(list())}:{type:'index-result',links:[],amounts:projectContractAmounts([{ContractNo:'QA2611-CT-000001',Tien1:1}])}):null);
 const progress=[];const result=await readContractAmounts([A,B,'QA2611-CT-000001'],{window:page.w,onProgress:m=>progress.push(m)});
 assert.deepEqual(page.requests.filter(m=>m.action==='index').map(m=>[m.codes.length,m.amounts]),[[2,true],[1,true]]);
 assert.equal(result.rows.get(A).paid,7000000);assert.equal(result.rows.get(A).field,'PaidAmount');assert.equal(result.rows.has('QA2610-CT-000199'),false);
 assert.deepEqual(result.reads.map(r=>[r.month,r.readable,r.found]),[['2026-10',true,2],['2026-11',false,0]]);assert.deepEqual(result.reads[1].numericKeys,['Tien1']);
 assert.match(progress[0],/tháng 10\/2026/);
 const old=fakePage(m=>m.action==='ping'?{type:'ready',version:'1.6.29',capabilities:[]}:null);
 await assert.rejects(readContractAmounts([A],{window:old.w}),e=>e.code==='bridge'&&/1\.6\.29 → /.test(e.message));
});

const panel=build({entryPoints:[new URL('../src/local/HubPaidAmounts.tsx',import.meta.url).pathname],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',external:['react','react/jsx-runtime']});
test('the panel sums paid amounts per student, compares them with Promotion and exports one CSV line per CT',async()=>{
 const dir=fs.mkdtempSync(new URL('../node_modules/.cache-qa-paid-',import.meta.url).pathname);
 const file=dir+'/panel.mjs';fs.writeFileSync(file,(await panel).outputFiles[0].text);
 try{
  const {paidRecords,paidSummary,paidCSV}=await import(file);
  const rows=[{ct:A,cells:{F:'QA-S1',G:'Học viên Một',W:6500000}},{cells:{contractTotal:C,F:'QA-S1',G:'Học viên Một',W:1000000}},{ct:B,cells:{F:'QA-S2',G:'Học viên Hai',W:9600000}},{ct:'QA2610-DEP-000004',cells:{F:'QA-S3',G:'Ba',W:500000}},{ct:A,cells:{F:'QA-S1',W:6500000}}];
  const records=paidRecords(rows);assert.equal(records.length,4);
  const hub=new Map(filterContractAmounts(projectContractAmounts(list()),[A,B]).rows.map(r=>[r.ct,{...r,field:'PaidAmount',month:'2026-10'}]));
  const {list:students,total}=paidSummary(records,hub);
  assert.equal(total.students,3);assert.equal(total.paid,16600000);assert.equal(total.collected,17600000);assert.equal(total.missing,1);assert.equal(total.notContract,1);
  const one=students.find(s=>s.student==='QA-S1');assert.deepEqual(one.cts,[A,C]);assert.equal(one.paid,7000000);assert.deepEqual(one.missing,[C]);
  const csv=paidCSV(records,hub);assert.ok(csv.startsWith('﻿Student ID,'));assert.match(csv,/QA-S1,Học viên Một,QA2610-CT-000101,7000000,12000000,5000000,6500000,500000,PaidAmount,10\/2026/);assert.match(csv,/QA2610-CT-000103,Chưa thấy trên Hub/);assert.match(csv,/Không thuộc danh sách CT/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
