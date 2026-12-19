'use strict';
const C=ContractCore,$=id=>document.getElementById(id);
const vaultKey='contract-master-2-v1-vault';
let fresh=false, loadedEnvelope=null, photoURL=null;
const banner=(target,msg,ok=false)=>{const el=$(target);el.textContent=msg;el.className='status '+(ok?'ok':'warn');el.hidden=false;};
function resetReview(){ $('confirmed').checked=false;sync(); }
function sync(){const ready=fresh&&$('result').value.trim()&&$('confirmed').checked;
  ['copyText','copyPrompt','downloadText','saveVault'].forEach(id=>$(id).disabled=!ready);
  if(!$('source').value.trim())$('run').disabled=true; else $('run').disabled=false;
}
function stale(){fresh=false;$('result').value='';$('count').textContent='—';$('riskCount').textContent='—';$('detected').replaceChildren();$('riskResults').replaceChildren();$('emptyRisk').hidden=false;$('resultHint').textContent='請重新執行遮蔽，避免使用舊結果。';resetReview();}
$('source').addEventListener('input',stale);
function renderRisks(text){
  const findings=C.analyze(text);$('riskCount').textContent=findings.length;$('riskResults').replaceChildren();$('emptyRisk').hidden=!!findings.length;
  $('emptyRisk').textContent='未命中這組規則；不表示合約沒有風險。';
  for(const f of findings){
    const item=document.createElement('div');item.className='risk-item';
    const top=document.createElement('div');top.className='risk-top';
    const tag=document.createElement('span');tag.className='tag '+(f.level==='重點確認'?'red':'amber');tag.textContent=f.level;
    const h=document.createElement('strong');h.textContent=f.name;top.append(tag,h);
    const p=document.createElement('p');p.textContent='命中：'+f.matches.join('、')+'。 '+f.question;
    item.append(top,p);$('riskResults').append(item);
  }
}
function run(){
  const source=$('source').value;if(!source.trim())return;
  if(new TextEncoder().encode(source).length>110000){banner('inputStatus','文字過長，請縮短至約 35,000 個中文字以下。');return;}
  const r=C.redact(source);$('result').value=r.text;$('count').textContent=r.total;$('detected').replaceChildren();
  for(const rule of C.rules){const el=document.createElement('span');el.className='chip '+(r.counts[rule.id]?'hit':'');el.textContent=rule.label+' '+r.counts[rule.id];$('detected').append(el);}
  $('resultHint').textContent='自動遮蔽完成，可直接修改右側結果。請逐字核對。';
  fresh=true;renderRisks(r.text);resetReview();banner('inputStatus','處理完成。未送出任何網路請求。',true);
}
$('run').addEventListener('click',run);
$('sample').addEventListener('click',()=>{$('source').value=C.sample;stale();run();});
$('result').addEventListener('input',()=>{resetReview();renderRisks($('result').value);$('resultHint').textContent='遮蔽結果已手動修改，請重新核對。';});
$('confirmed').addEventListener('change',sync);
$('clearAll').addEventListener('click',()=>{if(!confirm('清空目前的原文及遮蔽結果？已保存的加密資料不會刪除。'))return;$('source').value='';$('photoInput').value='';$('txtInput').value='';if(photoURL)URL.revokeObjectURL(photoURL);$('photo').hidden=true;stale();$('inputStatus').hidden=true;});
$('txtInput').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;
  if(!/\.txt$/i.test(f.name)||f.size>110000){banner('inputStatus','請選擇 110 KB 以下的 UTF-8 .txt 檔案。');e.target.value='';return;}
  try{$('source').value=await f.text();stale();banner('inputStatus','已讀取文字檔，請按個資遮蔽。',true);}catch{banner('inputStatus','無法讀取檔案。');}
});
$('photoInput').addEventListener('change',e=>{
  const f=e.target.files[0];if(!f)return;
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>2000000){banner('inputStatus','照片須為 JPG、PNG 或 WebP，且小於 2 MB。');e.target.value='';return;}
  if(photoURL)URL.revokeObjectURL(photoURL);photoURL=URL.createObjectURL(f);$('photoImage').src=photoURL;$('photo').hidden=false;banner('inputStatus','照片僅本機預覽。請把文字手動輸入（本版未整合自動 OCR）。',true);
});
function copy(s){if(navigator.clipboard&&window.isSecureContext)return navigator.clipboard.writeText(s);const a=document.createElement('textarea');a.value=s;document.body.append(a);a.select();const ok=document.execCommand('copy');a.remove();if(!ok)throw Error('無法使用剪貼簿');}
async function copyResult(prompt){try{const body=$('result').value;await copy(prompt?'請閱讀以下已人工確認遮蔽的虛構合約文字，列出需要注意的條款、原文依據及待確認問題；勿推定其合法性，勿猜測個資。\n\n'+body:body);banner('exportStatus','已放入剪貼簿。貼到外部服務前請再次核對是否有剩餘個資。',true);}catch{banner('exportStatus','複製失敗，請手動選取結果文字。');}}
$('copyText').onclick=()=>copyResult(false);$('copyPrompt').onclick=()=>copyResult(true);
function download(filename,text,type){const a=document.createElement('a');const u=URL.createObjectURL(new Blob([text],{type}));a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
$('downloadText').onclick=()=>{download('遮蔽後合約.txt',$('result').value,'text/plain;charset=utf-8');banner('exportStatus','已下載遮蔽文字；下載檔仍需妥善保管。',true);};
function readVault(){try{const raw=localStorage.getItem(vaultKey);if(!raw)return null;const e=JSON.parse(raw);C.validateEnvelope(e);return e;}catch{return null;}}
function vaultBadge(){const stored=readVault();$('vaultState').textContent=stored?'有加密紀錄':'尚無紀錄';$('vaultState').className='tag '+(stored?'green':'neutral');$('downloadVault').disabled=!stored&&!loadedEnvelope;$('unlockVault').disabled=!stored&&!loadedEnvelope;$('deleteVault').disabled=!stored;$('activeSource').textContent=loadedEnvelope?'使用匯入的加密檔':'使用瀏覽器加密紀錄';}
function busy(v){$('saveVault').disabled=v||!(fresh&&$('confirmed').checked&&$('result').value.trim());$('unlockVault').disabled=v||!readVault()&&!loadedEnvelope;}
$('saveVault').onclick=async()=>{
 const p=$('password').value,q=$('password2').value;
 if(p!==q){banner('vaultStatus','兩次密碼不一致。');return;}
 if(readVault()&&!confirm('確定覆蓋現有的本機加密紀錄？'))return;
 busy(true);
 try{const envelope=await C.encrypt($('result').value,p);loadedEnvelope=envelope;
   let stored=false;try{localStorage.setItem(vaultKey,JSON.stringify(envelope));stored=true;}catch{}
   $('password').value='';$('password2').value='';
   banner('vaultStatus',stored?'已加密保存於此瀏覽器。未保存密碼或原始文字。':'已加密，但瀏覽器不允許本機儲存；請下載加密 JSON。',true);
 }catch(e){banner('vaultStatus',e.message);}finally{busy(false);vaultBadge();}
};
$('unlockVault').onclick=async()=>{
 const e=loadedEnvelope||readVault();if(!e)return;busy(true);
 try{const text=await C.decrypt(e,$('unlockPassword').value);$('result').value=text;fresh=true;$('resultHint').textContent='已解鎖先前保存的遮蔽文字，請再核對。';$('source').value='';$('count').textContent='—';$('detected').replaceChildren();renderRisks(text);resetReview();$('unlockPassword').value='';banner('vaultStatus','解鎖成功，內容載入右側遮蔽文字區。',true);}
 catch(e){banner('vaultStatus',e.message);}finally{busy(false);}
};
$('downloadVault').onclick=()=>{const e=loadedEnvelope||readVault();if(e)download('contract-vault.encrypted.json',JSON.stringify(e,null,2),'application/json');};
$('importVault').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{if(f.size>400000)throw Error('檔案過大');const data=JSON.parse(await f.text());C.validateEnvelope(data);loadedEnvelope=data;vaultBadge();banner('vaultStatus','加密檔已載入，尚未解鎖，也尚未寫入瀏覽器儲存。',true);}
 catch(err){banner('vaultStatus','無法匯入：'+err.message);}finally{e.target.value='';}
};
$('deleteVault').onclick=()=>{if(!confirm('刪除瀏覽器中的加密紀錄？若未下載備份，資料將無法復原。'))return;try{localStorage.removeItem(vaultKey);loadedEnvelope=null;vaultBadge();banner('vaultStatus','本機加密紀錄已刪除。',true);}catch{banner('vaultStatus','瀏覽器無法刪除本機紀錄。');}};
$('showTests').onclick=()=>{$('testsPanel').hidden=!$('testsPanel').hidden;};
$('runTests').onclick=async()=>{
 $('runTests').disabled=true;const out=$('testResults');out.replaceChildren();
 const tests=[
 ['身分證格式',()=>!C.redact('A123456780').text.includes('A123456780')],
 ['全形資料',()=>C.redact('０９１２－０００－０００').counts.phone===1],
 ['電子郵件',()=>C.redact('demo@example.invalid').counts.email===1],
 ['無個資的條款保持不變',()=>C.redact('提前解約須支付500元').text==='提前解約須支付500元'],
 ['風險條款提示',()=>C.analyze('自動續約及不予退費').length===2],
 ['加密後無原文',async()=>{const e=await C.encrypt('虛構資料', 'sample-demo-password');return !JSON.stringify(e).includes('虛構資料');}],
 ['正確密碼還原',async()=>{const e=await C.encrypt('測試文字','sample-demo-password');return (await C.decrypt(e,'sample-demo-password'))==='測試文字';}],
 ['錯誤密碼拒絕',async()=>{const e=await C.encrypt('測試文字','sample-demo-password');try{await C.decrypt(e,'different-password');return false;}catch{return true;}}],
 ['竄改密文拒絕',async()=>{const e=await C.encrypt('測試文字','sample-demo-password');e.data=(e.data[0]==='A'?'B':'A')+e.data.slice(1);try{await C.decrypt(e,'sample-demo-password');return false;}catch{return true;}}]
 ];
 let pass=0;
 for(const [label,fn] of tests){const li=document.createElement('li');let ok=false;try{ok=await fn();}catch{}if(ok)pass++;li.textContent=(ok?'通過｜':'未通過｜')+label;li.className=ok?'testpass':'testfail';out.append(li);}
 $('testSummary').textContent=pass+'/'+tests.length+' 項通過（僅限這些測試）';$('runTests').disabled=false;
};
if(!window.crypto?.subtle)banner('vaultStatus','此頁的環境未提供 Web Crypto；請用 HTTPS 或 localhost 開啟，其他本機功能仍可使用。');
vaultBadge();sync();$('sample').click();
