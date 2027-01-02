import {normalizeHubDiscount} from './hub-discount.mjs';
import {weeklyHours,pricingIdentity} from './pricing-key.mjs';
import {validateHubPolicy,HUB_POLICY_ERRORS} from './hub-policy.mjs';
import {validateHubContract,projectHubContract,mergeDisplayedHubContract,hubDisplayedTablesFromDocument} from './hub-contract.mjs';
import {hubDocumentCode,hubDocumentId} from './hub-document.mjs';
import {upgradeLinksFromDocument,validUpgradeLinks,mergeUpgradeLinks} from './hub-upgrade.mjs';
const HUB='https://hub24.apollo.vn:7777';
const text=v=>String(v??'').trim().replace(/\s+/g,' ');
export const COURSE_FIELDS=['courseFee','hoursPerWeek','package','giftcode','discount','groupKoc','contractType'];
export function courseRequest(v){
 if(!v||typeof v!=='object'||typeof v.ct!=='string'||typeof v.student!=='string'||typeof v.url!=='string')return null;
 const ct=v.ct.trim().toUpperCase(),student=v.student.trim();
 if(!(v.readFinance===true?hubDocumentCode(ct):/^[A-Z0-9]+-CT-\d{4,20}$/.test(ct))||!/^[A-Za-z0-9][A-Za-z0-9_.:/-]{0,149}$/.test(student)||Object.hasOwn(Object.prototype,student))return null;
 try{const u=new URL(v.url);if(u.origin!==HUB||u.username||u.password||u.hash||!(v.readFinance===true?hubDocumentId(u.href,ct):!u.search&&/^\/contract\/detail\/[1-9]\d{0,14}\/?$/i.test(u.pathname))||v.readPolicy!==undefined&&typeof v.readPolicy!=='boolean'||v.readFinance!==undefined&&typeof v.readFinance!=='boolean'||v.refreshFinance!==undefined&&typeof v.refreshFinance!=='boolean')return null;return {ct,student,url:u.href,...(v.readPolicy!==undefined?{readPolicy:v.readPolicy}:{}),...(v.readFinance!==undefined?{readFinance:v.readFinance}:{}),...(v.refreshFinance!==undefined?{refreshFinance:v.refreshFinance}:{})};}catch{return null;}
}
export function coursePayload(v,expected){
 const request=courseRequest(expected);
 if(!request||!v||typeof v!=='object'||Object.keys(v).some(k=>!['ct','student','url','readPolicy','readFinance','refreshFinance','courseState','inheritedCourses','hubContract','hubPolicy','hubPolicyError',...COURSE_FIELDS].includes(k))||v.ct!==request.ct||v.student!==request.student||v.url!==request.url)return null;
 const result={ct:request.ct,student:request.student,url:request.url};
 if(request.readFinance===true){
  if(!validateHubContract(v.hubContract)||v.hubContract.ct!==request.ct||v.hubContract.contractId!==hubDocumentId(request.url,request.ct))return null;
  // A financial source may belong to another payer. Only its document
  // identity and financial evidence are imported; its course is never copied.
  return {...result,readFinance:true,courseState:'empty',...Object.fromEntries(COURSE_FIELDS.map(k=>[k,null])),hubContract:{...v.hubContract,discounts:null}};
 }
 for(const key of COURSE_FIELDS){
  if(v[key]!=null&&(typeof v[key]!=='string'||!text(v[key])||text(v[key]).length>(key==='discount'?2000:200)))return null;
  result[key]=v[key]==null?null:key==='discount'?normalizeHubDiscount(v[key]):text(v[key]);
 }
 if(v.courseState!==undefined&&v.courseState!=='empty')return null;
 if(v.courseState==='empty'){if(!validateHubContract(v.hubContract)||v.hubContract.ct!==request.ct||v.hubContract.contractId!==request.url.replace(/\/$/,'').split('/').pop()||['courseFee','hoursPerWeek','package'].some(k=>result[k]!=null))return null;result.courseState='empty';}
 if(!COURSE_FIELDS.some(k=>result[k]!==null)&&result.courseState!=='empty')return null;
 if(v.inheritedCourses!==undefined){if(!Array.isArray(v.inheritedCourses)||v.inheritedCourses.length>20||new Set(v.inheritedCourses.map(s=>s?.ct)).size!==v.inheritedCourses.length)return null;const inherited=[];for(const source of v.inheritedCourses){if(!source||source.inheritedCourses!==undefined||source.ct===request.ct||source.student!==request.student)return null;const parsed=coursePayload(source,source);if(!parsed)return null;inherited.push(parsed);}result.inheritedCourses=inherited;}
 if(result.giftcode&&/^\d[\d.,\s]*\s*(?:vnd|vnđ|đ|₫|%)$/i.test(result.giftcode))result.giftcode=null;
 if(result.hoursPerWeek){const hours=weeklyHours(result.hoursPerWeek);if(!(hours>0&&hours<=168))return null;result.hoursPerWeek=hours+' hrs/week';}
 if(result.hoursPerWeek&&!(parseFloat(result.hoursPerWeek)>0&&parseFloat(result.hoursPerWeek)<=168))return null;
 const identity=pricingIdentity(result.courseFee,result.hoursPerWeek,result.package);if(identity.unit==='weeks'&&identity.weeks)result.package=identity.weeks+' weeks';
 if(!result.package&&identity.paymentMode==='once'&&identity.courseMonths&&identity.variant==='standard')result.package=identity.courseMonths+' months';
 if(v.hubPolicy!=null){if(!validateHubPolicy(v.hubPolicy)||v.hubPolicy.ct!==request.ct||String(v.hubPolicy.contractId)!==request.url.replace(/\/$/,'').split('/').pop())return null;result.hubPolicy=v.hubPolicy;}
 if(v.hubPolicyError!=null){if(!HUB_POLICY_ERRORS.includes(v.hubPolicyError))return null;result.hubPolicyError=v.hubPolicyError;}
 if(v.hubContract!=null){if(!validateHubContract(v.hubContract)||v.hubContract.ct!==request.ct||v.hubContract.contractId!==request.url.replace(/\/$/,'').split('/').pop())return null;result.hubContract=v.hubContract;}
 return result;
}
