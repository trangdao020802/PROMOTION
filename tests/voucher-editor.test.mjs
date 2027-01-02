import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {build} from 'esbuild';

const compiled=build({entryPoints:[new URL('../src/local/VoucherEditor.tsx',import.meta.url).pathname],bundle:true,write:false,format:'cjs',platform:'node',jsx:'transform',plugins:[{name:'voucher-editor-test',setup(builder){
 builder.onResolve({filter:/^react$/},()=>({path:'react',namespace:'qa'}));
 builder.onLoad({filter:/.*/,namespace:'qa'},()=>({contents:'export const {useState,useRef,useEffect,useCallback}=globalThis.qa.react; export default globalThis.qa.react;',loader:'js'}));
}}]});
const profile={ct:'QA2611-CT-000001',studentId:'QA-EDITOR',studentName:'HỌC VIÊN KIỂM THỬ',center:'QA1'};
function nodes(tree){return tree&&typeof tree==='object'?[tree,...(tree.children??[]).flat(Infinity).flatMap(nodes)]:[];}
async function mountEditor(initial={}){
 const hooks=[],timers=new Map(),effects=[];
 let cursor=0,clock=0,nextTimer=0,pending=false,tree,Editor;
 const same=(a,b)=>a&&b&&a.length===b.length&&a.every((value,index)=>Object.is(value,b[index]));
 const react={
  createElement:(type,props,...children)=>({type,props:props??{},children}),
  useState(value){const index=cursor++;hooks[index]??={value:typeof value==='function'?value():value};return [hooks[index].value,next=>{const value=typeof next==='function'?next(hooks[index].value):next;if(!Object.is(value,hooks[index].value)){hooks[index].value=value;pending=true;}}];},
  useRef(value){const index=cursor++;hooks[index]??={current:value};return hooks[index];},
  useCallback(callback,deps){const index=cursor++;if(!same(hooks[index]?.deps,deps))hooks[index]={callback,deps};return hooks[index].callback;},
  useEffect(callback,deps){const index=cursor++;if(!same(hooks[index]?.deps,deps)){const old=hooks[index];hooks[index]={deps};effects.push(()=>{old?.cleanup?.();hooks[index].cleanup=callback();});}},
 };
 const qa={react};
 const module={exports:{}},context=vm.createContext({qa,module,exports:module.exports,AbortController,URL,console,window:{addEventListener(){},removeEventListener(){}},setTimeout:(callback,ms)=>{const id=++nextTimer;timers.set(id,{callback,at:clock+ms});return id;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext((await compiled).outputFiles[0].text,context);Editor=module.exports.default;
 const props={initial,profile,onSave:async value=>value};
 function render(){
  do{pending=false;cursor=0;tree=Editor(props);for(const effect of effects.splice(0))effect();}while(pending);
 }
 async function settle(){for(let turn=0;turn<16;turn++){await Promise.resolve();if(pending)render();}}
 render();
 return {
  settle,
  code:()=>nodes(tree).find(node=>node.type==='input'&&node.props.maxLength===150),
  rate:()=>nodes(tree).find(node=>node.type==='input'&&Number(node.props.max)===100),
  button:()=>nodes(tree).find(node=>node.type==='button'&&node.children.includes('Điền mức giảm theo tên mã')),
  async enter(code){this.code().props.onChange({target:{value:code}});await settle();},
  async advance(ms){clock+=ms;for(const [id,timer] of [...timers])if(timer.at<=clock){timers.delete(id);timer.callback();}await settle();},
  async clickFill(){this.button().props.onClick();await settle();},
  text:()=>JSON.stringify(tree),
 };
}
test('typing a Giftcode that names its discount fills the percent and the month of the Contract after a pause',async()=>{
 const editor=await mountEditor();await editor.enter('20%DACQUYENCUM9DAB7DA1F4E');
 await editor.advance(449);assert.equal(editor.rate(),undefined);
 await editor.advance(1);assert.equal(editor.rate().props.value,20);
 assert.match(editor.text(),/2026-11-01/);assert.match(editor.text(),/2026-11-30/);assert.match(editor.text(),/tháng của CT/);assert.match(editor.text(),/suy từ tên Giftcode/);
 // The user's own value stays; only what is missing is filled again.
 editor.rate().props.onChange({target:{value:'25'}});await editor.settle();await editor.advance(1000);assert.equal(editor.rate().props.value,25);assert.doesNotMatch(editor.text(),/suy từ tên Giftcode/);
 await editor.clickFill();assert.equal(editor.rate().props.value,25);assert.match(editor.text(),/không thay đổi/);
});
test('only the code left in the field after the pause is used',async()=>{
 const editor=await mountEditor();await editor.enter('15%QA-FIRST');await editor.advance(300);await editor.enter('30%QA-SECOND');
 await editor.advance(300);assert.equal(editor.rate(),undefined);await editor.advance(150);assert.equal(editor.rate().props.value,30);assert.ok(!editor.text().includes('QA-FIRST'));
});
test('a Giftcode without a percent fills nothing and points to the Voucher list on Hub',async()=>{
 const editor=await mountEditor();await editor.enter('QA-NO-PERCENT');await editor.advance(450);
 assert.equal(editor.rate(),undefined);assert.match(editor.text(),/không ghi rõ mức giảm/);assert.match(editor.text(),/hub24\.apollo\.vn:7777\/giftcode\/manage/);
});
test('a Voucher saved with values from Hub keeps them',async()=>{
 const url='https://hub24.apollo.vn:7777/giftcode/detail/12345',editor=await mountEditor({code:'20%QA-SAVED',hubUrl:url,label:'QA voucher',center:'QA1',startDate:'2026-11-01',endDate:'2026-11-30',type:'percent',rate:.15,status:'PENDING',version:2});
 await editor.advance(1000);assert.equal(editor.rate().props.value,15);assert.ok(editor.text().includes(url));
});
