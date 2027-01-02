import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readBackup,BACKUP_STORES} from '../src/core/backup.mjs';
import {database,all,get,put,putAll,replaceAll} from '../src/local/db.mjs';
import {makeBackup,restoreBackup,storedCounts,backupFileName,lastBackup,rememberBackup} from '../src/local/backup.mjs';
import {sourceFixture} from './helpers/source-fixture.mjs';

const values=new Map();
globalThis.localStorage={get length(){return values.size;},key:i=>[...values.keys()][i]??null,getItem:k=>values.get(k)??null,setItem:(k,v)=>void values.set(k,String(v)),removeItem:k=>void values.delete(k)};
const messages=[];globalThis.BroadcastChannel=class{constructor(name){this.name=name;}postMessage(value){messages.push([this.name,value]);}};
async function fill(){
 values.clear();await replaceAll({});
 await putAll('datasets',[sourceFixture('saved-a')]);
 await put('files',{id:'saved-a-p',name:'payment.csv',createdAt:'2026-11-20T08:00:00.000Z',blob:new Blob(['a,b\n1,2'],{type:'text/csv'})});
 await put('edits',{id:'e1',recordId:'r1',version:4,patch:{note:'Giữ nguyên'}});
 await put('vouchers',{id:'QA-GIFT',code:'QA-GIFT',amount:500000,version:1});
 await put('settings',{id:'current',datasetId:'saved-a'});
 await put('recordSnapshots',{id:'s1',signature:'old'});
 localStorage.setItem('promotion-hub-paid:v1:saved-a','{"rows":[1]}');
}

test('a backup restores the same data into an empty browser',async()=>{
 await fill();
 const dataset=await get('datasets','saved-a'),edit=await get('edits','e1'),{blob}=await makeBackup();
 values.clear();await replaceAll({});assert.deepEqual(await all('datasets'),[]);
 await restoreBackup(await readBackup(blob));
 assert.deepEqual(await get('datasets','saved-a'),dataset);assert.deepEqual(await get('edits','e1'),edit);
 assert.equal((await get('settings','current')).datasetId,'saved-a');
 assert.equal(await (await get('files','saved-a-p')).blob.text(),'a,b\n1,2');
 assert.equal(localStorage.getItem('promotion-hub-paid:v1:saved-a'),'{"rows":[1]}');
});
test('restoring replaces what was there, including old saved calculations',async()=>{
 await fill();const {blob}=await makeBackup();
 await put('edits',{id:'later',recordId:'r2',version:1,patch:{}});await put('vouchers',{id:'LATER',code:'LATER',version:1});localStorage.setItem('promotion-hub-paid:v1:later','{"rows":[]}');
 await restoreBackup(await readBackup(blob));
 assert.deepEqual((await all('edits')).map(e=>e.id),['e1']);assert.deepEqual((await all('vouchers')).map(v=>v.id),['QA-GIFT']);
 assert.deepEqual(await all('recordSnapshots'),[]);assert.equal(localStorage.getItem('promotion-hub-paid:v1:later'),null);
});
test('amounts read from Hub that no longer fit are reported, not dropped in silence',async()=>{
 await fill();const backup=await readBackup((await makeBackup()).blob),setItem=localStorage.setItem;
 assert.deepEqual(await restoreBackup(backup),{paidSaved:true});
 localStorage.setItem=()=>{throw new DOMException('full','QuotaExceededError');};
 try{assert.deepEqual(await restoreBackup(backup),{paidSaved:false});}finally{localStorage.setItem=setItem;}
 assert.equal((await all('edits')).length,1);
});
test('other open tabs are told only after the restored data is saved',async()=>{
 await fill();const backup=await readBackup((await makeBackup()).blob);messages.length=0;
 await restoreBackup(backup);assert.deepEqual(messages,[['promotion-restored','restored']]);
 backup.stores.edits=[{id:'bad',value:()=>{}}];await assert.rejects(()=>restoreBackup(backup));assert.equal(messages.length,1);
});
test('a restore that cannot finish keeps every old record',async()=>{
 await fill();
 const backup=await readBackup((await makeBackup()).blob);
 backup.stores.edits=[];backup.stores.settings=[{id:'current',datasetId:'x'},{id:'bad',value:()=>{}}];
 await assert.rejects(()=>restoreBackup(backup),/Dữ liệu cũ vẫn còn nguyên/);
 assert.deepEqual((await all('edits')).map(e=>e.id),['e1']);assert.equal((await get('settings','current')).datasetId,'saved-a');
 assert.equal((await all('datasets')).length,1);assert.equal((await all('recordSnapshots')).length,1);
});
test('the comparison before restoring counts what this browser holds',async()=>{
 await fill();assert.deepEqual(await storedCounts(),{datasets:1,files:1,edits:1,vouchers:1,links:0,evidence:0,settings:1,courseSources:0});
});
test('a backup that would not restore is reported when it is made, not when it is needed',async()=>{
 await fill();await put('links',{id:'x',ct:'x',url:'https://example.com/'});
 await assert.rejects(()=>makeBackup(),/không đọc lại được/);
});
test('every store of the browser is in the backup, except the rebuilt calculations',async()=>{
 assert.deepEqual([...(await database()).objectStoreNames].filter(name=>name!=='recordSnapshots').sort(),[...BACKUP_STORES].sort());
});
test('the file name carries the local date and time',()=>{
 assert.equal(backupFileName(new Date(2027,0,2,9,5)),'Promotion_sao-luu_2027-01-02_09h05.zip');
 assert.equal(backupFileName(new Date(2027,0,2,9,5),{beforeRestore:true}),'Promotion_truoc-khoi-phuc_2027-01-02_09h05.zip');
});
test('the last backup time belongs to this browser and is not restored from a file',async()=>{
 await fill();assert.equal(lastBackup(),null);rememberBackup('2027-01-02T07:05:00.000Z');
 const {blob}=await makeBackup();rememberBackup('2027-01-03T07:05:00.000Z');
 await restoreBackup(await readBackup(blob));assert.equal(lastBackup(),'2027-01-03T07:05:00.000Z');
});
