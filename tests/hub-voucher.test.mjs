import test from 'node:test';
import assert from 'node:assert/strict';
import {inferVoucherFromCode,withInferredVoucher,voucherMonth,voucherRequest,voucherDetailURL,withVoucherProfile,voucherRecordProfile,profileForVoucherCode} from '../src/core/hub-voucher.mjs';
import {EMPTY_VOUCHER,voucherInput,validateVoucher} from '../src/core/vouchers.mjs';
const code='QA-PRIVILEGE15-SEP-FULLCODE',url='https://hub24.apollo.vn:7777/giftcode/detail/12345';
const profile={ct:'QA2610-CT-001234',studentId:'QA-STUDENT-15',studentName:'HỌC VIÊN KIỂM THỬ',center:'HN24.TC',centerName:'Times City'};
test('profile identity fills blank voucher fields without inventing a Hub assignment',()=>{
 const filled=withVoucherProfile({...EMPTY_VOUCHER,code},profile);assert.equal(filled.studentId,profile.studentId);assert.equal(filled.studentName,profile.studentName);assert.equal(filled.center,profile.center);
 const wrong=withVoucherProfile({...EMPTY_VOUCHER,code,studentId:'SOMEONE-ELSE'},profile);assert.equal(wrong.studentId,profile.studentId);assert.equal(wrong.studentName,profile.studentName);assert.equal(wrong.center,profile.center);
 const p=voucherRecordProfile({cells:{F:profile.studentId,G:profile.studentName,B:profile.center,A:profile.centerName,contractTotal:profile.ct}});assert.deepEqual(p,profile);
 const rows=[{cells:{F:profile.studentId,G:profile.studentName,B:profile.center,A:profile.centerName,contractTotal:profile.ct,K:code}}];assert.deepEqual(profileForVoucherCode(rows,code),profile);assert.deepEqual(profileForVoucherCode([...rows,...rows],code),{});
});
test('Voucher provenance allows only observed read/detail routes on the exact Hub origin',()=>{
 assert.ok(voucherRequest({code}));assert.equal(voucherRequest({code:'0'}),null);
 for(const path of ['/giftcode/detail/123','/giftcode/view/123','/giftcode/edit/123','/giftcode/update/123','/giftcode/detail?id=123'])assert.ok(voucherDetailURL(path));
 for(const path of ['/giftcode/create','/giftcode/delete/123','https://example.com/giftcode/detail/123','https://hub24.apollo.vn:10000/giftcode/detail/123','/giftcode/detail/123?token=secret'])assert.equal(voucherDetailURL(path),null);
});
test('a Giftcode No that names one percentage gives the discount and the Contract month as a pending guess',()=>{
 const now=new Date(2026,11,9);
 const guess=inferVoucherFromCode('20%DACQUYENCUM9DAB7DA1F4E',{ct:'HN2612-CT-0001',now});
 assert.equal(guess.type,'percent');assert.equal(guess.rate,.2);assert.equal(guess.startDate,'2026-12-01');assert.equal(guess.endDate,'2026-12-31');assert.equal(guess.monthSource,'ct');
 assert.equal(inferVoucherFromCode('CEO30%EC9209BD55704A5FE27',{ct:'TM2610-CT-0049604',now}).rate,.3);
 assert.equal(inferVoucherFromCode('ceo12.5%abc',{now}).rate,.125);
 // Without a CT the month being processed is the current month; February of a leap year ends on the 29th.
 const today=inferVoucherFromCode('15%QA',{now});assert.equal(today.startDate,'2026-12-01');assert.equal(today.endDate,'2026-12-31');assert.equal(today.monthSource,'today');
 assert.equal(voucherMonth('HN2802-CT-000001').end,'2028-02-29');assert.equal(voucherMonth('HN2613-CT-000001',now).source,'today');
 for(const code of ['QA-PRIVILEGE-FULL','10%QA20%','0%QA','150%QA'])assert.equal(inferVoucherFromCode(code,{now}),null,code);
});
test('an inferred guess fills only missing values and stays pending',()=>{
 const code='20%DACQUYENCUM9DAB7DA1F4E',guess=inferVoucherFromCode(code,{ct:'HN2612-CT-0001'});
 const base=withVoucherProfile(voucherInput({code,status:'APPROVED'}),profile),{voucher,filled}=withInferredVoucher(base,guess,{reason:'Không tìm thấy [x]'});
 assert.deepEqual(filled,['type','rate','startDate','endDate','label']);assert.equal(voucher.status,'PENDING');assert.equal(voucher.inferredFrom,'code');
 assert.equal(validateVoucher(voucherInput(voucher)),null);assert.match(voucher.approvalNote,/^\[Suy từ tên mã\] Giảm 20%.*01\/12\/2026 – 31\/12\/2026 theo tháng của CT.*Không tìm thấy x/);
 // Explicit amount and dates already entered are kept.
 const kept=withInferredVoucher({...base,type:'amount',amount:500000,startDate:'2026-11-05',endDate:'2026-11-20'},guess);assert.deepEqual(kept.filled,[]);assert.equal(kept.voucher.amount,500000);
 assert.equal(validateVoucher({...voucherInput(voucher),inferredFrom:'guess'}),'Nguồn suy luận voucher không hợp lệ.');
});
