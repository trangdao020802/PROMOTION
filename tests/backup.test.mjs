import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createBackup,readBackup,BACKUP_VERSION} from '../src/core/backup.mjs';
import {zipWriter,unzip} from '../src/core/zip.mjs';
import {sourceFixture} from './helpers/source-fixture.mjs';

const HUB='https://hub24.apollo.vn:7777/contract/detail/12345';
const pdf=Uint8Array.from({length:5000},(_,i)=>(i*31+7)%256);
const stores=()=>({
 datasets:[sourceFixture('saved-a'),sourceFixture('saved-b')],
 files:[{id:'saved-a-p',name:'Phiếu thu/tháng 11.csv',createdAt:'2026-11-20T08:00:00.000Z',blob:new Blob(['mã,số tiền\n','QA2611-PAY-000001,7200000'],{type:'text/csv'})}],
 edits:[{id:'saved-a:QA2611-CT-000001',recordId:'QA2611-CT-000001',student:'QA-STUDENT',version:3,patch:{note:'Đã gọi phụ huynh — "ổn"',override:null,hours:25.5,approved:true},updatedAt:'2026-12-01T01:02:03.000Z'}],
 vouchers:[{id:'QA-GIFT',code:'QA-GIFT',amount:500000,version:1}],
 links:[{id:'QA2611-CT-000001',ct:'QA2611-CT-000001',url:HUB,source:'manual',version:2}],
 evidence:[{id:'ev-1',recordKey:'QA2611-CT-000001',fileName:'duyệt.pdf',name:'duyệt.pdf',mimeType:'application/pdf',size:pdf.length,createdAt:'2026-12-01T01:02:03.000Z',blob:new Blob([pdf],{type:'application/pdf'})}],
 settings:[{id:'current',datasetId:'saved-b'},{id:'policy-active',packId:null,version:1}],
 courseSources:[{id:'QA2611-CT-000001|QA-STUDENT',ct:'QA2611-CT-000001',student:'QA-STUDENT',version:1}],
});
const plain=value=>Object.fromEntries(Object.entries(value).map(([store,list])=>[store,list.map(({blob,...rest})=>rest)]));
const createdAt='2027-01-02T07:05:00.000Z';
const make=(value=stores(),options={})=>createBackup(value,{createdAt,...options}).then(result=>result.blob);

test('a restored backup holds every record and the exact bytes of every file',async()=>{
 const original=stores(),backup=await readBackup(await make(original));
 assert.deepEqual(plain(backup.stores),plain(original));
 const file=backup.stores.files[0].blob,evidence=backup.stores.evidence[0].blob;
 assert.equal(await file.text(),await original.files[0].blob.text());assert.equal(file.type,'text/csv');
 assert.deepEqual(new Uint8Array(await evidence.arrayBuffer()),pdf);assert.equal(evidence.type,'application/pdf');
});
test('the preview reports when the backup was made and how much it holds',async()=>{
 const backup=await readBackup(await make());
 assert.equal(backup.createdAt,createdAt);
 assert.deepEqual(backup.counts,{datasets:2,files:1,edits:1,vouchers:1,links:1,evidence:1,settings:2,courseSources:1});
});
test('saved calculations are left out because the page rebuilds them',async()=>{
 const backup=await readBackup(await make({...stores(),recordSnapshots:[{id:'snapshot'}]}));
 assert.equal(backup.stores.recordSnapshots,undefined);
});
test('a store with more records than one part holds comes back whole and in order',async()=>{
 const edits=Array.from({length:2501},(_,i)=>({id:'saved-a:'+i,recordId:String(i),version:1,patch:{note:'Ghi chú '+i}}));
 const backup=await readBackup(await make({...stores(),edits}));
 assert.deepEqual(backup.stores.edits,edits);
});
test('amounts read from Hub travel with the backup, other browser keys do not',async()=>{
 const browser={'promotion-hub-paid:v1:saved-a':'{"rows":[]}','unrelated':'x'};
 assert.deepEqual((await readBackup(await make(stores(),{browser}))).browser,{'promotion-hub-paid:v1:saved-a':'{"rows":[]}'});
});
test('one unreadable original file is reported without losing the rest',async()=>{
 const value=stores(),broken=new Blob(['x']);broken.arrayBuffer=()=>Promise.reject(new DOMException('gone','NotReadableError'));
 value.files.push({id:'lost',name:'mất.csv',createdAt,blob:broken});
 const result=await createBackup(value,{createdAt}),backup=await readBackup(result.blob);
 assert.deepEqual(result.unreadable,['mất.csv']);
 assert.equal(backup.stores.files.length,2);assert.equal(backup.stores.files[1].blob,undefined);
 assert.deepEqual(backup.unreadable,['mất.csv']);
});
test('the file is an ordinary ZIP that other programs open',async t=>{
 if(spawnSync('unzip',['-v']).status!==0)return t.skip('unzip is not installed');
 const folder=mkdtempSync(join(tmpdir(),'promotion-backup-'));t.after(()=>rmSync(folder,{recursive:true}));
 const path=join(folder,'backup.zip');writeFileSync(path,new Uint8Array(await (await make()).arrayBuffer()));
 const result=spawnSync('unzip',['-t',path],{encoding:'utf8'});assert.equal(result.status,0,result.stdout+result.stderr);
});

const rejects=(blob,pattern)=>assert.rejects(()=>readBackup(blob),error=>{assert.match(error.message,pattern);return true;});
const pack=async files=>{const zip=zipWriter();for(const {name,data}of files)await zip.add(name,data);return zip.finish();};
// Rewrites one entry of a valid backup with a correct checksum, so that only
// the content check can refuse it.
async function rewrite(blob,change){
 const entries=await unzip(blob),files=[];
 for(const entry of entries.values()){const bytes=await entry.bytes();files.push({name:entry.name,data:change(entry.name,bytes)??bytes});}
 return await pack(files);
}
const json=(name,edit)=>(entry,bytes)=>entry===name?new TextEncoder().encode(JSON.stringify(edit(JSON.parse(new TextDecoder().decode(bytes))))):undefined;

test('a damaged byte is refused, or sits where it changes no data',async()=>{
 const bytes=new Uint8Array(await (await make()).arrayBuffer()),original=await readBackup(new Blob([bytes]));
 const content=async b=>JSON.stringify([b.createdAt,b.counts,b.browser,plain(b.stores),await b.stores.files[0].blob.text(),[...new Uint8Array(await b.stores.evidence[0].blob.arrayBuffer())]]);
 const expected=await content(original);let refused=0;
 for(let at=0;at<bytes.length;at+=13){
  const damaged=bytes.slice();damaged[at]^=1;let result;
  try{result=await readBackup(new Blob([damaged]));}catch(error){assert.match(error.message,/sao lưu/);refused++;continue;}
  assert.equal(await content(result),expected,'byte '+at);
 }
 assert.ok(refused>100);
});
test('a download that stopped halfway is refused',async()=>{
 const blob=await make();await rejects(blob.slice(0,Math.floor(blob.size/2)),/không phải bản sao lưu|chưa tải xong/);
});
test('files that are not a backup are refused',async()=>{
 await rejects(new Blob(['mã,tiền\n1,2']),/không phải bản sao lưu/);await rejects(new Blob([]),/không phải bản sao lưu/);
 await rejects(await pack([{name:'xl/workbook.xml',data:new TextEncoder().encode('<x/>')}]),/không phải bản sao lưu/);
});
test('a backup from a newer page asks for an update instead of guessing',async()=>{
 await rejects(await rewrite(await make(),json('manifest.json',m=>({...m,version:BACKUP_VERSION+1}))),/phiên bản mới hơn/);
});
test('a part removed from the file is refused',async()=>{
 const entries=await unzip(await make()),files=[];
 for(const entry of entries.values())if(!entry.name.startsWith('data/edits'))files.push({name:entry.name,data:await entry.bytes()});
 await rejects(await pack(files),/thiếu/);
});
test('records the page could not use are refused',async()=>{
 const blob=await make();
 for(const [name,edit]of [
  ['data/edits-0001.json',()=>({})],
  ['data/edits-0001.json',list=>[{...list[0],id:7}]],
  ['data/edits-0001.json',()=>[null]],
  ['data/datasets-0001.json',list=>[{...list[0],bundle:{kind:'khác'}}]],
  ['data/datasets-0002.json',()=>[sourceFixture('saved-a')]],
  ['data/links-0001.json',list=>[{...list[0],url:'https://example.com/contract/detail/1'}]],
  ['data/links-0001.json',list=>[{...list[0],url:'javascript:alert(1)'}]],
  ['data/files-0001.json',list=>[{...list[0],blob:{entry:'source-files/khac.csv',type:''}}]],
 ])await rejects(await rewrite(blob,json(name,edit)),/không hợp lệ|thiếu/);
});
