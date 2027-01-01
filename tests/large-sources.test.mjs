import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';
import {buildBundle,validateBundle} from '../src/core/source-parser.mjs';
import {MAX_PERIOD_ROWS} from '../src/core/source-period.mjs';
import {buildModel} from '../src/local/model.mjs';
import {AuditEngine} from '../src/local/calculation.mjs';
import {policyData} from '../scripts/policy-data.mjs';
import {calculateRows} from '../src/local/calculation-batches.mjs';
import {largeSources} from './helpers/large-source-fixture.mjs';
const december={from:'2026-12-01',to:'2026-12-31',center:''};
const messages=result=>result.errors.map(e=>e.message);

test('accepts more than 10,000 payment lines in the chosen period',()=>{
 const result=buildBundle(largeSources(12000).sheets,december);
 assert.deepEqual(result.errors,[]);assert.equal(result.bundle.records.length,12000);assert.equal(result.bundle.exports.length,12000);
 assert.equal(validateBundle(result.bundle),null);
});
test('builds and calculates a batch of more than 10,000 contracts without rescanning every line for each one',{timeout:60000},()=>{
 const source=largeSources(12000),{bundle}=buildBundle(source.sheets,december),started=performance.now();
 const engine=new AuditEngine(buildModel(bundle,policyData())),groups=engine.data.contractGroups;
 const rows=groups.map(group=>engine.calculate({id:group.id},{})),seconds=(performance.now()-started)/1000;
 assert.equal(rows.length,12000);
 assert.ok(rows.every(row=>row.cells.W===source.fee),'every CT keeps its own direct, deposit and transferred money');
 // Scanning all lines per contract took over a minute for this batch.
 assert.ok(seconds<25,'took '+seconds.toFixed(1)+' s');
});
test('says which dates the PaymentList holds when the chosen period has no payment line',()=>{
 const result=buildBundle(largeSources(12).sheets,{from:'2027-01-01',to:'2027-01-01',center:''});
 assert.equal(result.bundle,null);
 assert.deepEqual(messages(result),['Kỳ đang chọn 01/01/2027 → 01/01/2027 không có dòng thanh toán nào. PaymentList có 16 dòng, từ 21/11/2026 đến 12/12/2026. Chọn lại Từ ngày / Đến ngày cho khớp.']);
 assert.deepEqual(result.periods,[{from:'2026-12-01',to:'2026-12-31'},{from:'2026-11-01',to:'2026-12-31'}]);
});
test('names the center when only the center has no payment line in the period',()=>{
 const result=buildBundle(largeSources(12).sheets,{...december,center:'QA9'});
 assert.deepEqual(messages(result),['Trung tâm QA9 không có dòng thanh toán nào từ 01/12/2026 đến 31/12/2026. Chọn trung tâm khác hoặc để trống để lấy tất cả.']);
 assert.equal(result.periods,undefined);
});
test('a PaymentList without payment lines is reported as such',()=>{
 const sheets=largeSources(1).sheets;sheets[0].records=[];
 assert.deepEqual(messages(buildBundle(sheets,december)),['PaymentList không có dòng thanh toán nào. Kiểm tra lại file, sheet và dòng tiêu đề đã chọn.']);
});
test('a period over the limit states how many lines it has',()=>{
 const {sheets}=largeSources(1),[line]=sheets[0].records,count=MAX_PERIOD_ROWS+1;
 sheets[0].records=Array.from({length:count},(_,i)=>({sourceRow:i+2,cells:{...line.cells,D:'QA2612-PAY-X'+i}}));
 const over=messages(buildBundle(sheets,december)),number=n=>n.toLocaleString('vi-VN');
 assert.deepEqual(over,[`Kỳ đang chọn có ${number(count)} dòng thanh toán, vượt mức ${number(MAX_PERIOD_ROWS)} dòng mỗi bộ nguồn. Chọn khoảng ngày ngắn hơn hoặc ít trung tâm hơn.`]);
});
test('a saved batch still has to take every audited line from its own source',()=>{
 const {bundle}=buildBundle(largeSources(20).sheets,december),copy=()=>JSON.parse(JSON.stringify(bundle)),changed=copy();
 changed.records[3].cells.AF+=1;assert.equal(validateBundle(changed),'Dòng tra soát không thuộc nguồn/phạm vi đã chọn.');
 const moved=copy();moved.records[3].sourceRow+=1;assert.equal(validateBundle(moved),'Dòng tra soát không thuộc nguồn/phạm vi đã chọn.');
});
test('the actual source worker previews reports of more than 10,000 lines',async()=>{
 const output=await build({entryPoints:[new URL('../src/supplied/source-parser.worker.mjs',import.meta.url).pathname],bundle:true,write:false,format:'iife',platform:'browser'}),sent=[],self={postMessage:m=>sent.push(m)};
 const context=vm.createContext({self,TextEncoder,TextDecoder,Uint8Array,Uint16Array,Int32Array,Date,Map,Set,console});
 vm.runInContext(output.outputFiles[0].text,context);
 const savedSources=largeSources(12000).sheets.map(sheet=>({...sheet,fileId:sheet.key,datasetId:'qa'}));
 await self.onmessage({data:{type:'preview',requestId:1,configurations:[],savedSources,scope:december}});
 const preview=sent.at(-1);assert.equal(preview.type,'preview');assert.equal(preview.errors.length,0);assert.equal(preview.summary.selected,12000);
 await self.onmessage({data:{type:'preview',requestId:2,configurations:[],savedSources,scope:{from:'2027-01-01',to:'2027-01-01',center:''}}});
 const empty=sent.at(-1);assert.equal(empty.errors.length,1);assert.match(empty.errors[0].message,/^Kỳ đang chọn 01\/01\/2027/);assert.equal(empty.periods.length,2);
});

async function calculator(model){
 const compiled=await build({entryPoints:[new URL('../src/local/calculator.worker.mjs',import.meta.url).pathname],bundle:true,write:false,format:'cjs',platform:'node',target:'es2022',plugins:[{name:'worker-boundaries',setup(b){
  b.onResolve({filter:/^\.\/(?:api|db)\.mjs$/},args=>({path:args.path,namespace:'qa'}));
  b.onLoad({filter:/.*/,namespace:'qa'},a=>({contents:a.path==='./api.mjs'?'export const loadWorkbook=async()=>qa.model;':'const save=rows=>{qa.writes.push(rows.length);for(const r of rows)qa.saved.set(r.id,structuredClone(r));};export const get=async()=>null,all=async()=>[],put=async(store,row)=>save([row]),putAll=async(store,rows)=>save(rows);',loader:'js'}));
 }}]});
 const messages=[],qa={model,writes:[],saved:new Map()},scope={qa,self:{postMessage:m=>messages.push(structuredClone(m))},console,URL,Date,crypto,structuredClone,TextEncoder,TextDecoder,setTimeout,clearTimeout};
 vm.runInContext(compiled.outputFiles[0].text,vm.createContext(scope));
 return {qa,messages,send:data=>scope.self.onmessage({data})};
}
const withoutTime=saved=>JSON.stringify([...saved].map(([id,{updatedAt,...snapshot}])=>[id,snapshot]));

test('the calculation worker calculates a batch of contracts exactly like one contract at a time and saves it in one write',async()=>{
 const {sheets}=largeSources(60),{bundle}=buildBundle(sheets,december),model=()=>buildModel(structuredClone(bundle),policyData());
 const ids=model().contractGroups.map(g=>g.id),partner=model().contractGroups[1].ct;
 const patches={[ids[0]]:{J:'36 months',verification:{siblingRelationship:'yes',partnerContract:partner}},[ids[4]]:{I:'4 hrs/week'}};
 const items=ids.map(id=>({record:{id},patch:patches[id]??{}})),single=await calculator(model()),batch=await calculator(model());
 for(const worker of [single,batch]){await worker.send({type:'init',datasetId:'qa'});await worker.send({type:'patches',patches:structuredClone(patches)});}
 for(const [i,item]of items.entries())await single.send({type:'calculate',requestId:i+1,...item});
 await batch.send({type:'calculate-batch',requestId:1,items});
 const answer=batch.messages.find(m=>m.requestId===1);
 assert.equal(answer.type,'batch-ready',answer.message);
 assert.deepEqual(answer.rows,single.messages.filter(m=>m.type==='result').map(m=>m.row));
 assert.equal(withoutTime(batch.qa.saved),withoutTime(single.qa.saved));
 assert.equal(batch.qa.writes.length,1);
});

test('the page asks for contracts in batches, keeps their order and reports progress',async()=>{
 const records=Array.from({length:450},(_,i)=>({id:'CT::'+i})),sizes=[],progress=[];
 const rows=await calculateRows(records,{due:r=>r.id!=='CT::3',patchOf:r=>({note:r.id}),calculate:async items=>{sizes.push(items.length);return items.map(i=>({id:i.record.id,note:i.patch.note}));},onProgress:done=>progress.push(done)});
 assert.deepEqual(rows.map(r=>r.id),records.map(r=>r.id));
 assert.equal(rows[3],records[3]);assert.equal(rows[449].note,'CT::449');
 assert.deepEqual(sizes,[200,200,49]);assert.equal(progress.at(-1),450);
});
test('the page stops asking for contracts once it has been closed',async()=>{
 let open=true,calls=0;const records=Array.from({length:450},(_,i)=>({id:'CT::'+i}));
 const rows=await calculateRows(records,{due:()=>true,patchOf:()=>({}),calculate:async items=>{calls++;open=false;return items.map(i=>i.record);},active:()=>open});
 assert.equal(rows,null);assert.equal(calls,1);
});
test('saving a batch does not read every other contract\'s edits again for each contract',async()=>{
 const {sheets}=largeSources(1000),{bundle}=buildBundle(sheets,december),model=buildModel(bundle,policyData());let reads=0;
 const edit=()=>new Proxy({},{get(target,key){if(key==='verification')reads++;return target[key];}});
 const worker=await calculator(model),items=model.contractGroups.map(g=>({record:{id:g.id},patch:edit()}));
 await worker.send({type:'init',datasetId:'qa'});await worker.send({type:'patches',patches:{}});
 for(let i=0;i<items.length;i+=200)await worker.send({type:'calculate-batch',requestId:i+1,items:items.slice(i,i+200)});
 assert.equal(worker.qa.saved.size,items.length);
 assert.ok(reads/items.length<50,Math.round(reads/items.length)+' reads per contract');
});
