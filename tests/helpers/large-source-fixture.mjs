import {parseDate} from '../../src/core/source-parser.mjs';
// Three made-up reports of any size: one CT per student, paid directly, from a
// deposit, or from an older CT. Every CT is funded in full by paid invoices.
const FEE=7200000,pad=n=>String(n).padStart(6,'0');
export function largeSources(count,{month='2026-12',center='QA1'}={}){
 const first=parseDate(month+'-01'),payment=[],exports=[],transfer=[];
 const pay=(code,contract,student,amount,date)=>payment.push({sourceRow:payment.length+2,cells:{B:'QA Center',C:center,D:code,E:contract,F:'Payment',G:'New',I:'Paid',O:date,P:String(payment.length+1).padStart(7,'0'),R:student,S:'Dữ liệu kiểm thử '+student,X:'ATLS',Z:'ATLS - New Price 2026 - Layer 1',AA:'4 hrs/week',AB:'12 months',AC:amount,AD:0,AE:0,AF:amount,AG:200}});
 const move=(from,to,student,amount,date)=>transfer.push({sourceRow:transfer.length+2,type:'Transfer fee',date,fromStudent:student,from,out:amount,toStudent:student,to,amount});
 for(let i=0;i<count;i++){
  const n=pad(i),student='QA'+n,ct='QA2612-CT-'+n,day=first+i%28,part=i%5===0?1000000:i%7===0?2200000:0;
  pay('QA2612-PAY-'+n,ct,student,FEE-part,day);
  if(part){
   const origin=i%5===0?'QA2612-DEP-'+n:'QA2611-CT-'+n;
   pay('QA2611-PAY-'+n,origin,student,part,first-10);move(origin,ct,student,part,day);
  }
  exports.push({sourceRow:i+2,ct,student,target:FEE,paid:FEE,courseFee:'ATLS - New Price 2026 - Layer 1',hoursPerWeek:'4 hrs/week',package:'12 months',center,centerName:'QA Center',contractType:'New'});
 }
 const sheet=(key,role,fileIndex,records)=>({key,role,fileIndex,fileName:role+'.xlsx',sheetName:'Report',headerRow:1,records,errors:[],warnings:[]});
 return {fee:FEE,lines:payment.length,sheets:[sheet('p','payment',0,payment),sheet('e','export',1,exports),sheet('t','transfer',2,transfer)]};
}
