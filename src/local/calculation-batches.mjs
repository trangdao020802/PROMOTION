// The page asks the calculator for whole batches: one message and one database
// write per batch instead of one of each per contract.
export const BATCH_ROWS=200;
/**
 * Calculate the records that are due and keep the others as they are.
 * Returns the rows in the order of `records`, or null once the page is closed.
 */
export async function calculateRows(records,{due,patchOf,calculate,onProgress=()=>{},active=()=>true}){
 const rows=[...records],positions=rows.flatMap((record,i)=>due(record)?[i]:[]),kept=rows.length-positions.length;
 for(let start=0;start<positions.length;start+=BATCH_ROWS){
  if(!active())return null;
  const part=positions.slice(start,start+BATCH_ROWS);
  const calculated=await calculate(part.map(i=>({record:{id:records[i].id},patch:patchOf(records[i])})));
  part.forEach((position,i)=>{rows[position]=calculated[i];});
  onProgress(kept+start+part.length);
 }
 return active()?rows:null;
}
