import 'fake-indexeddb/auto';
import test from 'node:test';
import assert from 'node:assert/strict';
import {detailLinks} from '../src/core/hub-list-links.mjs';
import {localFetch} from '../src/local/api.mjs';
import {put,get} from '../src/local/db.mjs';

const HUB='https://hub24.apollo.vn:7777',A='QA2701-CT-000101',B='QA2701-CT-000102',D='2611-DEP-000103';
const row=(...cells)=>{const all=cells.map(c=>Array.isArray(c)?{text:c[0],html:c[1]}:{text:c,html:c});return {text:all.map(c=>c.text).join(' '),html:'<td>'+all.map(c=>c.html).join('</td><td>')+'</td>',cells:all};};
const link=(code,path)=>[code,'<a href="'+path+'">'+code+'</a>'];

test('each code gets the detail link written in its own cell, with the full address of Hub',()=>{
 const r=detailLinks([row('1',link(A,'/contract/detail/9001'),'Học viên'),row('2',link(B,HUB+'/contract/detail/9002'),''),row('3',link(D,'/Deposit/view?id=77'),'')]);
 assert.deepEqual(r.links,[{ct:A,url:HUB+'/contract/detail/9001'},{ct:B,url:HUB+'/contract/detail/9002'},{ct:D,url:HUB+'/Deposit/view?id=77'}]);
 assert.deepEqual(r.conflicts,[]);assert.deepEqual(r.codes,[A,B,D]);
});
test('a link on a button elsewhere in the row counts only on a contract or deposit list',()=>{
 const rows=[row(A,'Học viên',['Xem','<button onclick="window.open(\'/contract/detail/9001\')">Xem</button>'])];
 assert.deepEqual(detailLinks(rows).links,[]);assert.deepEqual(detailLinks(rows,{wholeRow:true}).links,[{ct:A,url:HUB+'/contract/detail/9001'}]);
});
test('a row that names two contracts, or a link to another site, attaches nothing',()=>{
 assert.deepEqual(detailLinks([row(A+' → '+B,['Xem','<a href="/contract/detail/9001">Xem</a>'])],{wholeRow:true}).links,[]);
 for(const path of ['https://example.com/contract/detail/9001','https://hub24.apollo.vn.example.com/contract/detail/9001','/contract/delete/9001','/contract/detail?id=9001','/contract/detail/0'])assert.deepEqual(detailLinks([row(link(A,path))],{wholeRow:true}).links,[],path);
 // A deposit link beside a contract code is not that contract's page.
 assert.deepEqual(detailLinks([row(link(A,'/Deposit/view/77'))],{wholeRow:true}).links,[]);
});
test('a code with two IDs and an ID with two codes are reported instead of guessed',()=>{
 const two=detailLinks([row(link(A,'/contract/detail/9001')),row(link(A,'/contract/detail/9002'))]);assert.deepEqual(two.links,[]);assert.deepEqual(two.conflicts,[A]);
 const shared=detailLinks([row(link(A,'/contract/detail/9001')),row(link(B,'/contract/detail/9001'))]);assert.deepEqual(shared.links,[]);assert.deepEqual(shared.conflicts.sort(),[A,B]);
 assert.equal(detailLinks([row(link(A,'/contract/detail/9001')),row(link(A,'/contract/detail/9001'))]).links.length,1);
});
test('received links fill only codes without one; a saved link is never replaced',async()=>{
 const send=async links=>{const r=await localFetch('/api/hub-links',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({links})});return {ok:r.ok,...await r.json()};};
 await put('links',{id:B,ct:B,url:HUB+'/contract/detail/5555',source:'manual',version:3});
 const first=await send([{ct:A,url:HUB+'/contract/detail/9001'},{ct:B,url:HUB+'/contract/detail/9002'}]);
 assert.equal(first.ok,true);assert.deepEqual(first.saved.map(l=>[l.ct,l.version]),[[A,1]]);assert.deepEqual(first.conflicts,[B]);
 assert.equal((await get('links',B)).url,HUB+'/contract/detail/5555');assert.equal((await get('links',B)).version,3);
 const again=await send([{ct:A,url:HUB+'/contract/detail/9001/'},{ct:B,url:HUB+'/contract/detail/5555'}]);assert.deepEqual([again.saved.length,again.existing,again.conflicts.length],[0,2,0]);
 // One bad link means the page was read wrongly: nothing from it is kept.
 const bad=await send([{ct:D,url:HUB+'/Deposit/view/77'},{ct:'QA2701-CT-000199',url:'https://example.com/contract/detail/1'}]);assert.equal(bad.ok,false);assert.equal(await get('links',D),undefined);
});
