import {sourceDownload} from '../core/table-exports.mjs';
import {courseMemories,courseMemory,calculationMemories} from './contract-memory.mjs';
import {sourceKey,progressNote} from '../core/contract-memory.mjs';
import {get,all,put,versioned,activatePolicy} from './db.mjs';
import {buildModel,identity} from './model.mjs';
import {validateBundle} from '../core/source-parser.mjs';
import {reusableSources,selectReusableSources} from '../core/source-composition.mjs';
import {inheritedFinanceSettings} from '../core/dataset-continuity.mjs';
import {AuditEngine} from './calculation.mjs';
import {EMPTY_VOUCHER,voucherInput,validateVoucher,voucherCode,voucherReference,voucherStorageKey,voucherForStudent} from '../core/vouchers.mjs';
import {validateVerification} from '../core/verification.mjs';
import {validateReviews} from '../core/reviews.mjs';
import {assetPath} from './paths.mjs';
import {resolveCourseInfo} from '../core/course-info.mjs';
import {coursePayload,COURSE_FIELDS} from '../core/hub-course.mjs';
import {validInputTargets,newInputRun,completeInputRun} from '../core/hub-input-progress.mjs';
import {buildPriceCatalogue,policyRuleCatalogue,hubPriceCatalogue} from '../core/price-catalog.mjs';
import {POLICY_SCHEMA,normalizePolicyRow,validatePolicyRows,stagePolicyUpdate,mergePolicyPack} from '../core/policy-pack.mjs';
import {childFactInput,childFactKey,mergeChildFinancialFact} from '../core/child-hub-evidence.mjs';
import {ctCode,ancestryKey,knownFinanceDocuments,upstreamCandidates} from '../core/hub-upstream.mjs';
import {attachHubFunding} from '../core/hub-proven-funding.mjs';
import {validateHubContract} from '../core/hub-contract.mjs';
import {financeBundle} from '../core/hub-finance-bundle.mjs';
import {hubDocumentId} from '../core/hub-document.mjs';
import {upgradeEdges} from '../core/hub-upgrade.mjs';
import {groupsByContract} from '../core/row-index.mjs';
let policies;
let resolvedPolicy;
// Course inputs and review patches never change membership of a source bundle.
// Keep only its identity index; rebuilding the cash/transfer graph for each CT
// made an otherwise small IndexedDB write quadratic during a bulk Hub read.
const identityIndexes=new Map();
function indexModel(model){
 const groups=new Map(model.contractGroups.map(group=>[group.id,{id:group.id,ct:group.ct,kind:group.kind,paymentCode:group.paymentCode,sourceContracts:group.sourceContracts??[],account:{movementHistory:group.account?.movementHistory??[]},cells:{F:group.cells.F,G:group.cells.G,A:group.cells.A,B:group.cells.B}}]));
 identityIndexes.set(model.hash,{hash:model.hash,groups,students:new Set([...groups.values()].flatMap(g=>[g.ct,...g.sourceContracts].map(ct=>ct+'|'+String(g.cells.F))))});
 while(identityIndexes.size>2)identityIndexes.delete(identityIndexes.keys().next().value);
}
async function datasetIndex(datasetId){const dataset=await currentDataset(datasetId),hash=dataset?.id||'policy-2026';if(!identityIndexes.has(hash))await loadWorkbook(dataset?.id);return identityIndexes.get(hash);}
const nativeFetch=globalThis.fetch.bind(globalThis);
export async function loadPolicies(){if(!policies)policies=nativeFetch(assetPath('rules.json'),{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Không tải được bảng quy tắc.');return r.json()});const [base,active]=await Promise.all([policies,get('settings','policy-active')]);if(resolvedPolicy?.id===(active?.packId??'published'))return resolvedPolicy.value;const pack=active?.packId?await get('settings',active.packId):null;const value=mergePolicyPack(base,pack);resolvedPolicy={id:active?.packId??'published',value};return value;}
const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
const fail=(s,status=400)=>Object.assign(Error(s),{status});
const id=()=>{if(typeof crypto.randomUUID==='function')return crypto.randomUUID();const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join('-')},now=()=>new Date().toISOString();
export async function currentDataset(datasetId){if(datasetId){const d=await get('datasets',datasetId);if(!d)throw fail('Không tìm thấy bộ nguồn trên trình duyệt này. Mở Tải bộ nguồn để chọn lại.',404);return d}const setting=await get('settings','current');return setting?.datasetId?await get('datasets',setting.datasetId):null}
async function financeSettings(context){
 const [settings,source]=await Promise.all([all('settings'),courseMemory(context.masterCt,context.student)]);
 if(validateHubContract(source?.hubContract)&&source.hubContract.ct===context.masterCt)settings.push({...context,ct:context.masterCt,hubContract:source.hubContract});
 return settings;
}
async function rememberLearnerFinance(hubContract,context){
 const links=[];
 for(const doc of financeBundle(hubContract)){
  if(doc.ct===context.masterCt)continue;
  const current=await get('links',doc.ct);
  if(current&&hubDocumentId(current.url,doc.ct)!==doc.hubContract.contractId)continue;
  let link=current;
  if(!link)try{link=await versioned('links',doc.ct,0,()=>({ct:doc.ct,url:doc.url,source:'learner-payments'}));}catch{continue;}
  links.push(link);
  const key=childFactKey({...context,ct:doc.ct}),prior=await get('settings',key);
  const parent=[hubContract,...(hubContract.relatedFinance??[])].find(f=>f.movements?.rows?.some(m=>m.from===doc.ct&&m.to===f.ct))?.ct??upgradeEdges([hubContract,...(hubContract.relatedFinance??[])]).find(e=>e.from===doc.ct)?.to;
  const fact=childFactInput({...context,ct:doc.ct,url:link.url,parentCt:parent,payload:{ct:doc.ct,student:context.student,url:link.url,hubContract:doc.hubContract}});
  if(fact)try{await versioned('settings',key,prior?.version??0,old=>mergeChildFinancialFact(old,fact));}catch{/* Another reader already saved this scoped document. */}
 }
 return links;
}
async function attachVerifiedHubFunding(model,sources=[]){
 const [settings,links]=await Promise.all([all('settings'),all('links')]);
 const datasetId=model.dataset?.id??model.hash,masterFacts=sources.filter(s=>validateHubContract(s.hubContract)&&groupsByContract(model.contractGroups).get(s.ct).some(g=>String(g.cells.F)===s.student)).map(s=>({datasetId,masterCt:s.ct,ct:s.ct,student:s.student,url:s.url,hubContract:s.hubContract,hubPolicy:s.hubPolicy,id:childFactKey({datasetId,masterCt:s.ct,ct:s.ct,student:s.student})}));
 attachHubFunding(model,{datasetId,facts:[...settings.filter(x=>typeof x.id==='string'&&x.id.startsWith('hub-child-fact:')),...masterFacts],links});
}

export async function loadWorkbook(datasetId){const [dataset,p,vouchers,sources]=await Promise.all([currentDataset(datasetId),loadPolicies(),all('vouchers'),courseMemories()]);const model=buildModel(dataset?.bundle,p);model.dataset=dataset;model.hash=dataset?.id||'policy-2026';await attachVerifiedHubFunding(model,sources);indexModel(model);const engine=new AuditEngine(model);engine.setVouchers(vouchers);engine.setCourseSources(sources.filter(s=>identityIndexes.get(model.hash).students.has(s.ct+'|'+s.student)));return engine.data}
const baseRecord=g=>({...g.anchor,errors:[],reviewItems:[],courseInfo:g.courseInfo,id:g.id,kind:g.kind,ct:g.ct,paymentCode:g.paymentCode,memberIds:g.memberIds,...(g.sourceContracts?{sourceContracts:g.sourceContracts}:{}),receipts:g.receipts,groupWarnings:g.warnings,hubContract:g.hubContract??null,hubReadMissing:g.hubReadMissing??[],hubPolicy:g.hubPolicy??null,hubPolicyError:g.hubPolicyError??null,cells:{...g.cells,contractTotal:g.ct||'',AG:'',AF:'CHECK'}});
async function bootstrap(datasetId){
 const model=await loadWorkbook(datasetId),saved=await all('edits'),links=await all('links');const savedMap=new Map(saved.map(x=>[x.id,x]));
 const edits={};for(const g of model.contractGroups){const e=savedMap.get(identity({kind:g.kind,ct:g.ct,paymentCode:g.paymentCode,cells:g.cells}));if(e)edits[g.id]={patch:e.patch,version:e.version,updatedAt:e.updatedAt}}
 const restored=await calculationMemories(model,model.contractGroups.map(baseRecord),Object.fromEntries(Object.entries(edits).map(([id,e])=>[id,e.patch])));
 const d=model.dataset,records=model.contractGroups.map(baseRecord),groups=model.contractGroups,hubSources=(await courseMemories()).filter(s=>groupsByContract(groups).get(s.ct).some(g=>String(g.cells.F)===s.student)),priceCatalogue=[...buildPriceCatalogue(model.policy),...hubPriceCatalogue(model.policy,hubSources)],ruleCatalogue=policyRuleCatalogue(model.policy,priceCatalogue);
 const hubConfig=model.policy.hubPriceConfig;
 const hubCoverage=hubConfig&&{prices:hubConfig.prices.length,discounts:hubConfig.discounts.length,products:hubConfig.products,contractTypes:hubConfig.contractTypes,reportFile:hubConfig.reportFile,roadmapFile:hubConfig.roadmapFile};
 return {cachedRows:restored.count?restored.rows:null,cachedCount:restored.count,priceCatalogue,ruleCatalogue,policyCoverage:{hubConfig:hubCoverage,sources:model.policy.priceEvidence.sources.length+(model.policy.policySupplement?.sources.length??0),checkedRows:model.policy.priceEvidence.checkedRows,conflicts:model.policy.priceEvidence.conflicts,sourceOrder:model.policy.policyRegister.sourceOrder,decisions:model.policy.policySupplement?.decisions??[],revision:model.policy.policyRevision,typedRows:model.policy.typedPrices?.length??0},source:model.source,hash:model.hash,tolerance:model.policy.auditPolicy?.moneyTolerance??1,policyReference:model.policy.auditPolicy?{file:model.policy.auditPolicy.sourceFile,moneyTolerance:model.policy.auditPolicy.moneyTolerance,hourTolerance:model.policy.auditPolicy.hourTolerance}:null,dataset:d?datasetMeta(d):null,needsSources:!d,needsCalculation:!!d,records,edits,choices:model.choices,courseSources:Object.fromEntries((await courseMemories()).filter(s=>groupsByContract(groups).get(s.ct).some(g=>String(g.cells.F)===s.student)).map(s=>[s.ct,s])),hubLinks:Object.fromEntries(links.map(l=>[l.ct,l])),customVouchers:model.extensions.customVouchers,vouchers:model.extensions.customVouchers.map(voucherReference),prices:model.policy.prices,rules:model.policy.rules,catalogue:model.extensions.catalogue,sourceManifest:[...model.policy.manifest,...model.policy.priceEvidence.sources.slice(16),...(model.policy.policySupplement?.sources??[])],cutoff:model.cutoff??Math.floor((Date.now()-Date.UTC(1899,11,30))/86400000),groupKocByRecord:Object.fromEntries(groups.map(g=>[g.id,model.grids.RAW_REPORT['X'+g.rawRow]||''])),groupingStats:{payments:d?.bundle.records.length||0,contracts:groups.filter(g=>g.kind==='contract').length,unlinked:groups.filter(g=>g.kind!=='contract').length},reconciliationStats:model.extensions.accounts.statistics,sourceCalculation:d?{counts:{payments:model.input.cashSources.flatMap(s=>s.rows).filter(r=>r.paid&&r.vat&&!r.cancelled).length,transfers:d.bundle.transfers.length,exports:d.bundle.exports.length},scope:d.bundle.scope,inputs:d.bundle.sources.map(s=>({file:s.fileName,sheet:s.sheetName,rows:s.rowCount}))}:null,continuity:d?{matchedRecords:Object.keys(edits).length,newRecords:groups.length-Object.keys(edits).length}:null};
}
function datasetMeta(d){return {id:d.id,fileName:d.fileName,sheetName:'Export · PaymentList · Transfer',rowCount:d.bundle.records.length,createdAt:d.createdAt,updatedAt:d.updatedAt??null,version:d.version??0,from:d.bundle.scope.from,to:d.bundle.scope.to,center:d.bundle.scope.center||'',usable:true,origins:d.origins??[],sources:d.bundle.sources.map(s=>({...s,fileId:d.fileIds[s.fileIndex]}))}}
async function recordFor(datasetId,recordId,{allowSource=false}={}){const model=await datasetIndex(datasetId),group=model.groups.get(recordId)??(allowSource?[...model.groups.values()].find(g=>g.sourceContracts?.includes(String(recordId).replace(/^CT::/,''))):null);if(!group)throw fail('Không có CT/hồ sơ trong bộ nguồn đang mở.');return {model,group,key:identity(group)}}
async function ensureVouchers(codes){for(const code of [...new Set(codes.map(voucherCode).filter(Boolean))])if(!await get('vouchers',code))await versioned('vouchers',code,0,()=>({...EMPTY_VOUCHER,code}));}
export function validHubURL(value,code){try{const u=new URL(value);if(u.origin!=='https://hub24.apollo.vn:7777'||u.username||u.password||u.hash)return false;const ct=String(code).includes('-CT-');if(ct)return /^\/contract\/detail\/[1-9]\d{0,14}\/?$/i.test(u.pathname)&&!u.search;return /^\/deposit\/(?:detail|view)\/[1-9]\d{0,14}\/?$/i.test(u.pathname)&&!u.search||/^\/deposit\/(?:detail|view)\/?$/i.test(u.pathname)&&u.searchParams.size===1&&['id','depositId'].some(k=>/^[1-9]\d{0,14}$/.test(u.searchParams.get(k)||''))}catch{return false}}
async function originalFile(file){if(!file?.blob)throw fail('Không tìm thấy file gốc trên trình duyệt này.',404);return new Response(file.blob,{headers:{'Content-Type':'application/octet-stream','Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(file.name||file.fileName)}`}})}
export async function localFetch(input,options={}){
 try{
  if(options.signal?.aborted)throw new DOMException('Đã hủy','AbortError');
  const url=new URL(String(input),globalThis.location?.origin||'https://local.invalid'),path=url.pathname,method=options.method||'GET';
  if(path==='/api/vouchers'&&method==='GET'){const code=voucherCode(url.searchParams.get('code')),student=url.searchParams.get('student');return response(code?{voucher:student?voucherForStudent(await all('vouchers'),code,student,url.searchParams.get('name')||''):await get('vouchers',code)||null}:{vouchers:await all('vouchers')});}
  if(!path.startsWith('/api/'))return nativeFetch(input,options);
  const body=typeof options.body==='string'?JSON.parse(options.body):options.body;
  if(path==='/api/policy-versions'){
   const active=await get('settings','policy-active'),current=active?.packId?await get('settings',active.packId):null;
   if(method==='GET')return response({schema:POLICY_SCHEMA,active:active??{version:0,packId:null},current,history:(await all('settings')).filter(s=>s.id.startsWith('policy-version:')).map(({rows,...s})=>({...s,rowCount:rows.length})).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))});
   if(method==='PATCH'){
    const pack=body.packId?await get('settings',body.packId):null;if(body.packId&&(!pack||!pack.id.startsWith('policy-version:')))throw fail('Không tìm thấy phiên bản cần khôi phục.');
    const saved=await activatePolicy(pack,body.version,{restore:true});resolvedPolicy=null;return response({active:saved});
   }
   if(method==='POST'){
    if(body.schema!==POLICY_SCHEMA||!['preview','apply'].includes(body.operation)||!Array.isArray(body.rows))throw fail('Bộ chính sách không đúng định dạng.');
    if(body.version!==(active?.version??0))throw fail('Chính sách đã đổi. Xem trước lại để áp đúng phiên bản.',409);
    const incoming=body.rows.map(r=>normalizePolicyRow(r)),initial=validatePolicyRows(incoming);
    const rows=initial.length?[]:stagePolicyUpdate(current?.rows??[],incoming),errors=initial.length?initial:validatePolicyRows(rows);
    if(body.operation==='preview')return response({rows:incoming,errors,totalRows:rows.length,version:active?.version??0,changedRows:incoming.length});
    if(errors.length)throw fail(errors.slice(0,10).join('\n'));
    if(typeof body.title!=='string'||!body.title.trim()||body.title.length>160)throw fail('Đặt tên cho phiên bản chính sách.');
    const pack={id:'policy-version:'+id(),schema:POLICY_SCHEMA,title:body.title.trim(),createdAt:now(),rows};
    const saved=await activatePolicy(pack,body.version);resolvedPolicy=null;return response({active:saved,packId:pack.id,rowCount:rows.length});
   }
  }
  if(path==='/api/bootstrap')return response(await bootstrap(url.searchParams.get('dataset')));
  if(path==='/api/workbook')return response(await loadWorkbook(url.searchParams.get('dataset')));
  if(path==='/api/datasets'&&method==='GET')return response({datasets:(await all('datasets')).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(datasetMeta)});
  if(path==='/api/datasets/sources'&&method==='GET'){
   const dataset=await currentDataset(url.searchParams.get('id'));if(!dataset)throw fail('Chọn bộ nguồn đã lưu.');
   const model=buildModel(dataset.bundle,await loadPolicies()),keys=new Set(model.contractGroups.map(identity));
   return response({dataset:datasetMeta(dataset),sources:reusableSources(dataset),editedRecords:(await all('edits')).filter(edit=>keys.has(edit.id)).length});
  }
  if(path==='/api/source-files'&&method==='POST'){
   const name=url.searchParams.get('name')||'Nguồn';if(!(body instanceof Blob)||!body.size||body.size>20*1024*1024||!/^.{1,180}\.(xlsx|csv|tsv)$/i.test(name))throw fail('File nguồn cần XLSX/CSV/TSV, tối đa 20 MB.');
   const file={id:id(),name,blob:body,createdAt:now()};await put('files',file);return response({file:{id:file.id}});
  }
  if(path==='/api/datasets'&&method==='POST'){
   const problem=validateBundle(body.bundle);if(problem)throw fail(problem);
   // Updating keeps the batch identity, so links, Hub evidence, reading progress and edits stay attached.
   const target=body.updateId?await currentDataset(String(body.updateId)):null;
   if(target&&(target.version??0)!==(body.updateVersion??0))throw Object.assign(fail('Bộ nguồn đã được cập nhật ở tab khác. Tải lại trước khi thêm báo cáo.',409),{conflict:true});
   if(!Array.isArray(body.fileIds)||body.fileIds.some(id=>typeof id!=='string'))throw fail('Danh sách file gốc không hợp lệ.');
   for(const s of body.bundle.sources)if(!await get('files',body.fileIds[s.fileIndex]))throw fail('Cần lưu đủ từng file gốc trước khi lưu bộ nguồn.');
   const origins=body.origins??[],parents=new Set();
   if(!Array.isArray(origins)||origins.length&&origins.length!==body.bundle.sources.length)throw fail('Danh sách nguồn kết hợp không hợp lệ.');
   const originKeys=new Set(),reusedDatasets=new Map();
   for(const origin of origins){
    const source=body.bundle.sources.find(s=>s.key===origin.key);
    if(!source||originKeys.has(origin.key))throw fail('Nguồn kết hợp bị trùng hoặc thiếu sheet.');originKeys.add(origin.key);
    if(!origin.datasetId)continue;
    if(!reusedDatasets.has(origin.datasetId))reusedDatasets.set(origin.datasetId,await currentDataset(origin.datasetId));
    const saved=reusedDatasets.get(origin.datasetId),selected=selectReusableSources(reusableSources(saved),[origin.sourceKey],{includeHistory:origin.includeHistory===true})[0];
    if(!selected||selected.fileId!==body.fileIds[source.fileIndex]||selected.role!==source.role||selected.fileName!==source.fileName||selected.sheetName!==source.sheetName)throw fail('Sheet dùng lại không khớp bộ nguồn đã chọn.');
    const rowKey=({sourceKey,...row})=>JSON.stringify(row),known=new Set(selected.records.map(rowKey));
    const rows=source.role==='payment'?body.bundle.cash:source.role==='transfer'?body.bundle.transfers:body.bundle.exports;
    if(rows.some(row=>row.sourceKey===source.key&&!known.has(rowKey(row))))throw fail('Dòng dùng lại không còn khớp nguồn hoặc phạm vi lịch sử. Xem trước lại bộ kết hợp.');
    parents.add(saved.id);
   }
   if(target){
    const own=origins.filter(origin=>origin.datasetId===target.id);
    if(!own.length||own.some(origin=>origin.includeHistory!==true))throw fail('Cập nhật bộ nguồn cần giữ cả thu / chuyển trước kỳ đã lưu. Bật mục đó hoặc lưu thành bộ nguồn mới.');
   }
   const content={fileName:'Bộ nguồn '+body.bundle.scope.from+' → '+body.bundle.scope.to,bundle:body.bundle,fileIds:body.fileIds,origins};
   const datasetId=target?.id??id(),others=[...parents].filter(parent=>parent!==target?.id);
   let inherited=[];
   if(others.length){
    const settings=await all('settings'),groups=buildModel(body.bundle,await loadPolicies()).contractGroups;
    inherited=inheritedFinanceSettings(settings,others,groups,datasetId);
    if(target){
     const added=new Set(inherited.map(fact=>fact.id)),versions=new Map(settings.map(fact=>[fact.id,fact.version??0]));
     inherited=inheritedFinanceSettings(settings,[target.id,...others],groups,datasetId).filter(fact=>added.has(fact.id)).map(fact=>({...fact,version:(versions.get(fact.id)??0)+1}));
    }
   }
   await ensureVouchers(body.bundle.cash.map(r=>r.cells.AO||''));
   // Commit the current pointer last. A failed save cannot switch the user to
   // a partially written batch or modify any of the selected original batches.
   for(const fact of inherited)await put('settings',fact);
   const dataset=target?await versioned('datasets',target.id,target.version??0,old=>({...old,...content})):{id:datasetId,...content,createdAt:now()};
   if(!target)await put('datasets',dataset);
   await put('settings',{id:'current',datasetId:dataset.id});return response({dataset:datasetMeta(dataset)});
  }
  if(path==='/api/datasets/file'){
   const d=await currentDataset(url.searchParams.get('id'));const fileId=url.searchParams.get('file')||d?.fileIds[0];if(!d?.fileIds.includes(fileId))throw fail('File không thuộc bộ nguồn này.');return originalFile(await sourceDownload(await get('files',fileId)));
  }
  if(path==='/api/edits'&&method==='PATCH'){
   const {group,key}=await recordFor(body.datasetId,body.id);if(group.kind!=='contract')throw fail('Chứng từ chưa gắn CT không có khóa học riêng để chỉnh.');
   const patch=body.patch;if(!patch||typeof patch!=='object'||Object.keys(patch).some(k=>!['H','I','J','K','L','approved','verification','reviews'].includes(k)))throw fail('Đầu vào chỉnh sửa không hợp lệ.');
   for(const k of ['H','I','J','K','L'])if(own(patch,k)&&(typeof patch[k]!=='string'||patch[k].length>2000))throw fail('Đầu vào quá dài hoặc sai kiểu.');
   if(own(patch,'approved')&&typeof patch.approved!=='boolean')throw fail('Approved phải là lựa chọn có/không.');
   if(own(patch,'reviews')){const problem=validateReviews(patch.reviews);if(problem)throw fail(problem);}
   if(patch.verification){const problem=validateVerification(patch.verification);if(problem)throw fail(problem);for(const evidence of patch.verification.evidenceIds||[]){const e=await get('evidence',evidence);if(e?.recordKey!==key)throw fail('Minh chứng chưa được lưu đúng CT/học viên.');}}
   await ensureVouchers([patch.K||'']);const saved=await versioned('edits',key,body.version||0,()=>({patch,recordId:body.id,student:String(group.cells.F)}));return response({...saved,vouchers:await all('vouchers')});
  }
  if(path==='/api/vouchers'&&method==='PATCH'){
   const voucher=voucherInput(body.voucher),problem=validateVoucher(voucher);if(problem)throw fail(problem);voucher.code=voucherCode(voucher.code);
   const key=voucherStorageKey(voucher),exact=await get('vouchers',key),legacy=await get('vouchers',voucher.code),prior=exact||(legacy&&voucherCode(legacy.studentId)===voucherCode(voucher.studentId)?legacy:null);
   if((prior?.version??0)!==(body.version||0))throw Object.assign(Error('Voucher đã được thay đổi ở tab khác. Tải lại trước khi ghi.'),{conflict:true});
   const saved=await versioned('vouchers',key,exact?.version??0,()=>voucher);return response({voucher:saved,vouchers:await all('vouchers')});
  }
  if(path==='/api/hub-upstreams'){
    const q=method==='GET'?Object.fromEntries(url.searchParams):body;
    const datasetId=String(q?.datasetId??''),masterCt=ctCode(q?.masterCt),student=String(q?.student??''),parentCt=ctCode(q?.parentCt);
    if(!masterCt||!parentCt||!student||!datasetId)throw fail('Thiếu định danh CT tổng, CT nhận hoặc học viên.');
    const {group}=await recordFor(datasetId,'CT::'+masterCt);
    if(group.ct!==masterCt||String(group.cells.F)!==student)throw fail('Hồ sơ đang mở không khớp học viên.');
    const settings=await financeSettings({datasetId,masterCt,student}),parentKnown=knownFinanceDocuments(group,settings,{datasetId,masterCt,student}).has(parentCt);
    if(!parentKnown)throw fail('CT nhận chưa thuộc luồng chuyển tiền của hồ sơ.');
    const key=ancestryKey({datasetId,masterCt,student,parentCt}),stored=await get('settings',key);
    const parentFact=settings.find(s=>s.id===childFactKey({datasetId,masterCt,student,ct:parentCt}));
    if(method==='GET')return response({codes:upstreamCandidates(group,parentCt,parentFact,stored?.codes??[]),version:stored?.version??0});
    if(method!=='PATCH'||!ctCode(body.upstreamCt)||body.upstreamCt===parentCt||body.upstreamCt===masterCt)throw fail('Mã CT nguồn không hợp lệ.');
    const list=[...new Set([...(stored?.codes??[]),ctCode(body.upstreamCt)])];
    if(list.length>20)throw fail('Quá nhiều CT nguồn. Chỉ đọc các CT có căn cứ.');
    const saved=await versioned('settings',key,body.version??0,()=>({datasetId,masterCt,student,parentCt,codes:list}));
    return response({codes:saved.codes,version:saved.version});
  }
  if(path==='/api/hub-child-facts'){
    const query=method==='GET'?Object.fromEntries(url.searchParams):body;
    const datasetId=String(query?.datasetId??''),masterCt=String(query?.masterCt??'').toUpperCase(),ct=String(query?.ct??'').toUpperCase(),student=String(query?.student??'');
    if(!/^[A-Z0-9]+-CT-\d{4,20}$/.test(masterCt)||!/^[A-Z0-9]+-(?:CT|DEP)-\d{4,20}$/.test(ct)||masterCt===ct||!student)throw fail('Yêu cầu CT con không hợp lệ.');
    const {group}=await recordFor(datasetId,'CT::'+masterCt);
    if(group.ct!==masterCt||String(group.cells.F)!==student)throw fail('CT/học viên không khớp.');
    const parentCt=ctCode(query?.parentCt);
    if(!knownFinanceDocuments(group,await financeSettings({datasetId,masterCt,student}),{datasetId,masterCt,student}).has(ct))throw fail('CT / DEP nguồn chưa có trong Transfer, Moving-in, Upgrade hoặc danh sách cần gắn link.');

    const link=await get('links',ct);
    if(!link?.url||!validHubURL(link.url,ct))throw fail('CT con chưa có link Hub hợp lệ.');
    const key=childFactKey({datasetId,masterCt,ct,student}),prior=await get('settings',key);
    if(method==='GET')return response({fact:prior?.url===link.url?prior:null,version:prior?.version??0});
    if(method!=='PATCH')throw fail('Yêu cầu không được hỗ trợ.');
    if(body.url!==link.url)throw fail('Link Hub đã thay đổi. Đọc lại từ link hiện tại.');
    const fact=childFactInput({datasetId,masterCt,ct,student,url:link.url,payload:body.payload,parentCt:parentCt??null});
    if(!fact)throw fail('Hub chưa trả dữ liệu tài chính đúng mã CT / DEP và link, không thể lưu.');
    const result=await versioned('settings',key,body.version??0,old=>mergeChildFinancialFact(old,fact));
    const relatedLinks=await rememberLearnerFinance(result.hubContract,{datasetId,masterCt,student});
    return response({fact:result,relatedLinks});
   }
  if(path==='/api/hub-links'&&method==='GET'){
   const links=await all('links'),ct=url.searchParams.get('ct');return response({link:ct?links.find(l=>l.ct===ct)||null:null,links:ct?links.filter(l=>l.ct===ct):links});
  }
  if(path==='/api/hub-links'&&method==='PATCH'){
   const ct=String(body.ct||'').trim().toUpperCase();if(!/^[A-Z0-9]+-(?:CT|DEP)-\d{4,20}$/.test(ct)||!validHubURL(body.url,ct))throw fail('Dán đúng URL chi tiết Contract/Deposit trên https://hub24.apollo.vn:7777.');
   const saved=await versioned('links',ct,body.version||0,()=>({ct,url:body.url,source:body.source||'manual'}));return response({link:saved,...saved});
  }
  if(path==='/api/hub-input-progress'&&method==='GET'){
   const dataset=await currentDataset(url.searchParams.get('dataset'));if(!dataset)throw fail('Cần mở bộ nguồn trước khi lấy Input.');
   return response({run:await get('settings','hub-input-run:'+dataset.id)||null});
  }
  if(path==='/api/hub-input-progress'&&method==='PATCH'){
   const dataset=await currentDataset(body.datasetId);if(!dataset)throw fail('Cần mở bộ nguồn trước khi lưu tiến độ.');const key='hub-input-run:'+dataset.id,old=await get('settings',key);
   if(body.operation==='start'){
    if(typeof body.refresh!=='boolean'||!validInputTargets(body.targets))throw fail('Lượt đọc Input không hợp lệ.');
    const model=await datasetIndex(dataset.id);if(body.targets.some(t=>!model.students.has(t.ct+'|'+t.student)))throw fail('Có CT / học viên không thuộc bộ nguồn đang mở.');
    const next=newInputRun(old,body.targets,body.refresh,id(),!!body.reset),saved=await versioned('settings',key,body.version||0,()=>next);return response({run:saved});
   }
   if(body.operation==='status'){
    if(!old||old.runId!==body.runId)throw fail('Lượt đọc đã thay đổi.',409);const note=progressNote(body.note,old);if(!note)throw fail('Trạng thái lượt đọc không hợp lệ.');const saved=await versioned('settings',key,body.version||0,()=>({...old,note}));return response({run:saved});
   }
   if(body.operation==='complete'){
    if(!old||old.runId!==body.runId)throw fail('Lượt đọc đã thay đổi; bấm tiếp tục để tải tiến độ mới.',409);
    const source=await courseMemory(body.ct,body.student);if(!source||source.version!==body.sourceVersion)throw fail('Cần lưu nguồn Input của CT trước khi lưu tiến độ.');
    const result=completeInputRun(old,body.ct,body.student,source),saved=await versioned('settings',key,body.version||0,()=>result.run);return response({run:saved,complete:result.complete,missing:result.missing});
   }
   throw fail('Thao tác lưu tiến độ không hợp lệ.');
  }
  if(path==='/api/course-sources'&&method==='PATCH'){
   const {model,group}=await recordFor(body.datasetId,'CT::'+body.payload?.ct,{allowSource:true});const payload=body.payload;
   if(body.hash!==model.hash||!model.students.has(payload.ct+'|'+String(payload.student)))throw fail('Nguồn Course info không khớp CT/học viên hiện tại.');
   const normalized=payload?.readFinance===true?null:coursePayload(payload,payload);if(!normalized)throw fail('Thông tin đầu vào từ Hub không hợp lệ. Chứng từ tài chính bổ sung không thay thông tin khóa học.');
   if(normalized.inheritedCourses?.some(s=>!group.sourceContracts.includes(s.ct)||s.student!==String(group.cells.F)))throw fail('CT nguồn không có luồng Transfer đã xác minh vào CT tổng của học viên.');
   await ensureVouchers([normalized.giftcode??'',...(normalized.inheritedCourses??[]).map(s=>s.giftcode??'')]);
   const key=sourceKey(payload.ct,payload.student),prior=await courseMemory(payload.ct,payload.student);if((prior?.version??0)!==(body.version??0))throw Object.assign(Error('Input đã đổi ở tab khác. Tải lại trước khi ghi.'),{conflict:true});
   if(prior?.url===normalized.url&&prior.hubContract&&normalized.hubContract)normalized.hubContract=mergeChildFinancialFact({id:key,url:prior.url,hubContract:prior.hubContract},{id:key,url:normalized.url,hubContract:normalized.hubContract}).hubContract;
   const saved=await versioned('courseSources',key,prior?.id===key?prior.version:0,stored=>{const old=stored??prior;return ({...((old?.student===normalized.student&&old?.url===normalized.url&&old?.hubPolicy)?{hubPolicy:old.hubPolicy}:{}),...normalized,...(normalized.inheritedCourses?{inheritedCourses:[...new Map([...(old?.url===normalized.url?old.inheritedCourses??[]:[]),...normalized.inheritedCourses].filter(s=>group.sourceContracts.includes(s.ct)&&s.student===String(group.cells.F)).map(s=>[s.ct,s])).values()],inheritedReadComplete:group.sourceContracts.every(ct=>normalized.inheritedCourses.some(s=>s.ct===ct))}:{}),profile:{studentName:String(group.cells.G??''),centerCode:String(group.cells.B??''),centerName:String(group.cells.A??'')},lastReadMissing:[...COURSE_FIELDS.filter(k=>normalized[k]==null)],...Object.fromEntries(COURSE_FIELDS.map(k=>[k,normalized[k]??(old?.student===normalized.student&&old?.url===normalized.url?old[k]:null)??null]))});});const relatedLinks=await rememberLearnerFinance(saved.hubContract,{datasetId:body.datasetId,masterCt:payload.ct,student:payload.student});return response({source:saved,relatedLinks,vouchers:await all('vouchers')});
  }
  if(path==='/api/evidence'&&method==='GET'){
   const {key}=await recordFor(url.searchParams.get('dataset'),url.searchParams.get('record'));const files=(await all('evidence')).filter(e=>e.recordKey===key).map(({blob,...e})=>e);return response({files});
  }
  if(path==='/api/evidence'&&method==='POST'){
   if(!(body instanceof FormData))throw fail('Minh chứng không hợp lệ.');const {key}=await recordFor(body.get('dataset'),body.get('record')),file=body.get('file');
   if(!(file instanceof Blob)||!file.size||file.size>5*1024*1024||!/\.(pdf|png|jpe?g|webp|xlsx|csv|tsv|txt|docx)$/i.test(file.name))throw fail('Minh chứng cần PDF, ảnh, Excel, CSV, TXT hoặc DOCX; tối đa 5 MB.');
   const saved={id:id(),recordKey:key,fileName:file.name,name:file.name,mimeType:file.type,size:file.size,createdAt:now(),blob:file};await put('evidence',saved);const {blob,...meta}=saved;return response({file:meta});
  }
  if(path==='/api/evidence/file')return originalFile(await get('evidence',url.searchParams.get('id')));
  return response({error:'Chức năng chưa được hỗ trợ.'},404);
 }catch(e){if(e.name==='AbortError')throw e;return response({error:e.message||'Chưa lưu được dữ liệu trên trình duyệt.',conflict:!!e.conflict},e.conflict?409:e.status||400)}
}
const own=(o,k)=>Object.hasOwn(o,k);
