import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../reference/hub/'+name,import.meta.url),'utf8');
const SOURCE=7,HUB=9,wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
// Background service worker with stubbed Chrome APIs: one Promotion tab and one
// Hub tab. `alive` lists the request ids the Promotion page still waits for.
function worker({alive=new Set(),agentKey={value:'agent-1'}}={}){
 const store={},emitted=[],runs=[];let listener;
 const context=vm.createContext({console,URL,Date,Promise,setTimeout,clearTimeout,crypto:globalThis.crypto});
 context.importScripts=(...names)=>{for(const name of names)vm.runInContext(read(name),context);};
 context.chrome={
  storage:{session:{get:async key=>({[key]:store[key]}),set:async value=>{Object.assign(store,structuredClone(value));},remove:async key=>{delete store[key];}}},
  tabs:{query:async()=>[{id:HUB,url:'https://hub24.apollo.vn:7777/home',windowId:1,lastAccessed:1}],
   sendMessage:async(tab,message)=>{
    if(tab===HUB){if(message.type==='hub-agent-ping')return {ready:true,version:context.PromotionHub.VERSION,agentKey:agentKey.value};if(message.type==='hub-agent-run'){runs.push(message.id);return {accepted:true};}return {};}
    if(message.type==='hub-job-alive')return {alive:alive.has(message.id)};
    emitted.push(message);return undefined;
   },onRemoved:{addListener(){}},onUpdated:{addListener(){}}},
  runtime:{onMessage:{addListener:fn=>{listener=fn;}}}
 };
 vm.runInContext(read('background.js'),context);
 const sender={tab:{id:SOURCE,windowId:1},frameId:0,url:context.PromotionHub.SITE+'/',documentId:'promotion-doc'};
 const send=message=>new Promise(resolve=>{let done=false;listener(message,sender,value=>{done=true;resolve(value);});send.last={get done(){return done;}};});
 return {store,emitted,runs,alive,send,start:(id,code=id.toUpperCase())=>{alive.add(id);return send({type:'voucher-start',id,voucher:{code}});}};
}
test('a read requested while another live read holds Hub waits for its turn instead of failing',async()=>{
 const w=worker();
 assert.equal(JSON.stringify(await w.start('qa-a')),'{}');assert.equal(w.store.job.id,'qa-a');
 let second=null;const pending=w.start('qa-b').then(value=>{second=value;});
 await wait(700);assert.equal(second,null,'the second read must wait, not fail');assert.equal(w.store.job.id,'qa-a');
 assert.ok(w.emitted.some(m=>m.id==='qa-b'&&m.type==='progress'&&m.phase==='queue'&&/Voucher QA-A/.test(m.message)));
 w.alive.delete('qa-a');await w.send({type:'cancel',id:'qa-a'});
 await pending;assert.equal(JSON.stringify(second),'{}');assert.equal(w.store.job.id,'qa-b');assert.deepEqual(w.runs,['qa-a','qa-b']);
});
test('an orphaned read no longer awaited by Promotion is released at once',async()=>{
 const w=worker();await w.start('qa-old');w.alive.delete('qa-old');
 const started=Date.now();assert.equal(JSON.stringify(await w.start('qa-new')),'{}');assert.ok(Date.now()-started<400);
 assert.equal(w.store.job.id,'qa-new');assert.ok(w.emitted.some(m=>m.id==='qa-old'&&m.type==='error'&&m.code==='cancelled'));
});
test('a read whose Hub tab was reloaded is ended with an error for the page still waiting',async()=>{
 const key={value:'agent-1'},w=worker({agentKey:key});await w.start('qa-a');key.value='agent-2';
 assert.equal(JSON.stringify(await w.start('qa-b')),'{}');assert.equal(w.store.job.id,'qa-b');assert.equal(w.store.job.agentKey,'agent-2');
 assert.ok(w.emitted.some(m=>m.id==='qa-a'&&m.type==='error'&&m.code==='hub_frame_unavailable'));
});
test('a queued read cancelled by the page never starts later',async()=>{
 const w=worker();await w.start('qa-a');
 const queued=w.start('qa-b');await wait(100);await w.send({type:'cancel',id:'qa-b'});
 assert.equal(JSON.stringify(await queued),JSON.stringify({error:'Đã dừng.',code:'cancelled'}));assert.equal(w.store.job.id,'qa-a');assert.deepEqual(w.runs,['qa-a']);
});
test('the Promotion page reports which Hub reads it still waits for',async()=>{
 const listeners=[],posted=[];let runtimeListener;
 const context=vm.createContext({console,URL,Promise});
 vm.runInContext(read('core.js'),context);vm.runInContext(read('voucher-core.js'),context);
 const origin=context.PromotionHub.SITE;
 context.location={origin};
 context.window={addEventListener:(type,fn)=>listeners.push(fn),postMessage:value=>posted.push(value)};context.window.top=context.window;
 context.chrome={runtime:{id:'qa-extension',sendMessage:async()=>({}),onMessage:{addListener:fn=>{runtimeListener=fn;}}}};
 vm.runInContext(read('promotion.js'),context);
 const request=data=>{for(const fn of listeners)fn({source:context.window,origin,data:{channel:context.PromotionHub.CHANNEL,direction:'request',...data}});};
 const alive=id=>{let answer;runtimeListener({type:'hub-job-alive',id},{id:'qa-extension'},value=>{answer=value;});return answer?.alive;};
 request({action:'voucher',id:'qa-1',voucher:{code:'QA-1'}});request({action:'voucher',id:'qa-2',voucher:{code:'QA-2'}});
 assert.equal(alive('qa-1'),true);assert.equal(alive('qa-2'),true);assert.equal(alive('qa-other'),false);
 runtimeListener({type:'voucher-result',id:'qa-1'},{id:'qa-extension'},()=>{});assert.equal(alive('qa-1'),false);
 request({action:'cancel',id:'qa-2'});assert.equal(alive('qa-2'),false);
 let foreign;runtimeListener({type:'hub-job-alive',id:'qa-2'},{id:'other-extension'},value=>{foreign=value;});assert.equal(foreign,undefined);
});
