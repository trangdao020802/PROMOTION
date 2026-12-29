import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';
import {reusableSources,selectReusableSources,prepareSourceSheets,hubReportPlan,hubReportFile,replacedByNewReport,defaultReportTarget,reportScope} from '../src/core/source-composition.mjs';
import {buildBundle,validateBundle,parseDate} from '../src/core/source-parser.mjs';
import {buildModel} from '../src/local/model.mjs';
import {sourceFixture} from './helpers/source-fixture.mjs';
import {policyData} from '../scripts/policy-data.mjs';
const selected=(d,history=false)=>selectReusableSources(reusableSources(d),d.bundle.sources.map(s=>s.key),{includeHistory:history});
const preview=(d,sources=selected(d))=>{const prepared=prepareSourceSheets([],sources);return {...prepared,...buildBundle(prepared.sheets,d.bundle.scope)};};
test('reuses the saved period without reparsing original files and excludes history by default',()=>{
 const d=sourceFixture(),original=JSON.stringify(d),historical={sourceKey:'h',sourceRow:2,cells:{...d.bundle.cash[0].cells,D:'QA2610-PAY-000002',E:'QA2610-DEP-000002',O:parseDate('2026-10-15'),P:'0000777'}};
 d.bundle.sources.push({...d.bundle.sources[0],key:'h',fileIndex:3,fileName:'history.csv'});d.fileIds.push('history-file');d.bundle.cash.push(historical);
 const before=JSON.stringify(d),period=preview(d);
 assert.equal(validateBundle(period.bundle),null);assert.equal(period.bundle.cash.length,1);assert.equal(period.bundle.records.length,1);
 assert.equal(period.sheets.some(s=>s.fileName==='history.csv'),false);assert.equal(period.fileRefs.length,3);
 const withHistory=preview(d,selected(d,true));assert.equal(withHistory.bundle.cash.length,2);assert.equal(withHistory.bundle.records.length,1);
 assert.equal(JSON.stringify(d),before);assert.notEqual(original,before);
});
test('combines independently keyed batches, keeps file provenance and counts the same paid invoice once',()=>{
 const a=sourceFixture(),b=sourceFixture('saved-b'),prepared=prepareSourceSheets([], [...selected(a),...selected(b)]),result=buildBundle(prepared.sheets,a.bundle.scope);
 assert.deepEqual(result.errors,[]);assert.equal(result.bundle.records.length,1);assert.equal(result.bundle.exports.length,1);
 assert.equal(new Set(result.bundle.sources.map(s=>s.key)).size,6);assert.equal(prepared.fileRefs.length,6);
 assert.equal(prepared.origins[3].datasetId,b.id);assert.equal(prepared.origins[3].sourceKey,'p');
 const model=buildModel(result.bundle,policyData());assert.equal(model.extensions.accounts.statistics.receipts,1);assert.equal(model.contractGroups[0].account.net,7200000);
});
test('a new PaymentList can replace only the unchecked saved sheet and retain the other sources',()=>{
 const d=sourceFixture(),saved=selectReusableSources(reusableSources(d),['e','t']);
 const incoming={...reusableSources(d)[0],fileIndex:0,fileName:'new-payment.csv',records:[{sourceRow:2,cells:{...d.bundle.cash[0].cells,P:'0000790'}}]};
 const prepared=prepareSourceSheets([incoming],saved),result=buildBundle(prepared.sheets,d.bundle.scope);
 assert.deepEqual(result.errors,[]);assert.equal(result.bundle.records[0].cells.P,'0000790');
 assert.deepEqual(prepared.fileRefs,[{kind:'saved',id:d.fileIds[1]},{kind:'saved',id:d.fileIds[2]},{kind:'new',index:0}]);
});
test('conflicting saved or refreshed payments and Export snapshots block saving',()=>{
 const a=sourceFixture(),b=sourceFixture('saved-b');b.bundle.cash[0].cells.AF+=100;
 let prepared=prepareSourceSheets([], [...selected(a),...selected(b)]),result=buildBundle(prepared.sheets,a.bundle.scope);
 assert.equal(result.bundle,null);assert.ok(result.errors.some(e=>/mâu thuẫn/.test(e.message)));
 b.bundle.cash[0].cells.AF=a.bundle.cash[0].cells.AF;b.bundle.exports[0].target+=100;
 prepared=prepareSourceSheets([], [...selected(a),...selected(b)]);result=buildBundle(prepared.sheets,a.bundle.scope);
 assert.equal(result.bundle,null);assert.ok(result.errors.some(e=>/Export có CT/.test(e.message)));
});
test('missing selected roles are reported before save',()=>{
 const d=sourceFixture();assert.equal(preview(d,selected(d).filter(s=>s.role!=='transfer')).bundle,null);
});
test('any number of files and sheets can be combined into one batch',()=>{
 const batches=Array.from({length:5},(_,i)=>sourceFixture('batch-'+i));
 const prepared=prepareSourceSheets([],batches.flatMap(d=>selected(d))),result=buildBundle(prepared.sheets,batches[0].bundle.scope);
 assert.equal(prepared.fileRefs.length,15);assert.equal(prepared.sheets.length,15);
 assert.deepEqual(result.errors,[]);assert.equal(validateBundle(result.bundle),null);
 assert.equal(result.bundle.sources.length,15);assert.equal(Math.max(...result.bundle.sources.map(s=>s.fileIndex)),14);
 assert.equal(result.bundle.records.length,1);assert.equal(result.summary.copies,4);
 const fresh=Array.from({length:10},(_,i)=>({...reusableSources(batches[0])[0],fileIndex:i,fileName:'payment-'+i+'.csv'}));
 const mixed=prepareSourceSheets(fresh,selected(batches[1]).filter(s=>s.role!=='payment'));
 assert.equal(mixed.fileRefs.length,12);assert.deepEqual(buildBundle(mixed.sheets,batches[0].bundle.scope).errors,[]);
});
test('Hub reads only the chosen reports and does not add historical months unless requested',()=>{
 assert.deepEqual(hubReportPlan('2026-11',0,['payment']),[{report:'payment',month:'2026-11'}]);
 assert.deepEqual(hubReportPlan('2026-11',0,['export']),[{report:'export',month:'2026-11'}]);
 assert.deepEqual(hubReportPlan('2026-11',2,['export']),[{report:'export',month:'2026-11'},{report:'export',month:'2026-10'},{report:'export',month:'2026-09'}]);
 assert.deepEqual(hubReportPlan('2026-01',1,['payment','transfer']),[{report:'transfer',month:'2026-01'},{report:'payment',month:'2026-01'},{report:'payment',month:'2025-12'},{report:'transfer',month:'2025-12'}]);
 assert.throws(()=>hubReportPlan('2026-11',0,[]),/ít nhất/);assert.throws(()=>hubReportPlan('2026-13'),/Chọn tháng/);
});
test('historical months read Payment By Course together with PaymentList and Transfer',()=>{
 const plan=hubReportPlan('2026-07',2);assert.equal(plan.length,9);
 for(const month of ['2026-07','2026-06','2026-05'])assert.deepEqual(plan.filter(j=>j.month===month).map(j=>j.report).sort(),['export','payment','transfer']);
});
test('a lone report defaults to the open batch and never moves its period backwards',()=>{
 assert.equal(defaultReportTarget(['export'],'open'),'open');assert.equal(defaultReportTarget(['export','payment','transfer'],'open'),'');assert.equal(defaultReportTarget(['export'],''),'');
 const current={from:'2026-11-01',to:'2026-11-30',center:'QA1'};
 assert.equal(reportScope({from:'2026-06-01',to:'2026-06-30'},current,{hasSaved:true}),current);
 assert.deepEqual(reportScope({from:'2026-06-01',to:'2026-06-30'},current),{from:'2026-06-01',to:'2026-06-30',center:''});
 assert.deepEqual(reportScope({from:'2026-12-01',to:'2026-12-31'},current,{hasSaved:true}),{from:'2026-12-01',to:'2026-12-31',center:''});
});
test('a refreshed Hub report replaces only the saved copy of the same report and month',()=>{
 assert.deepEqual(hubReportFile('Hub_PaymentByCourse_2026-06.xlsx'),{report:'export',month:'2026-06'});assert.deepEqual(hubReportFile('Hub_TransferPaymentList_2026-06.csv'),{report:'transfer',month:'2026-06'});
 assert.equal(hubReportFile('Hub_PaymentList_2026-13.xlsx'),null);assert.equal(hubReportFile('export.csv'),null);
 const names=['Hub_PaymentList_2026-06.xlsx','manual.xlsx'];
 assert.equal(replacedByNewReport({fileName:'Hub_PaymentList_2026-06.xlsx'},names),true);assert.equal(replacedByNewReport({fileName:'Hub_PaymentList_2026-05.xlsx'},names),false);
 assert.equal(replacedByNewReport({fileName:'manual.xlsx'},names),false);
});
const lone=(d,month,records,fileIndex=0)=>({...reusableSources(d)[1],key:'n'+month,fileIndex,fileName:'Hub_PaymentByCourse_'+month+'.xlsx',records});
test('a lone Payment By Course of an earlier month is added to a saved batch without losing its rows',()=>{
 const d=sourceFixture(),old={sourceRow:2,ct:'QA2606-CT-000009',student:'QA-STUDENT',target:5000000,paid:5000000,center:'QA1'};
 const prepared=prepareSourceSheets([lone(d,'2026-06',[old])],selected(d,true)),result=buildBundle(prepared.sheets,d.bundle.scope);
 assert.deepEqual(result.errors,[]);assert.equal(validateBundle(result.bundle),null);
 assert.deepEqual(result.bundle.scope,d.bundle.scope);assert.equal(result.bundle.records.length,1);assert.equal(result.bundle.cash.length,1);
 assert.deepEqual(result.bundle.exports.map(e=>e.ct).sort(),['QA2606-CT-000009','QA2611-CT-000001']);
});
test('one CT in Payment By Course of several months uses the month nearest the cutoff; other conflicts still block',()=>{
 const d=sourceFixture(),row=d.bundle.exports[0],base=selected(d,true).filter(s=>s.role!=='export'),run=sheets=>buildBundle(prepareSourceSheets(sheets,base).sheets,d.bundle.scope);
 const at=(month,paid,index)=>lone(d,month,[{...row,paid}],index),oct=at('2026-10',1000000,0),nov=at('2026-11',7200000,1),dec=at('2026-12',9000000,2);
 for(const order of [[oct,nov,dec],[dec,nov,oct],[nov,dec,oct]]){const result=run(order);assert.deepEqual(result.errors,[]);assert.equal(result.bundle.exports.length,1);assert.equal(result.bundle.exports[0].paid,7200000);assert.ok(result.warnings.some(w=>/1 CT có trong Payment By Course của nhiều tháng/.test(w)));}
 const same=run([oct,{...at('2026-10',2000000,1),key:'again'}]);assert.equal(same.bundle,null);assert.ok(same.errors.some(e=>/Export có CT/.test(e.message)));
 const manual=run([oct,{...nov,fileName:'export-manual.xlsx'}]);assert.equal(manual.bundle,null);
});
test('the actual source worker previews a saved-only composition without reading a file',async()=>{
 const output=await build({entryPoints:[new URL('../src/supplied/source-parser.worker.mjs',import.meta.url).pathname],bundle:true,write:false,format:'iife',platform:'browser'}),messages=[],self={postMessage:m=>messages.push(m)};
 const context=vm.createContext({self,TextEncoder,TextDecoder,Uint8Array,Uint16Array,Int32Array,Date,Map,Set,console});
 vm.runInContext(output.outputFiles[0].text,context);
 const d=sourceFixture();await self.onmessage({data:{type:'preview',requestId:2,configurations:[],savedSources:selected(d),scope:d.bundle.scope}});
 const result=messages.at(-1);assert.equal(result.type,'preview');assert.equal(result.requestId,2);assert.equal(validateBundle(JSON.parse(JSON.stringify(result.bundle))),null);assert.equal(result.fileRefs[0].kind,'saved');
});
