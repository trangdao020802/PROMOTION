import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code='QA-FULL-GIFTCODE-15',url='https://hub24.apollo.vn:7777/giftcode/detail/12345';
const node=(textContent='',extra={})=>({textContent,hidden:false,getAttribute:()=>null,getClientRects:()=>[{}],querySelector:()=>null,querySelectorAll:()=>[],closest:()=>null,...extra});
function table(head,data){
 const rows=data.map(cells=>({querySelectorAll:()=>cells.map(c=>typeof c==='string'?node(c):c)}));
 return {querySelectorAll:selector=>selector==='thead th'?head.map(s=>node(s)):selector==='tbody tr'?rows:[],closest:()=>null};
}
function runtime(document,job,{send,location=url,globals={}}={}){
 const messages=[],ticks=[];let clock=0;
 class Clock extends Date{static now(){return clock;}}
 const context=vm.createContext({URL,Date:Clock,console,Promise,Event:class{constructor(type){this.type=type;}},HTMLInputElement:Input,document,location:{origin:'https://hub24.apollo.vn:7777',pathname:new URL(location).pathname,href:location},setInterval:f=>(ticks.push(f),ticks.length),clearInterval:()=>{},MutationObserver:class{observe(){}disconnect(){}},...globals});
 context.window={};context.window.top=context.window;
 context.chrome={runtime:{sendMessage:async m=>{messages.push(m);if(m.type==='context')return job;return send?.(m)??{};}}};
 vm.runInContext(fs.readFileSync(new URL('../reference/hub/core.js',import.meta.url),'utf8'),context);
 vm.runInContext(fs.readFileSync(new URL('../reference/hub/voucher-core.js',import.meta.url),'utf8'),context);
 vm.runInContext(fs.readFileSync(new URL('../reference/hub/hub-voucher.js',import.meta.url),'utf8'),context);
 return {messages,now:()=>clock,advance:async ms=>{clock+=ms;for(const f of ticks)await f();},settle:async()=>{for(let i=0;i<12;i++)await Promise.resolve();}};
}
class Input{
 constructor(name,value,extra={}){this.name=name;this._value=value;this.id='';this.placeholder='';this.type='text';this.tagName='INPUT';Object.assign(this,extra);}
 get value(){return this._value;}set value(value){this._value=value;}
 dispatchEvent(event){(this.events??=[]).push(event);}getAttribute(){return null;}getClientRects(){return this.hidden?[]:[{}];}closest(){return null;}
}
test('the Hub reader fills the listing search and observed date range, then follows only the result link',async()=>{
 const keyword=new Input('s',''),dates=new Input('applyDate','01-10-2026 to 31-10-2026'),secret=new Input('password','',{type:'password',hidden:true});
 Object.defineProperty(secret,'value',{get(){throw Error('Credential read forbidden');}});
 let clicked=0;
 const search=node('Search',{click:()=>{clicked++;}}),never=node('Update',{click:()=>{throw Error('Record updates forbidden');}});
 const results=table(['Voucher name','Conditions','Center','Start date','End date','Status','Created by'],[[node('QA Voucher',{querySelectorAll:()=>[node('QA Voucher',{href:url})]}),'Minimum: 0 đ Discount amount: 15% Maximum: 0 đ','North, South','2026-09-05 00:00','2026-12-31 23:59','Being applied','QA APPROVER']]);
 const document={documentElement:{},querySelectorAll:selector=>selector==='input'?[keyword,dates,secret]:selector==='input[type="password"]'?[secret]:selector.startsWith('button,')?[search,never]:selector==='table'&&clicked?[results]:[]};
 const r=runtime(document,{id:'job',kind:'voucher',voucher:{code},stage:'voucher-search'},{location:'https://hub24.apollo.vn:7777/giftcode/manage',send:m=>m.type==='voucher-search-applied'?{apply:true}:{}});
 await r.settle();assert.equal(clicked,0);await r.advance(1500);await r.settle();assert.equal(keyword.value,code);assert.equal(dates.value,'01-01-2000 to 31-12-2099');assert.equal(clicked,1);
 await r.advance(1000);await r.settle();assert.equal(r.messages.at(-1).type,'voucher-detail');assert.equal(r.messages.at(-1).row.url,url);
});
test('the Hub reader extracts detail controls and the exact code row without clicking Update',async()=>{
 const labels=[],controls=new Map();
 for(const [label,value,unit='']of [['Voucher name *','QA Voucher'],['Code prefix *','QA-FULL'],['Discount amount *','15','%'],['Minimum','0'],['Maximum','0'],['Start date *','05/09/2026 00:00'],['End date *','31/12/2026 23:59'],['Status','Active']]){
  const id='control-'+labels.length,control=new Input(id,value,{parentElement:node('',{querySelectorAll:selector=>selector.startsWith('input')?[control]:unit?[node(unit)]:[]})});controls.set(id,control);labels.push(node(label,{getAttribute:key=>key==='for'?id:null}));
 }
 const codes=table(['No.','Giftcode No.','Status'],[['1',code,'Used']]);
 const document={documentElement:{},getElementById:id=>controls.get(id),querySelectorAll:selector=>selector==='label,dt'?labels:selector==='table'?[codes]:[]};
 const r=runtime(document,{id:'job',kind:'voucher',voucher:{code},stage:'voucher-detail',url,list:{center:'North, South',creator:'QA APPROVER'}});await r.settle();await r.advance(250);await r.settle();
 const result=r.messages.find(m=>m.type==='voucher-complete');assert.ok(result);assert.equal(result.payload.code,code);assert.equal(result.payload.rate,.15);assert.equal(result.payload.startDate,'2026-09-05');assert.equal(result.payload.center,'North, South');
 const separate='https://hub24.apollo.vn:7777/giftcode/listgiftcode/12345';
 const listRuntime=runtime(document,{id:'job-list',kind:'voucher',voucher:{code},stage:'voucher-codes',url,codesUrl:separate,detailPairs:[{label:'Voucher name',value:'QA Voucher'},{label:'Discount amount',value:'15',unit:'%'}],list:{center:'North, South'}},{location:separate});await listRuntime.settle();await listRuntime.advance(1000);await listRuntime.settle();assert.equal(listRuntime.messages.find(m=>m.type==='voucher-complete')?.payload.rate,.15);
});
function discountDocument(value,unit,tables=[]){
 const control=new Input('discount',value),inner=node('',{querySelectorAll:selector=>selector.startsWith('input')?[control]:[]}),group=node('',{querySelectorAll:selector=>selector.startsWith('input')?[control]:[node(unit)]});inner.parentElement=group;control.parentElement=inner;
 // Minimum/Maximum have VND units elsewhere in the row, never the discount.
 group.parentElement=node('',{querySelectorAll:selector=>selector.startsWith('input')?[control,new Input('minimum','0'),new Input('maximum','0')]:[node('đ')]});
 const label=node('Discount amount *',{getAttribute:key=>key==='for'?'discount':null}),codes=table(['Giftcode No.','Status'],[[code,'Used']]);
 return {documentElement:{},getElementById:id=>id==='discount'?control:null,querySelectorAll:selector=>selector==='label,dt'?[label]:selector==='table'?[...tables,codes]:[]};
}
test('nested Discount amount suffix selects VND or percent and never reads the neighboring Maximum unit',async()=>{
 for(const [value,unit,type,amount,rate]of [['2.000.000','đ','amount',2000000,null],['15','%','percent',null,.15]]){
  const centers=table(['Center code','Center name'],[['HN15.VP','QA CENTER']]),document=discountDocument(value,unit,[centers]);
  const r=runtime(document,{id:'units',kind:'voucher',voucher:{code},stage:'voucher-detail',url,list:{center:'North, South'}});await r.settle();await r.advance(1000);await r.settle();
  const result=r.messages.find(m=>m.type==='voucher-complete');assert.ok(result,JSON.stringify(r.messages));assert.equal(result.payload.type,type);assert.equal(result.payload.amount,amount);assert.equal(result.payload.rate,rate);assert.equal(result.payload.center,'HN15.VP');
 }
 const r=runtime(discountDocument('2.000.000',''),{id:'unknown-unit',kind:'voucher',voucher:{code},stage:'voucher-detail',url});await r.settle();await r.advance(1000);await r.settle();assert.equal(r.messages.at(-1).type,'voucher-failure');assert.equal(r.messages.at(-1).reason,'unit');
});
test('plain suffix spans, nested wrappers and a unit select feed the correct discount field',async()=>{
 for(const [value,unit,type,rate,amount]of [['12,5','%','percent',.125,null],['2.000.000','Đ','amount',null,2000000]])for(const style of ['span','select','nested','readonly']){
  const control=new Input('discount',value),suffix=node(unit,style==='select'?{tagName:'SELECT',selectedOptions:[node(unit)]}:{tagName:'SPAN'});
  const wrapper=node('',{querySelectorAll:s=>s.startsWith('input')?[control]:[]}),group=node('',{querySelectorAll:s=>s.startsWith('input')?[control,...(style==='select'?[suffix]:[])]:s.includes('span')?[suffix]:[]});
  control.parentElement=wrapper;wrapper.parentElement=group;
  if(style==='select'||style==='span')control.nextElementSibling=suffix;else wrapper.nextElementSibling=suffix;
  const label=node('Discount amount *',{getAttribute:k=>k==='for'?'discount':null,nextElementSibling:style==='readonly'?node(value+' '+unit):null}),codes=table(['Giftcode No.','Status'],[[code,'Used']]);
  const document={documentElement:{},getElementById:()=>style==='readonly'?null:control,querySelectorAll:s=>s==='label,dt'?[label]:s==='table'?[codes]:[]};
  const r=runtime(document,{id:'literal-suffix',kind:'voucher',voucher:{code},stage:'voucher-detail',url});await r.settle();await r.advance(1000);await r.settle();
  const result=r.messages.find(m=>m.type==='voucher-complete');assert.ok(result,style+' '+JSON.stringify(r.messages));assert.equal(result.payload.type,type);assert.equal(result.payload.rate,rate);assert.equal(result.payload.amount,amount);
 }
});
test('an adjacent percent suffix cannot be replaced by Maximum VND in the same row',async()=>{
 const control=new Input('discount','12.5'),suffix=node('%'),maximum=new Input('maximum','2000000');control.nextElementSibling=suffix;
 control.parentElement=node('',{querySelectorAll:s=>s.startsWith('input')?[control,maximum]:[node('đ')]});
 const label=node('Discount amount *',{getAttribute:k=>k==='for'?'discount':null}),codes=table(['Giftcode No.','Status'],[[code,'Used']]);
 const document={documentElement:{},getElementById:()=>control,querySelectorAll:s=>s==='label,dt'?[label]:s==='table'?[codes]:[]};
 const r=runtime(document,{id:'adjacent-unit',kind:'voucher',voucher:{code},stage:'voucher-detail',url});await r.settle();await r.advance(1000);await r.settle();assert.equal(r.messages.find(m=>m.type==='voucher-complete')?.payload.rate,.125);
});
test('Center code scope includes all observed pages and survives the separate List gift code stage',async()=>{
 let page=1,clicks=0;
 const next=node('Next',{getAttribute:key=>key==='aria-disabled'?String(page===2):null,click:()=>{page=2;clicks++;}});
 const wrapper=node('',{querySelector:selector=>selector==='.dataTables_info'?node('Showing '+(page===1?'1 to 1':'2 to 2')+' of 2 entries'):selector.startsWith('.dataTables_paginate')?next:null});
 const centers={querySelectorAll:selector=>selector==='thead th'?[node('Center code')]:selector==='tbody tr'?[{querySelectorAll:()=>[node(page===1?'HN15.VP':'HN22.NVO')]}]:[],closest:()=>wrapper};
 const document=discountDocument('2.000.000','đ',[centers]);
 const r=runtime(document,{id:'pages',kind:'voucher',voucher:{code},stage:'voucher-detail',url,list:{center:'North, South'}});await r.settle();await r.advance(1000);await r.settle();assert.equal(clicks,1);assert.equal(r.messages.some(m=>m.type==='voucher-complete'),false);
 await r.advance(1000);await r.settle();assert.equal(r.messages.find(m=>m.type==='voucher-complete')?.payload.center,'HN15.VP, HN22.NVO');
 const separate='https://hub24.apollo.vn:7777/giftcode/listgiftcode/12345';
 const codes=table(['Giftcode No.','Center code','Status'],[['OTHER-CODE','HN99.OTHER','Used'],[code,'HN15.VP','Used']]);
 const codeDocument={documentElement:{},querySelectorAll:selector=>selector==='table'?[codes]:[]};
 const read=runtime(codeDocument,{id:'codes-center',kind:'voucher',voucher:{code},stage:'voucher-codes',url,codesUrl:separate,detailPairs:[{label:'Discount amount',value:'2.000.000',unit:'đ'},{label:'Center code',value:'HN15.VP, HN22.NVO'}],list:{center:'North, South'}},{location:separate});await read.settle();await read.advance(1000);await read.settle();assert.equal(read.messages.find(m=>m.type==='voucher-complete')?.payload.center,'HN15.VP');
});
// The live Giftcode listing (/giftcode/manage) has one "Voucher name" box and a
// Create button, no Search button. The search runs on Enter.
const manage='https://hub24.apollo.vn:7777/giftcode/manage',KeyboardEvent=class{constructor(type,init={}){this.type=type;Object.assign(this,init);}};
const voucherRow=(name,href)=>[node(name,{querySelectorAll:()=>href?[node(name,{href})]:[]}),'Discount amount: 15%','North','2026-09-05','2026-12-31','Being applied','QA APPROVER'];
const listHead=['Voucher name','Voucher type','Center','Start date','End date','Status','Created by'];
function manageDocument(results,{create=()=>{throw Error('Create is forbidden');},buttons=[]}={}){
 const keyword=new Input('','',{placeholder:'Voucher name'});
 const document={documentElement:{},querySelectorAll:selector=>selector==='input'?[keyword]:selector.startsWith('button,')?[node('Create',{click:create}),...buttons]:selector==='table'?[results(keyword)]:[]};
 return {keyword,document};
}
const searchJob={id:'enter',kind:'voucher',voucher:{code},stage:'voucher-search'},applied=m=>m.type==='voucher-search-applied'?{apply:true}:{};
const pressed=keyword=>(keyword.events??[]).some(e=>e.type==='keydown'&&e.key==='Enter'&&e.keyCode===13);
test('the Voucher name box without a Search button is searched with Enter and opens the single result quickly',async()=>{
 const unfiltered=table(listHead,[voucherRow('Other A','https://hub24.apollo.vn:7777/giftcode/detail/1'),voucherRow('Other B','https://hub24.apollo.vn:7777/giftcode/detail/2'),voucherRow('Other C','https://hub24.apollo.vn:7777/giftcode/detail/3')]);
 const filtered=table(listHead,[voucherRow('QA Voucher',url)]);
 const {keyword,document}=manageDocument(k=>pressed(k)?filtered:unfiltered);
 const r=runtime(document,searchJob,{location:manage,send:applied,globals:{KeyboardEvent}});
 await r.settle();await r.advance(500);await r.settle();
 assert.equal(keyword.value,code);assert.ok(pressed(keyword),'Enter was not sent to the Voucher name box');
 await r.advance(500);await r.settle();
 const detail=r.messages.find(m=>m.type==='voucher-detail');assert.ok(detail,JSON.stringify(r.messages));assert.equal(detail.row.url,url);assert.ok(r.now()<=1000);
});
test('an icon-only search button attached to the box is clicked instead of Create',async()=>{
 let clicked=0;const icon=node('',{tagName:'BUTTON',click:()=>{clicked++;},querySelector:s=>/search/.test(s)?node(''):null});
 const filtered=table(listHead,[voucherRow('QA Voucher',url)]),empty=table(listHead,[]);
 const {keyword,document}=manageDocument(()=>clicked?filtered:empty,{buttons:[icon]});keyword.parentElement={contains:e=>e===icon,parentElement:null};
 const r=runtime(document,searchJob,{location:manage,send:applied,globals:{KeyboardEvent}});
 await r.settle();await r.advance(1500);await r.settle();assert.equal(clicked,1);assert.equal(pressed(keyword),false);
 await r.advance(500);await r.settle();assert.equal(r.messages.find(m=>m.type==='voucher-detail')?.row.url,url);
});
test('a slow search keeps the stale unfiltered list without reporting ambiguous Vouchers',async()=>{
 let at=null,r;
 const unfiltered=table(listHead,[voucherRow('Other A','https://hub24.apollo.vn:7777/giftcode/detail/1'),voucherRow('Other B','https://hub24.apollo.vn:7777/giftcode/detail/2')]),filtered=table(listHead,[voucherRow('QA Voucher',url)]);
 const {document}=manageDocument(k=>{if(pressed(k))at??=r.now();return at!==null&&r.now()-at>=3000?filtered:unfiltered;});
 r=runtime(document,searchJob,{location:manage,send:applied,globals:{KeyboardEvent}});
 await r.settle();for(let i=0;i<6;i++){await r.advance(500);await r.settle();}
 assert.equal(r.messages.some(m=>m.type==='voucher-failure'),false,JSON.stringify(r.messages));
 for(let i=0;i<4;i++){await r.advance(500);await r.settle();}
 assert.equal(r.messages.find(m=>m.type==='voucher-detail')?.row.url,url);
});
test('a finished search without a Voucher reports not found within seconds instead of waiting for the deadline',async()=>{
 const noData=table(listHead,[]),listed=table(listHead,[voucherRow('Other A','https://hub24.apollo.vn:7777/giftcode/detail/1'),voucherRow('Other B','https://hub24.apollo.vn:7777/giftcode/detail/2')]);
 const head=noData.querySelectorAll;noData.querySelectorAll=selector=>selector==='tbody tr'?[{textContent:'No data available in table',querySelectorAll:()=>[node('No data available in table')]}]:head(selector);
 const {document}=manageDocument(k=>pressed(k)?noData:listed);
 const r=runtime(document,searchJob,{location:manage,send:applied,globals:{KeyboardEvent}});
 await r.settle();for(let i=0;i<24&&!r.messages.some(m=>m.type==='voucher-failure');i++){await r.advance(500);await r.settle();}
 // Without the page-world request tracker an empty result is confirmed by a
 // second search before it is reported, still well before the deadline.
 const failure=r.messages.find(m=>m.type==='voucher-failure');assert.equal(failure?.reason,'not_found');assert.ok(r.now()<=10_000,'not found took '+r.now()+' ms');
 assert.match(failure.detail,/Voucher name/);assert.match(failure.detail,/đã tìm 2 lần/);
});
// The page-world tracker of the hidden frame publishes Hub's pending requests.
function tracked(document){
 const attrs=new Map([['data-promotion-hub-net',''],['data-promotion-hub-net-start','0'],['data-promotion-hub-net-end','0']]),open=new Map();let id=0;
 document.documentElement={getAttribute:k=>attrs.has(k)?attrs.get(k):null};
 const publish=()=>attrs.set('data-promotion-hub-net',[...open.values()].join(','));
 return {begin:at=>{const key=++id;open.set(key,at);attrs.set('data-promotion-hub-net-start',String(at));publish();return key;},end:(key,at)=>{open.delete(key);attrs.set('data-promotion-hub-net-end',String(at));publish();}};
}
test('a slow Hub search that shows No data while loading is not reported as not found before Hub answers',async()=>{
 let r,request=null,answeredAt=null;
 const noData=table(listHead,[]),found=table(listHead,[voucherRow('QA Voucher',url)]),listed=table(listHead,[voucherRow('Other A','https://hub24.apollo.vn:7777/giftcode/detail/1'),voucherRow('Other B','https://hub24.apollo.vn:7777/giftcode/detail/2')]);
 const head=noData.querySelectorAll;noData.querySelectorAll=selector=>selector==='tbody tr'?[{textContent:'No data available in table',querySelectorAll:()=>[node('No data available in table')]}]:head(selector);
 const {document}=manageDocument(k=>{
  if(!pressed(k))return listed;
  if(request===null&&answeredAt===null)request=net.begin(r.now());
  return answeredAt===null?noData:found;
 });
 const net=tracked(document);
 r=runtime(document,searchJob,{location:manage,send:applied,globals:{KeyboardEvent}});
 // Hub answers 14 seconds after the start; until then the table says No data.
 await r.settle();for(let i=0;i<40&&!r.messages.some(m=>['voucher-failure','voucher-detail'].includes(m.type));i++){await r.advance(500);if(request!==null&&r.now()>=14_000){net.end(request,r.now());request=null;answeredAt=r.now();}await r.settle();}
 assert.ok(answeredAt>=14_000);
 assert.equal(r.messages.some(m=>m.type==='voucher-failure'),false,JSON.stringify(r.messages.filter(m=>m.type==='voucher-failure')));
 assert.equal(r.messages.find(m=>m.type==='voucher-detail')?.row.url,url);
});
test('with the request tracker an answered empty search is searched again, then reported as not found with what the page showed',async()=>{
 let r,searches=0;
 const noData=table(listHead,[]),listed=table(listHead,[voucherRow('Other A','https://hub24.apollo.vn:7777/giftcode/detail/1'),voucherRow('Other B','https://hub24.apollo.vn:7777/giftcode/detail/2')]);
 const {keyword,document}=manageDocument(k=>pressed(k)?noData:listed);
 const net=tracked(document);
 // Each Enter sends one search request that Hub answers after 1 second.
 const dispatch=keyword.dispatchEvent.bind(keyword);keyword.dispatchEvent=event=>{dispatch(event);if(event.type==='keydown'&&event.key==='Enter'){searches++;const key=net.begin(r.now());const at=r.now()+1000;pendingEnds.push([key,at]);}};
 const pendingEnds=[];
 r=runtime(document,searchJob,{location:manage,send:applied,globals:{KeyboardEvent}});
 await r.settle();
 for(let i=0;i<40&&!r.messages.some(m=>m.type==='voucher-failure');i++){await r.advance(500);for(const [key,at]of pendingEnds.splice(0))if(r.now()>=at)net.end(key,at);else pendingEnds.push([key,at]);await r.settle();}
 const failure=r.messages.find(m=>m.type==='voucher-failure');
 assert.equal(failure?.reason,'not_found');assert.equal(searches,2);assert.ok(r.now()<=8000,'not found took '+r.now()+' ms');
 assert.match(failure.detail,/Hub đã trả kết quả tìm/);
});
