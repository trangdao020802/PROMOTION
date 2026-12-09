(() => {
 const P=globalThis.PromotionHub,V=globalThis.PromotionHubVoucher;
 const binding=/^promotion-hub:([\w-]{1,80}):([\w-]{1,80})$/.exec(window.name??'');
 if(location.origin!==P.HUB||window.top!==window&&!binding)return;
 const bridge=m=>chrome.runtime.sendMessage({...m,...(binding?{frameJob:binding[1],frameKey:binding[2]}:{})});
 void bridge({type:'context'}).then(job=>{
  if(job?.kind!=='voucher'||!V.voucherRequest(job.voucher))return;
  let done=false,inspecting=false,searched=false,filtering=false,login=false;
  // Hub pages that do not match the expected structure, or a finished search
  // without a Voucher, stop early instead of waiting for the full deadline.
  const started=Date.now(),deadline=started+45_000,code=job.voucher.code;
  let lastChange=started,lastMutation=started,busySince=0,sawBusy=false,searchedAt=0,searchFrom=0,searchBefore=null,searchTries=0,formTried=false,filteredAt=0,confirming=false;
  const visible=e=>!e.hidden&&e.getAttribute('aria-hidden')!=='true'&&(!e.getClientRects||e.getClientRects().length>0);
  const text=e=>String(e?.textContent??'').trim().replace(/\s+/g,' ');
  const send=message=>bridge({id:job.id,...message});
  const finish=async message=>{if(done)return;done=true;clearInterval(timer);observer.disconnect();const result=await send(message);if(result?.error)await send({type:'voucher-failure',reason:'unsupported'});};
  const setInput=(input,value)=>{const setter=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')?.set;if(!setter)throw Error('input');setter.call(input,value);for(const type of ['input','change','keyup'])input.dispatchEvent(new Event(type,{bubbles:true}));};
  // Loading indicators of Hub/AngularJS pages. A spinner left visible for more
  // than 10 seconds no longer blocks reading.
  // Hub's own XHR/fetch, counted by the page-world tracker of this hidden
  // frame. A request open for more than 20 seconds (long polling) is ignored.
  const net=()=>{
   const root=document.documentElement,get=k=>typeof root?.getAttribute==='function'?root.getAttribute(k):null,list=get('data-promotion-hub-net');
   if(list===null||list===undefined)return null;const now=Date.now();
   return {pending:String(list).split(',').map(Number).filter(t=>t>0&&now-t<20_000).length,start:Number(get('data-promotion-hub-net-start'))||0,end:Number(get('data-promotion-hub-net-end'))||0};
  };
  const busy=()=>{
   const n=net();if(n?.pending){if(searchedAt&&n.start>=searchFrom)sawBusy=true;return true;}
   const on=[...document.querySelectorAll('[aria-busy="true"],.dataTables_processing,#nprogress,#loading-bar,#loading-bar-spinner,.blockOverlay')].some(visible);
   if(!on){busySince=0;return false;}
   if(searchedAt)sawBusy=true;busySince||=Date.now();return Date.now()-busySince<10_000;
  };
  const keyword=()=>{
   const all=[...document.querySelectorAll('input')].filter(e=>visible(e)&&['text','search'].includes(e.type)&&!e.closest('.dataTables_filter')&&!/token|session|pass|auth|secret|credential/i.test(e.name)&&!/^\s*\d{2}[-\/]\d{2}[-\/]\d{4}/.test(e.value||''));
   // The Giftcode listing labels its single search box "Voucher name".
   for(const pattern of [/gift\s*code|voucher\s*(?:name|code|no)|keyword|search|^s$|^q$/i,/voucher/i]){
    const named=all.filter(e=>[e.name,e.id,e.placeholder].some(value=>pattern.test(value||'')));
    if(named.length)return named.length===1?named[0]:null;
   }
   return all.length===1?all[0]:null;
  };
  const listTables=()=>[...document.querySelectorAll('table')].filter(t=>headers(t).some(h=>/^voucher name$/i.test(h)));
  const listState=()=>{const tables=listTables(),rows=tables.flatMap(t=>[...t.querySelectorAll('tbody tr')]);return {tables:tables.length,raw:rows.filter(r=>r.querySelectorAll('td').length>1).length,empty:rows.some(r=>r.querySelectorAll('td').length<=1&&/no (?:data|matching|records?|results?|entries)|không (?:có|tìm thấy)/i.test(text(r))),signature:tables.length+':'+rows.length+':'+rows.map(text).join('\n')};};
  // What the listing showed, for the failure message: headers and counts only.
  const diagnose=(state,n)=>{
   const head=[...new Set([...document.querySelectorAll('table')].flatMap(headers))].filter(h=>h&&h.length<=40).slice(0,8);
   return ['bảng: '+(head.join(', ')||'không có'),state.raw+' dòng',state.empty?'Hub báo không có dữ liệu':'',n?(n.start>=searchFrom?'Hub đã trả kết quả tìm':'không thấy Hub gửi yêu cầu tìm'):'',searchTries>1?'đã tìm '+searchTries+' lần':''].filter(Boolean).join('; ').slice(0,300);
  };
  const safeForm=form=>{try{const action=new URL(form.getAttribute('action')||location.href,location.href);return (form.getAttribute('method')||'get').toLowerCase()==='get'&&action.origin===P.HUB&&action.pathname.toLowerCase()==='/giftcode/manage'&&!action.username&&!action.password;}catch{return false;}};
  // A labelled Search button, else an icon-only search button attached to the
  // keyword field. Create/Update and links to other pages are never chosen.
  const searchButton=input=>{
   const controls=[...document.querySelectorAll('button,input[type="submit"],input[type="button"],a')].filter(visible);
   const labelled=controls.filter(e=>/^(?:search|tìm kiếm|tìm)$/i.test(text(e)||e.value||''));
   if(labelled.length)return labelled.length===1?labelled[0]:null;
   const icon=e=>!text(e)&&!String(e.value??'').trim()&&(e.tagName!=='A'||/^(?:#.*|javascript:.*)?$/i.test(e.getAttribute('href')||''))&&(/search|magnif|tìm/i.test((e.getAttribute('title')||'')+' '+(e.getAttribute('aria-label')||''))||!!e.querySelector?.('[class*="search"],[class*="magnif"]'));
   for(let node=input.parentElement,depth=0;node&&depth<3;node=node.parentElement,depth++){const found=controls.filter(e=>node.contains?.(e)&&icon(e));if(found.length)return found.length===1?found[0]:null;}
   return null;
  };
  const press=input=>{if(typeof KeyboardEvent!=='function')return;for(const type of ['keydown','keypress','keyup'])input.dispatchEvent(new KeyboardEvent(type,{key:'Enter',code:'Enter',keyCode:13,which:13,charCode:type==='keypress'?13:0,bubbles:true,cancelable:true}));};
  // The Hub listing has only the "Voucher name" box and Create: the search runs
  // on Enter. Previously the reader waited for a Search button until timeout.
  const trigger=async input=>{
   if(!searchTries){const fields=V.observedVoucherSearch(input,location.href);const result=await send({type:'voucher-search-applied',code,...(fields?{fields}:{})});if(!result?.apply||done)return;}
   searched=true;searchTries++;searchFrom=Date.now();if(!confirming)searchBefore=listState().signature;sawBusy=false;
   setInput(input,code);
   // Apply-date filters are observed on this listing. Widen only those
   // recognized search controls; never inspect or submit record edit forms.
   if(searchTries===1)for(const e of document.querySelectorAll('input')){if(e===input||!visible(e)||!['text','date'].includes(e.type))continue;const m=e.value.match(/^\d{2}([-\/])\d{2}\1\d{4}( to | - )\d{2}\1\d{2}\1\d{4}$/);if(m)setInput(e,'01'+m[1]+'01'+m[1]+'2000'+m[2]+'31'+m[1]+'12'+m[1]+'2099');}
   const button=searchButton(input);if(button)button.click();else press(input);
   searchedAt=lastChange=Date.now();
  };
  const headers=table=>[...table.querySelectorAll('thead th')].map(text);
  const cellText=(cells,head,pattern)=>text(cells[head.findIndex(h=>pattern.test(h))]);
  const codeHeader=/^(?:gift\s*code|code)(?:\s*(?:no\.?|number))?$/i;
  const centerPages=new Map();
  // Center code is the actual permitted-center list, separate from the Region
  // selector. Read every observed UI page before following List gift code.
  const centerPairs=()=>{
   const tables=[...document.querySelectorAll('table')].filter(t=>headers(t).some(h=>/^center code$/i.test(h))&&!headers(t).some(h=>codeHeader.test(h))),pairs=[];
   for(const [index,table]of tables.entries()){
    const head=headers(table),rows=[...table.querySelectorAll('tbody tr')],codes=rows.map(row=>cellText([...row.querySelectorAll('td')],head,/^center code$/i)).filter(v=>/^[A-Z0-9][A-Z0-9._-]{1,79}$/i.test(v)).map(V.giftcodeKey);
    const wrapper=table.closest('.dataTables_wrapper'),info=text(wrapper?.querySelector('.dataTables_info')),signature=codes.join('|')+'|'+info;
    let state=centerPages.get(index);if(!state){state={codes:new Set(),waiting:''};centerPages.set(index,state);}
    if(state.waiting&&state.waiting===signature)return {pending:true};state.waiting='';
    const filter=wrapper?.querySelector('.dataTables_filter input');if(filter?.value?.trim())return {error:'centers'};
    for(const c of codes)state.codes.add(c);
    const next=wrapper?.querySelector('.dataTables_paginate .next,.pagination .next,[aria-label="Next"]');
    const disabled=e=>e?.disabled||e?.getAttribute('aria-disabled')==='true'||e?.classList?.contains('disabled')||e?.parentElement?.classList?.contains('disabled');
    if(next&&!disabled(next)){state.waiting=signature;(next.querySelector?.('a,button')||next).click();lastChange=Date.now();return {pending:true};}
    const total=info.match(/\bof\s+([\d,]+)\s+entr(?:y|ies)\b/i);
    if(total&&state.codes.size<Number(total[1].replaceAll(',','')))return {error:'centers'};
    const value=[...state.codes].join(', ');if(value.length>2000)return {error:'centers'};
    if(value)pairs.push({label:'Center code',value,unit:''});
   }
   return {pairs};
  };
  const listRows=()=>[...document.querySelectorAll('table')].filter(t=>headers(t).some(h=>/^voucher name$/i.test(h))).flatMap(table=>{
   const head=headers(table);return [...table.querySelectorAll('tbody tr')].map(row=>{const cells=[...row.querySelectorAll('td')],col=head.findIndex(h=>/^voucher name$/i.test(h)),links=cells[col]?[...cells[col].querySelectorAll('a[href]')].filter(a=>V.voucherDetailURL(a.href)):[];
    return links.length===1?{url:links[0].href,label:text(links[0]),center:cellText(cells,head,/^center$/i),startDate:cellText(cells,head,/^start date$/i),endDate:cellText(cells,head,/^end date$/i),status:cellText(cells,head,/^status$/i),creator:cellText(cells,head,/^created by$/i),conditions:cellText(cells,head,/^conditions$/i)}:null;
   }).filter(Boolean);
  });
  const pairs=()=>[...document.querySelectorAll('label,dt')].filter(e=>visible(e)&&V.voucherLabel(text(e))).map(label=>{
   const id=label.getAttribute('for'),group=label.closest('.form-group')||label.parentElement;
   let control=label.control||(id?document.getElementById(id):null);
   if(!control&&V.voucherLabel(text(label))==='discount'){
    const next=label.nextElementSibling,candidates=next?.matches?.('input:not([type="hidden"]),textarea')?[next]:next?[...next.querySelectorAll('input:not([type="hidden"]),textarea')]:[];
    if(candidates.length===1)control=candidates[0];
   }
   if(!control&&group){const controls=[...group.querySelectorAll('input:not([type="hidden"]):not([type="password"]),select,textarea')];if(controls.length===1)control=controls[0];}
   if(control&&/token|session|pass|auth|secret|credential/i.test(control.name))return null;
   let value=control?control.tagName==='SELECT'?[...control.selectedOptions].map(text).join(', '):control.type==='checkbox'?control.checked?'Active':'Inactive':control.value:text(label.nextElementSibling);
   const unit=V.voucherLabel(text(label))==='discount'?V.readHubDiscountUnit(control,group,visible):'';
   return {label:text(label),value,unit};
  }).filter(Boolean);
  const giftcodeRows=()=>[...document.querySelectorAll('table')].flatMap(table=>{
   const head=headers(table),index=head.findIndex(h=>codeHeader.test(h));if(index<0)return [];
   return [...table.querySelectorAll('tbody tr')].map(row=>{const cells=[...row.querySelectorAll('td')],cell=cells[index],exact=cell&&[...cell.querySelectorAll('a,span,code,input:not([type="hidden"])')].some(e=>V.giftcodeKey(e.value??text(e))===code);return {code:exact?code:text(cell),studentId:cellText(cells,head,/^student (?:id|code)$/i),studentName:cellText(cells,head,/^student name$/i),centerCode:cellText(cells,head,/^center code$/i),status:cellText(cells,head,/^status$/i)};});
  });
  const inspect=async()=>{
   if(done||inspecting)return;inspecting=true;
   try{
    if([...document.querySelectorAll('input[type="password"]')].some(visible)){if(!login){login=true;await send({type:'login'});}return;}
    const path=location.pathname.toLowerCase();
    if(/^\/(?:home|dashboard)?(?:\/index)?\/?$/i.test(path)){await finish({type:'resume'});return;}
    if(job.stage==='voucher-search'){
     if(path!=='/giftcode/manage'){await finish({type:'voucher-failure',reason:'unsupported'});return;}
     const input=keyword(),now=Date.now();
     if(!input){if(now>deadline||now-started>=20_000)await finish({type:'voucher-failure',reason:'unsupported'});return;}
     // A submitted GET search reloads this page with the code in its URL.
     const viaURL=[...new URL(location.href).searchParams.values()].some(v=>V.giftcodeKey(v)===code);
     if(!searched&&!viaURL&&(!job.searchApplied||V.giftcodeKey(input.value)!==code)){
      // Let Hub bind and render the initial list first, so a late unfiltered
      // list is not mistaken for the search result.
      if(busy()||now-lastChange<300||!listTables().length&&now-started<1500){if(now>deadline)await finish({type:'voucher-failure',reason:'unsupported'});return;}
      await trigger(input);return;
     }
     if(V.giftcodeKey(input.value)!==code&&!viaURL){
      // Hub can reset the field while binding it; type the code again.
      if(searched&&searchTries<4&&now-searchedAt>=1500&&!busy()){await trigger(input);return;}
      if(now>deadline||searchTries>=4&&now-searchedAt>=3000)await finish({type:'voucher-failure',reason:'filters'});return;
     }
     if(busy()||now-lastChange<350){if(now>deadline)await finish({type:'voucher-failure',reason:'timeout'});return;}
     const state=listState(),since=now-(searchedAt||started),changed=!searchedAt||sawBusy||state.signature!==searchBefore;
     // Enter had no visible effect: submit the listing's own GET search form.
     if(searchedAt&&!changed&&!formTried&&since>=1500){const form=input.form||input.closest?.('form');formTried=true;if(form&&safeForm(form)&&typeof form.requestSubmit==='function'){form.requestSubmit();lastChange=Date.now();return;}}
     const rows=listRows(),choice=V.voucherListChoice(rows),n=net(),quiet=now-Math.max(lastChange,n?.end??0);
     // A search request seen by the page-world tracker that has finished.
     const answered=!!n&&n.start>=searchFrom&&!n.pending&&now-n.end>=1000;
     if(choice&&(changed||since>=4000)){await finish({type:'voucher-detail',row:choice.record});return;}
     if(rows.length>1&&quiet>=1500&&since>=(changed?2500:8000)){await finish({type:'voucher-failure',reason:'ambiguous',detail:diagnose(state,n)});return;}
     // Rows without a recognized detail link, an explicit empty result, or a
     // listing that stays empty end the lookup instead of waiting 45 seconds.
     if(!rows.length){
      if(state.raw&&quiet>=2500&&since>=4000){await finish({type:'voucher-failure',reason:'unsupported',detail:diagnose(state,n)});return;}
      // An empty list is a result only after Hub answered the search request
      // (or, without the tracker, after a longer quiet period). Search once
      // more before saying the code does not exist.
      const empty=state.tables&&!state.raw&&(answered&&quiet>=1000&&since>=1500||!answered&&(changed&&state.empty&&quiet>=2500&&since>=(confirming?2500:5000)||quiet>=6000&&since>=(confirming?6000:15_000)));
      if(empty&&!confirming){confirming=true;await trigger(input);return;}
      if(empty){await finish({type:'voucher-failure',reason:'not_found',detail:diagnose(state,n)});return;}
      if(!state.tables&&quiet>=2500&&since>=12_000){await finish({type:'voucher-failure',reason:'unsupported',detail:diagnose(state,n)});return;}
     }
    }else if(job.stage==='voucher-detail'||job.stage==='voucher-codes'){
     const inCodes=job.stage==='voucher-codes';
     if(inCodes?V.voucherCodesURL(location.href,job.url)!==job.codesUrl:V.voucherDetailURL(location.href)!==job.url){await finish({type:'voucher-failure',reason:'unsupported'});return;}
     if(busy()||Date.now()-lastChange<250){if(Date.now()>deadline)await finish({type:'voucher-failure',reason:'timeout'});return;}
     const centers=centerPairs();if(centers.error){await finish({type:'voucher-failure',reason:centers.error});return;}if(centers.pending){if(Date.now()>deadline)await finish({type:'voucher-failure',reason:'centers'});return;}
     const page={url:job.url,pairs:[...(inCodes?job.detailPairs:pairs()),...centers.pairs],giftcodes:giftcodeRows(),list:job.list},result=V.parseVoucherDetail(page,job.voucher);
     if(result.payload&&!busy()){await finish({type:'voucher-complete',payload:result.payload});return;}
     if(['conflict','amount','unit'].includes(result.error)){await finish({type:'voucher-failure',reason:result.error==='unit'?'unit':'conflict'});return;}
     const now=Date.now(),quiet=now-lastMutation;
     if(!filtering&&result.error==='code_unconfirmed'){
      if(!inCodes){const links=[...document.querySelectorAll('a[href]')].filter(a=>visible(a)&&/^list gift\s*code$/i.test(text(a))&&V.voucherCodesURL(a.href,job.url));if(links.length===1){await finish({type:'voucher-codes',url:links[0].href,pairs:page.pairs});return;}}
      const toggles=[...document.querySelectorAll('a,button')].filter(e=>visible(e)&&/^list gift\s*code$/i.test(text(e))&&(/^#/.test(e.getAttribute('href')||'')||e.hasAttribute('data-toggle')||e.hasAttribute('aria-expanded')));
      for(const toggle of toggles)if(toggle.getAttribute('aria-expanded')==='false'||toggle.classList.contains('collapsed')){toggle.click();lastMutation=now;}
      const filters=[...document.querySelectorAll('table')].filter(t=>headers(t).some(h=>/^(?:gift\s*code|code)(?:\s*(?:no\.?|number))?$/i.test(h))).flatMap(t=>[...(t.closest('.dataTables_wrapper')?.querySelectorAll('.dataTables_filter input')||[])]).filter(visible);
      if(filters.length===1){filtering=true;filteredAt=lastMutation=now;setInput(filters[0],code);}
      else if(now-started>=15_000&&quiet>=4000){await finish({type:'voucher-failure',reason:'code_unconfirmed'});return;}
     }else if(filtering&&result.error==='code_unconfirmed'&&now-filteredAt>=5000&&quiet>=2500){await finish({type:'voucher-failure',reason:'code_unconfirmed'});return;}
     if(result.error==='invalid'&&now-started>=10_000&&quiet>=4000){await finish({type:'voucher-failure',reason:'unsupported'});return;}
     if(Date.now()>deadline){await finish({type:'voucher-failure',reason:result.error==='code_unconfirmed'?'code_unconfirmed':'timeout'});return;}
    }
    if(Date.now()>deadline)await finish({type:'voucher-failure',reason:'timeout'});
   }catch{await finish({type:'voucher-failure',reason:'unsupported'});}finally{inspecting=false;}
  };
  const timer=setInterval(inspect,250),observer=new MutationObserver(records=>{lastMutation=Date.now();if(records.some(r=>r.target.closest?.('table')||[...r.addedNodes].some(n=>n.nodeType===1&&(n.matches?.('table')||n.querySelector?.('table')))))lastChange=Date.now();void inspect();});observer.observe(document.documentElement,{childList:true,subtree:true});void inspect();
 }).catch(()=>{});
})();
