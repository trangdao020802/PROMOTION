import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
import {amountsFromTable,filterContractAmounts,contractAmountsReadable,hubMoney} from '../src/core/hub-contract-amounts.mjs';
const A='QA2610-CT-000101',B='QA2610-CT-000102',C='QA2610-CT-000103';
const list={headers:['STT','Contract code','Student code','Student name','Phone','Final amount','Paid amount','Remain amount'],rows:[
 ['1',A+'\nActive','QA-S1','Học viên Một','PRIVATE-DO-NOT-COPY','12.000.000','7.000.000','5.000.000'],
 ['2',B,'QA-S2','Học viên Hai','PRIVATE-DO-NOT-COPY','9.600.000 ₫','9,600,000','0'],
 ['3','QA2610-CT-000199','QA-OTHER','Không yêu cầu','','1','1','0'],
]};

test('Hub money values accept JSON numbers and Vietnamese or English formatted text',()=>{
 for(const [value,expected]of [[7000000,7000000],['9.600.000',9600000],['9,600,000',9600000],['1.234.567 ₫',1234567],['1,234,567.50',1234567.5],['-250.000',-250000],['0',0]])assert.equal(hubMoney(value),expected,String(value));
 for(const value of ['','abc','12/10/2026',true,null,undefined,'1e20',Infinity])assert.equal(hubMoney(value),null,String(value));
});

test('the saved Contract list names the paid column it used and never carries the other columns',()=>{
 const value=amountsFromTable(list);assert.equal(value.source,'table');assert.equal(value.fields.paid,'Paid amount');assert.equal(value.derived,false);
 assert.deepEqual(value.rows[0],{ct:A,paid:7000000,total:12000000,remaining:5000000,student:'QA-S1',studentName:'Học viên Một'});assert.equal(value.rows[1].paid,9600000);
 assert.ok(!JSON.stringify(value.rows).includes('PRIVATE-DO-NOT-COPY'));
 // Without a paid column the amount is the total less what remains, and says so.
 const derived=amountsFromTable({headers:['Contract code','Final amount','Remain amount'],rows:[[A,'12.000.000','5.000.000']]});assert.equal(derived.derived,true);assert.equal(derived.rows[0].paid,7000000);assert.ok(contractAmountsReadable(derived));
 assert.equal(contractAmountsReadable(amountsFromTable({headers:['Contract code','Status'],rows:[[A,'Active']]})),false);
});
test('amounts are validated and limited to the requested CTs',()=>{
 const value=amountsFromTable(list),filtered=filterContractAmounts(value,[A,B,C]);
 assert.deepEqual(filtered.rows.map(r=>r.ct),[A,B]);assert.equal(filtered.fields.paid,'Paid amount');
 for(const bad of [{...value,source:'guess'},{...value,rows:[{...value.rows[0],paid:'7000000'}]},{...value,rows:[{...value.rows[0],ct:'NOT-A-CODE'}]},{...value,fields:{...value.fields,paid:'<b>x</b>'}},{...value,rows:[{...value.rows[0],student:'bad student!'}]}])assert.equal(filterContractAmounts(bad,[A]),null);
 assert.equal(filterContractAmounts(null,[A]),null);
});

const panel=build({entryPoints:[new URL('../src/local/HubPaidAmounts.tsx',import.meta.url).pathname],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',external:['react','react/jsx-runtime']});
test('the panel sums paid amounts per student, compares them with Promotion and exports one CSV line per CT',async()=>{
 const dir=fs.mkdtempSync(new URL('../node_modules/.cache-qa-paid-',import.meta.url).pathname);
 const file=dir+'/panel.mjs';fs.writeFileSync(file,(await panel).outputFiles[0].text);
 try{
  const {paidRecords,paidSummary,paidCSV}=await import(file);
  const rows=[{ct:A,cells:{F:'QA-S1',G:'Học viên Một',W:6500000}},{cells:{contractTotal:C,F:'QA-S1',G:'Học viên Một',W:1000000}},{ct:B,cells:{F:'QA-S2',G:'Học viên Hai',W:9600000}},{ct:'QA2610-DEP-000004',cells:{F:'QA-S3',G:'Ba',W:500000}},{ct:A,cells:{F:'QA-S1',W:6500000}}];
  const records=paidRecords(rows);assert.equal(records.length,4);
  const hub=new Map(filterContractAmounts(amountsFromTable(list),[A,B]).rows.map(r=>[r.ct,{...r,field:'PaidAmount',month:'2026-10'}]));
  const {list:students,total}=paidSummary(records,hub);
  assert.equal(total.students,3);assert.equal(total.paid,16600000);assert.equal(total.collected,17600000);assert.equal(total.missing,1);assert.equal(total.notContract,1);
  const one=students.find(s=>s.student==='QA-S1');assert.deepEqual(one.cts,[A,C]);assert.equal(one.paid,7000000);assert.deepEqual(one.missing,[C]);
  const csv=paidCSV(records,hub);assert.ok(csv.startsWith('﻿Student ID,'));assert.match(csv,/QA-S1,Học viên Một,QA2610-CT-000101,7000000,12000000,5000000,6500000,500000,PaidAmount,10\/2026/);assert.match(csv,/QA2610-CT-000103,Chưa thấy trên Hub/);assert.match(csv,/Không thuộc danh sách CT/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
