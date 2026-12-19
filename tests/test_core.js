const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const core=require('../src/core.js'),cases=require('./cases.json');
(async()=>{
 const results=[];
 for(const c of cases){
   const r=core.redact(c.input);
   assert.equal(r.total,c.total,c.case);
   for(const x of c.absent)assert(!r.text.includes(x),c.case+' 應遮蔽');
   for(const x of c.present||[])assert(r.text.includes(x),c.case+' 應保留');
   if(c.count)assert(r.counts[c.count]>0,c.case);
   results.push({case:c.case,passed:true,limitation:!!c.limitation,total:r.total,output:r.text});
 }
 const sample=core.redact(core.sample);
 assert.equal(sample.total,7);assert.equal(core.redact(sample.text).total,0);
 assert.equal(core.redact('地址:【地址已遮蔽】另有測試地址').total,1);
 const risks=core.analyze('合約到期自動續約，提前解約須支付違約金。業者得單方面修改服務，可能把個人資料提供予第三方。');
 assert.equal(risks.length,5);
 const text='【虛構測試】內含已遮蔽字樣',pass='contract-demo-password-2026';
 const e1=await core.encrypt(text,pass),e2=await core.encrypt(text,pass);
 assert(!JSON.stringify(e1).includes(text),'密文不含原文');
 assert.notEqual(e1.salt,e2.salt);assert.notEqual(e1.iv,e2.iv);assert.notEqual(e1.data,e2.data);
 assert.equal(await core.decrypt(e1,pass),text);
 await assert.rejects(()=>core.decrypt(e1,'wrong-password'));
 const tamper={...e1,data:(e1.data[0]==='A'?'B':'A')+e1.data.slice(1)};
 await assert.rejects(()=>core.decrypt(tamper,pass));await assert.rejects(()=>core.encrypt(text,'short'));
 assert.throws(()=>core.validateEnvelope({...e1,iterations:1}));
 const summary={maskCases:results.length,maskPositive:results.filter(r=>!r.limitation).length,knownLimitationCases:1,rescanCase:'通過：虛構合約原始7筆，已遮蔽版本0筆；追加文字仍被遮蔽',riskRuleCase:'通過：5類提示',cryptoChecks:['密文不含原文字串','同內容重複加密產生不同 salt、IV 與密文','正確密碼還原','錯誤密碼拒絕','竄改密文拒絕','短密碼拒絕','不支援參數拒絕'],results};
 fs.writeFileSync(path.join(__dirname,'results-js.json'),JSON.stringify(summary,null,2));
 console.log('PASS: 17 rule cases (including known limitation), rescan regression, 1 clause test, 7 crypto groups');
})().catch(e=>{console.error(e);process.exit(1)});
