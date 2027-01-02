import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {build} from 'esbuild';

const {outputFiles:[{text}]}=await build({stdin:{contents:`import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import {RestorePreview,BackupMenuItem,RestoredNotice} from './src/local/BackupDialog.tsx';
 export const preview=props=>renderToStaticMarkup(React.createElement(RestorePreview,props));export const notice=props=>renderToStaticMarkup(React.createElement(RestoredNotice,props));export const menu=props=>renderToStaticMarkup(React.createElement(BackupMenuItem,props));`,resolveDir:new URL('..',import.meta.url).pathname,loader:'js'},bundle:true,platform:'node',format:'cjs',write:false,jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'}});
const module={exports:{}};new Function('module','exports','require',text)(module,module.exports,createRequire(import.meta.url));
const {preview,menu,notice}=module.exports;

const counts={datasets:3,files:9,edits:41,vouchers:5,links:120,evidence:2,settings:4,courseSources:38},none={datasets:0,files:0,edits:0,vouchers:0,links:0,evidence:0,settings:0,courseSources:0};
const backup={createdAt:'2027-01-02T07:05:00.000Z',counts,unreadable:[]};
const restoreButton=html=>html.match(/<button[^>]*data-action="restore"[^>]*>/)[0];
const cells=(html,label)=>html.match(new RegExp('<th scope="row">'+label+'</th><td>([^<]*)</td><td>([^<]*)</td>')).slice(1);

test('the preview compares the file with what this browser holds',()=>{
 const html=preview({backup,current:{...none,datasets:1,edits:7},confirmed:false});
 assert.deepEqual(cells(html,'Bộ nguồn'),['3','1']);assert.deepEqual(cells(html,'Hồ sơ đã sửa hoặc duyệt'),['41','7']);assert.deepEqual(cells(html,'Link Hub'),['120','0']);
});
test('existing data is replaced only after the person confirms',()=>{
 const current={...none,edits:1};
 assert.match(restoreButton(preview({backup,current,confirmed:false})),/disabled/);assert.doesNotMatch(restoreButton(preview({backup,current,confirmed:true})),/disabled/);
});
test('an empty browser can restore straight away',()=>{
 const html=preview({backup,current:none,confirmed:false});
 assert.doesNotMatch(restoreButton(html),/disabled/);assert.doesNotMatch(html,/type="checkbox"/);
});
test('an updated policy counts as data, even with no source bundle',()=>{
 const html=preview({backup,current:{...none,settings:2},confirmed:false});
 assert.match(restoreButton(html),/disabled/);assert.match(html,/type="checkbox"/);assert.deepEqual(cells(html,'Chính sách và dữ liệu thu từ Hub'),['4','2']);
});
test('the notice says when amounts read from Hub could not be restored',()=>{
 assert.doesNotMatch(notice({restored:{createdAt:backup.createdAt,paidSaved:true}}),/Hub/);assert.match(notice({restored:{createdAt:backup.createdAt,paidSaved:false}}),/Đọc số đã đóng từ Hub/);
});
test('restoring waits while the page is still saving or reading Hub',()=>{
 const html=preview({backup,current:none,confirmed:true,blocked:true});
 assert.match(restoreButton(html),/disabled/);assert.match(html,/đang đọc Hub/);
});
test('files missing from the backup are named before restoring',()=>{
 assert.match(preview({backup:{...backup,unreadable:['duyệt.pdf']},current:none,confirmed:false}),/duyệt\.pdf/);
});
test('the menu says when nothing has been backed up yet',()=>{
 assert.match(menu({}),/Chưa sao lưu lần nào/);
});
