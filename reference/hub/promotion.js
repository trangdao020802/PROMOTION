(() => {
  const P = globalThis.PromotionHub;
  if (!P.source(location.origin) || window.top !== window) return;
  const origin=location.origin,reply = value => window.postMessage({channel: P.CHANNEL, direction: 'response', ...value}, origin);
  // Requests this page still waits for. The bridge asks before treating an
  // older Hub read as busy, so an abandoned read cannot block new ones.
  const pending=new Set(),FINAL=['result','index-result','report-result','course-result','voucher-result','error'];
  window.addEventListener('message', event => {
    const m = event.data;
    if (event.source !== window || event.origin !== origin || !m || m.channel !== P.CHANNEL || m.direction !== 'request' || typeof m.id !== 'string' || !/^[\w-]{1,80}$/.test(m.id)) return;
    if (m.action === 'ping') { reply({id: m.id, type: 'ready', version: P.VERSION,capabilities:['lookup','index','report','course','contract-inputs','course-network','policy-api','contract-lists','no-new-tabs','voucher','background-voucher','background-reports','contract-amounts']}); return; }
    if (!['lookup','index','report','course','voucher','cancel'].includes(m.action) || (m.action === 'lookup' && !P.code(m.ct))) return;
    if(m.action==='voucher'&&!globalThis.PromotionHubVoucher?.voucherRequest(m.voucher))return;
    if(m.action==='course'&&!globalThis.PromotionHubCourse?.courseRequest(m.course))return;
    if(m.action==='index'){try{if(globalThis.PromotionHubIndex.indexGroups(m.codes).length!==1)return;}catch{return;}}
    if(m.action==='report'&&(!globalThis.PromotionHubReports?.reportPeriod(m.report?.month)||!Object.hasOwn(globalThis.PromotionHubReports.HUB_REPORTS,m.report?.report)))return;
    const request=m.action==='voucher'?{type:'voucher-start',id:m.id,voucher:m.voucher}:m.action==='course'?{type:'course-start',id:m.id,course:m.course}:m.action==='index'?{type:'index-start',id:m.id,codes:m.codes,...(m.amounts===true?{amounts:true}:{})}:m.action==='report'?{type:'report-start',id:m.id,report:m.report.report,month:m.report.month}:{type: m.action === 'lookup' ? 'start' : 'cancel', id: m.id, ct: m.ct};
    if(m.action==='cancel')pending.delete(m.id);else{if(pending.size>50)pending.clear();pending.add(m.id);}
    chrome.runtime.sendMessage(request).then(result => {
      if (result?.error) {pending.delete(m.id);reply({id: m.id, type: 'error', code: result.code || 'bridge', message: result.error});}
    }).catch(() => {pending.delete(m.id);reply({id: m.id, type: 'error', message: 'Cầu nối đã ngắt. Tải lại Promotion sau khi bật tiện ích.'});});
  });
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id) return;
    if (message?.type === 'hub-job-alive') { respond({alive: pending.has(message.id)}); return; }
    if (![...FINAL,'progress'].includes(message?.type)) return;
    if (FINAL.includes(message.type)) pending.delete(message.id);
    reply(message);
  });
})();
