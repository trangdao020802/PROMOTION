import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {build} from 'esbuild';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
// The drawer Summary explains how CALC reached the amount due and names a
// shortfall that is exactly a deposit balance still held on its DEP.
const bundle=build({entryPoints:[new URL('../src/supplied/dashboard.js',import.meta.url).pathname],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',external:['react','react/jsx-runtime','react-dom'],define:{__APP_BASE_PATH__:'"/"',__CALC_REVISION__:'"qa"'},loader:{'.css':'empty','.svg':'empty','.png':'empty'},logLevel:'error'});
const ct='QA2612-CT-0000001';
const account=(over={})=>({ct,status:'CÒN THIẾU CT 2.430.000 đ',blocking:true,calcTarget:25920000,received:23490000,difference:-2430000,net:23490000,target:null,unallocatedDeposit:2430000,warnings:[],unlinkedDeposits:[],events:[{from:'QA2612-DEP-0000001',to:ct,amount:23490000,invoiceBacked:true}],...over});
const cells={M:28350000,N:0,O:2430000,Q:25920000};
test('the Summary shows the subtracted Giftcode and names a shortfall equal to the unallocated deposit',async()=>{
 const dir=fs.mkdtempSync(new URL('../node_modules/.cache-qa-summary-',import.meta.url).pathname);
 try{
  fs.writeFileSync(dir+'/dashboard.mjs',(await bundle).outputFiles[0].text);
  const {ContractSummary}=await import(dir+'/dashboard.mjs');
  const html=props=>renderToStaticMarkup(React.createElement(ContractSummary,props));
  const full=html({account:account(),cells});
  assert.match(full,/Phải đóng \(CALC\) = Course fee 28\.350\.000 − Discount 0 − Giftcode 2\.430\.000 = <strong>25\.920\.000<\/strong>/);
  assert.match(full,/Phần còn thiếu 2\.430\.000 bằng số cọc còn chưa phân bổ 2\.430\.000/);
  assert.match(full,/Giftcode đã được trừ/);
  // A different shortfall, an overpayment or no deposit balance gets no deposit note.
  assert.doesNotMatch(html({account:account({difference:-3000000,received:22920000}),cells}),/summary-deposit-gap/);
  assert.doesNotMatch(html({account:account({difference:500000,received:26420000}),cells}),/summary-deposit-gap/);
  assert.doesNotMatch(html({account:account({unallocatedDeposit:0}),cells}),/summary-deposit-gap/);
  // An incomplete CALC row is not explained with invented zeros.
  assert.doesNotMatch(html({account:account(),cells:{...cells,O:null,Q:null}}),/summary-calc-breakdown/);
  assert.doesNotMatch(html({account:account()}),/summary-calc-breakdown/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
