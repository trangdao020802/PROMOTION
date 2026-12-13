import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

async function load(){
 const out=await build({entryPoints:[path.resolve('src/local/InvoiceEvidence.tsx')],bundle:true,write:false,format:'esm',platform:'node',jsx:'automatic',external:['react','react-dom','react/jsx-runtime'],logLevel:'error'});
 const dir=fs.mkdtempSync(path.join(path.resolve('node_modules'),'.invoice-evidence-'));
 try{fs.writeFileSync(path.join(dir,'m.mjs'),out.outputFiles[0].text);return (await import(path.join(dir,'m.mjs'))).default;}
 finally{fs.rmSync(dir,{recursive:true,force:true});}
}
const key='e92163e8-15c7-4cd5-8e17-114c7ed465b2',pdf='https://hub24.apollo.vn:7777/Downloads/EInvoice/'+key+'.pdf';

test('the invoice number links to the Hub E-Invoice PDF and the FKey line is hidden',async()=>{
 const InvoiceEvidence=await load();
 const html=renderToStaticMarkup(React.createElement(InvoiceEvidence,{payment:{vat:'00000426',eInvoiceKey:key,invoiceDate:'2026-10-12'}}));
 assert.match(html,new RegExp('<a class="invoice-pdf" href="'+pdf.replace(/[.?]/g,'\\$&')+'" target="_blank" rel="noopener noreferrer"[^>]*>00000426</a>'));
 assert.doesNotMatch(html,/E-Invoice: /);assert.doesNotMatch(html,/invoice-key/);
 assert.match(html,/title="Xem hóa đơn PDF trên Hub · E-Invoice e92163e8/);
 assert.match(html,/Ngày hóa đơn: 12\/10\/2026/);
});
test('a key without an invoice number still opens the PDF; no key keeps plain text',async()=>{
 const InvoiceEvidence=await load();
 const keyOnly=renderToStaticMarkup(React.createElement(InvoiceEvidence,{payment:{vat:key}}));
 assert.match(keyOnly,/>Xem hóa đơn PDF<\/a>/);assert.match(keyOnly,/Chưa đọc số hóa đơn/);
 const plain=renderToStaticMarkup(React.createElement(InvoiceEvidence,{payment:{vat:'0000532'}}));
 assert.match(plain,/<strong>0000532<\/strong>/);assert.doesNotMatch(plain,/<a /);
});
