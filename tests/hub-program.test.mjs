import test from 'node:test';
import assert from 'node:assert/strict';
import {LIST_LIMIT,REPORT_PROGRAM_EDITION,reportProgramLink,hubListMonths,listProgramLink,hubListFile} from '../src/core/hub-program.mjs';

const v='promotion-hub:v'+REPORT_PROGRAM_EDITION;
test('the report link holds only the month, the months before it and the chosen reports',()=>{
 assert.equal(reportProgramLink('2027-01',1,['payment','transfer','payment']),v+'/bao-cao/2027-01/1/13');
 assert.equal(reportProgramLink('2027-01',0,['transfer','export','payment']),v+'/bao-cao/2027-01/0/123');
 for(const bad of [['2027-13',0,['export']],['2027-1',0,['export']],['',0,['export']],['2027-01" -Command calc',0,['export']],['2027-01',3,['export']],['2027-01','0',['export']],['2027-01',0,[]],['2027-01',0,['other']],['2027-01',0,undefined]])assert.equal(reportProgramLink(...bad),'',JSON.stringify(bad));
});
test('codes are grouped into the monthly list that holds them, the largest first',()=>{
 const {lists,unknown}=hubListMonths(['HN2612-CT-000001','HN2612-CT-000002','HN2612-CT-000002','TM2701-CT-0000003','2611-DEP-000004','HN2613-CT-000005','','not a code',null]);
 assert.deepEqual(lists.map(l=>[l.key,l.kind,l.month,l.codes.length]),[['c2612','contract','2026-12',2],['d2611','deposit','2026-11',1],['c2701','contract','2027-01',1]]);
 assert.deepEqual(unknown,['HN2613-CT-000005']);
 assert.equal(listProgramLink(lists),v+'/danh-sach/c2612.d2611.c2701');assert.equal(listProgramLink([]),'');
});
test('lists not received yet are asked for first and one start never asks for too many',()=>{
 const codes=Array.from({length:30},(_,i)=>'HN'+String(23+Math.floor(i/12))+String(i%12+1).padStart(2,'0')+'-CT-000001');
 const all=hubListMonths(codes).lists,received=new Set(all.slice(0,5).map(l=>l.key)),again=hubListMonths(codes,received).lists;
 assert.equal(again.length,30);assert.ok(again.slice(0,25).every(l=>!received.has(l.key)));
 assert.equal(listProgramLink(all).split('/').at(-1).split('.').length,LIST_LIMIT);
});
test('only the names the program gives its lists count as a list',()=>{
 assert.deepEqual(hubListFile('Hub_ContractList_2026-12.html'),{key:'c2612',kind:'contract',month:'2026-12'});
 assert.deepEqual(hubListFile('hub_depositlist_2027-01.htm'),{key:'d2701',kind:'deposit',month:'2027-01'});
 for(const name of ['Hub_PaymentList_2026-12.html','Hub_ContractList_2026-13.html','Hub_ContractList_2026-12 (1).html','Contract.html','',undefined])assert.equal(hubListFile(name),null,String(name));
});
