// Reuse the normalized rows actually retained by a saved batch. The original
// files remain linked for download; reusing a batch never reparses those files.
export function reusableSources(dataset) {
 const bundle=dataset.bundle;
 return bundle.sources.map(source=>{
  const rows=source.role==='payment'?bundle.cash:source.role==='transfer'?bundle.transfers:bundle.exports;
  const records=rows.filter(row=>row.sourceKey===source.key);
  return {...source,records,fileId:dataset.fileIds[source.fileIndex],datasetId:dataset.id,
   datasetName:dataset.fileName,period:bundle.scope,periodStart:dateNumber(bundle.scope.from),periodEnd:bundle.cutoff,
   errors:[],warnings:[]};
 });
}
const dateNumber=value=>Math.floor((Date.parse(value+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000);
export function selectReusableSources(sources,keys,{includeHistory=false}={}) {
 return sources.filter(source=>keys.includes(source.key)).map(source=>{
  const records=source.records.filter(row=>source.role==='export'||includeHistory||
   (source.role==='payment'?row.cells.O:row.date)>=source.periodStart&&
   (source.role==='payment'?row.cells.O:row.date)<source.periodEnd+1);
  return records.length||!source.records.length?{...source,records,rowCount:records.length,includeHistory}:null;
 }).filter(Boolean);
}
export function prepareSourceSheets(incoming=[],saved=[]) {
 const sheets=[],fileRefs=[],origins=[],files=new Map();
 const add=(source,reused)=>{
  const token=reused?'saved:'+source.fileId:'new:'+source.fileIndex;
  if(!files.has(token)){
   files.set(token,fileRefs.length);
   fileRefs.push(reused?{kind:'saved',id:source.fileId}:{kind:'new',index:source.fileIndex});
  }
  const key='s'+sheets.length;
  sheets.push({...source,key,fileIndex:files.get(token),records:source.records.map(({sourceKey,...row})=>({...row,...(row.cells?{cells:{...row.cells}}:{})}))});
  origins.push({key,...(reused?{datasetId:source.datasetId,sourceKey:source.key,includeHistory:source.includeHistory===true}:{newFileIndex:source.fileIndex})});
 };
 for(const source of saved)add(source,true);
 for(const source of incoming)add(source,false);
 // Any number of files and sheets can be combined; the row and size checks of the bundle still apply.
 return {sheets,fileRefs,origins};
}
export function hubReportPlan(month,history=0,reports=['transfer','export','payment']) {
 if(!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month)||!Number.isInteger(history)||history<0||history>2)throw Error('Chọn tháng và tối đa 2 tháng nguồn lịch sử.');
 if(!Array.isArray(reports)||!reports.length||new Set(reports).size!==reports.length||reports.some(r=>!['transfer','export','payment'].includes(r)))throw Error('Chọn ít nhất một báo cáo cần lấy từ Hub.');
 const plan=['transfer','export','payment'].filter(r=>reports.includes(r)).map(report=>({report,month}));
 const [year,number]=month.split('-').map(Number);
 for(let i=1;i<=history;i++){
  const earlier=new Date(Date.UTC(year,number-1-i,1)).toISOString().slice(0,7);
  if(!/^20\d{2}-/.test(earlier))throw Error('Tháng lịch sử ngoài phạm vi hỗ trợ.');
  // Earlier months read the same chosen reports; Payment By Course carries the course and value of the origin CTs.
  for(const report of ['payment','export','transfer'].filter(r=>reports.includes(r)))plan.push({report,month:earlier});
 }
 return plan;
}

const HUB_FILES={TransferPaymentList:'transfer',PaymentByCourse:'export',PaymentList:'payment'};
/** Report and month of a file captured from Hub (Hub_PaymentByCourse_2026-06.xlsx), else null. */
export function hubReportFile(name) {
 const match=/^Hub_(TransferPaymentList|PaymentByCourse|PaymentList)_(20\d{2}-(?:0[1-9]|1[0-2]))\.(?:csv|xlsx)$/.exec(String(name??''));
 return match?{report:HUB_FILES[match[1]],month:match[2]}:null;
}
/** A newly read Hub report takes the place of the saved copy of the same report and month. */
export function replacedByNewReport(source,newFileNames=[]) {
 return !!hubReportFile(source?.fileName)&&newFileNames.includes(source.fileName);
}
/** A lone report cannot form a batch, so it defaults to the batch being open; a full set defaults to a new one. */
export const defaultReportTarget=(reports,currentId)=>reports.length&&reports.length<3&&currentId?currentId:'';
/** Reports of an earlier month added to saved sources are history: they never move the audited period. */
export function reportScope(range,current,{hasSaved=false}={}) {
 return hasSaved&&current?.from&&range.from<current.from?current:{from:range.from,to:range.to,center:''};
}
/** The same CT can be in Payment By Course of two months. Use the latest month that is
 * not after the cutoff; anything else (same month, manual files) stays a conflict. */
export function preferredExport(a,b,fileOf,cutoff) {
 const left=hubReportFile(fileOf(a)),right=hubReportFile(fileOf(b));
 if(left?.report!=='export'||right?.report!=='export'||left.month===right.month)return null;
 const limit=String(cutoff).slice(0,7),early=left.month<right.month?a:b,late=early===a?b:a;
 return (late===a?left:right).month<=limit?late:early;
}
