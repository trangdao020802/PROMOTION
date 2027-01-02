import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {nextFolderFile,markFolderFile} from '../src/local/report-folder.mjs';
import {HUB_REPORTS,reportURL,MAX_REPORT_ROWS} from '../src/core/hub-report-rules.mjs';
import {REPORT_PROGRAM_EDITION,hubListFile} from '../src/core/hub-program.mjs';

const start=Date.parse('2026-12-30T08:00:00Z'),file=(name,more={})=>({name,size:100,lastModified:start+1000,...more});
test('a saved report is read once, after it stops changing, and again only when replaced',()=>{
 const seen=new Map(),a=file('Hub_PaymentList_2026-12.html');
 assert.equal(nextFolderFile([a],seen,start),null);
 assert.equal(nextFolderFile([{...a,size:250}],seen,start),null);
 const done=nextFolderFile([{...a,size:250}],seen,start);assert.equal(done.size,250);
 markFolderFile(seen,done);assert.equal(nextFolderFile([done],seen,start),null);
 const again={...a,lastModified:start+90_000};
 nextFolderFile([again],seen,start);assert.equal(nextFolderFile([again],seen,start),again);
});
test('older files, other file types and files being written are left alone',()=>{
 const seen=new Map(),files=[file('cu.html',{lastModified:start-1}),file('ghi-chu.txt'),file('Hub_PaymentList_2026-12.html.part'),file('~tam.html'),file('trong.html',{size:0})];
 nextFolderFile(files,seen,start);assert.equal(nextFolderFile(files,seen,start),null);
});
test('several new reports are taken one at a time, oldest first',()=>{
 const seen=new Map(),files=[file('b.html',{lastModified:start+5000}),file('a.htm')];
 nextFolderFile(files,seen,start);
 const first=nextFolderFile(files,seen,start);assert.equal(first.name,'a.htm');markFolderFile(seen,first);
 assert.equal(nextFolderFile(files,seen,start).name,'b.html');
});

const path=new URL('../reference/desktop/promotion-lay-bao-cao.ps1',import.meta.url),bytes=fs.readFileSync(path),script=bytes.toString('utf8');
test('the Windows helper opens the same report addresses as Promotion',()=>{
 assert.match(script,new RegExp('\\$PageSize='+MAX_REPORT_ROWS+'\\b'));
 for(const [id,spec] of Object.entries(HUB_REPORTS)){
  const line=script.split('\r\n').find(l=>l.includes("Id='"+id+"'"));
  assert.ok(line.includes("Path='"+spec.path.split('/').at(-1)+"'")&&line.includes("Region='"+spec.regionKey+"'")&&line.includes("Centers='"+(spec.centers??'')+"'"),id);
 }
});
test('the Windows helper reads as Vietnamese in PowerShell 5.1 and only presses select-all, copy, save-page and leave-the-box keys',()=>{
 assert.deepEqual([...bytes.subarray(0,3)],[0xef,0xbb,0xbf]);assert.doesNotMatch(script,/[^\r]\n/);
 assert.deepEqual([...script.matchAll(/SendWait\('([^']+)'\)/g)].map(m=>m[1]),['{F6}','{TAB}','^s','^a','^v','{ENTER}','{ESC}','^a','^c']);
 assert.doesNotMatch(script,/Invoke-WebRequest|Invoke-RestMethod|WebClient|Invoke-Expression|\biex\b/i);
 // The only policy named is the one Windows uses itself, for this one process.
 assert.deepEqual([...script.matchAll(/ExecutionPolicy\s+(\S+)/gi)].map(m=>m[1]),['RemoteSigned']);
});
test('the page and the Windows helper are the same edition',()=>{
 assert.equal(Number(script.match(/\$Edition=(\d+)/)[1]),REPORT_PROGRAM_EDITION);
});
test('the page button is registered for the current user only',()=>{
 const keys=[...script.matchAll(/HK(?:CU|LM|CR):?\\[^'"]*/g)].map(m=>m[0]);assert.ok(keys.length>0);for(const key of keys)assert.match(key,/^HKCU:?\\/);
});
// The logic of the helper runs wherever PowerShell is available (PWSH=/path/to/pwsh).
const pwsh=process.env.PWSH;
test('the Windows helper logic',{skip:!pwsh&&'PWSH is not set'},()=>{
 const out=execFileSync(pwsh,['-NoProfile','-File',new URL('./helpers/hub-desktop-logic.ps1',import.meta.url).pathname,path.pathname],{encoding:'utf8',env:{...process.env,DOTNET_SYSTEM_GLOBALIZATION_INVARIANT:'1'}});
 assert.match(out,/failures: 0/);
 const urls=[...out.matchAll(/^(?:URLS )?(transfer|export|payment) (20\d{2}-\d{2}) (https:\S+)/gm)];assert.equal(urls.length,6);
 for(const [,id,month,url] of urls)assert.equal(url,reportURL(id,month,MAX_REPORT_ROWS));
 const lists=[...out.matchAll(/^(?:LISTS )?(contract|deposit) (20\d{2}-\d{2}) (https:\S+) (\S+)/gm)];assert.equal(lists.length,3);
 for(const [,kind,month,url,name] of lists){
  const address=new URL(url),[year,m]=month.split('-').map(Number),last=String(new Date(Date.UTC(year,m,0)).getUTCDate()).padStart(2,'0');
  assert.equal(address.origin+address.pathname,'https://hub24.apollo.vn:7777'+(kind==='contract'?'/contract/list':'/Deposit/manage'));
  assert.deepEqual([...address.searchParams],[['startDate',month+'-01'],['endDate',month+'-'+last],['ps','10000']]);
  const file=hubListFile(name);assert.equal(file.kind,kind);assert.equal(file.month,month);
 }
});
