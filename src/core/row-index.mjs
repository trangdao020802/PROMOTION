// Look rows up by a key instead of scanning every line again for each CT.
// Results always keep the order of the original list.
const NONE=Object.freeze([]);
export function rowIndex(rows,keyOf){
 const positions=new Map();
 rows.forEach((row,i)=>{const key=keyOf(row),list=positions.get(key);if(list)list.push(i);else positions.set(key,[i]);});
 const at=list=>list.map(i=>rows[i]);
 return {
  size:rows.length,
  /** Rows with this key. */
  get:key=>{const list=positions.get(key);return list?at(list):NONE;},
  has:key=>positions.has(key),
  /** Rows with any of these keys, each row once. */
  any:keys=>{const found=[...new Set(keys)].flatMap(key=>positions.get(key)??NONE);return found.length?at(found.sort((a,b)=>a-b)):NONE;},
 };
}
/** Combine results taken from several indexes of the same list, in list order. */
export function inListOrder(rows){
 const position=new Map(rows.map((row,i)=>[row,i]));
 return found=>[...new Set(found)].sort((a,b)=>position.get(a)-position.get(b));
}
// Indexes of lists that live as long as the workbook (groups, Export lines, Hub
// sources). A list that grew or was replaced is indexed again.
const saved=new WeakMap();
export function savedIndex(rows,name,keyOf){
 if(!rows)return rowIndex(NONE,keyOf);
 let indexes=saved.get(rows);if(!indexes)saved.set(rows,indexes=new Map());
 let index=indexes.get(name);if(!index||index.size!==rows.length)indexes.set(name,index=rowIndex(rows,keyOf));
 return index;
}
export const groupsById=groups=>savedIndex(groups,'id',g=>g.id);
export const groupsByContract=groups=>savedIndex(groups,'ct',g=>g.ct);
export const linesByContract=lines=>savedIndex(lines,'ct',line=>line.ct);
