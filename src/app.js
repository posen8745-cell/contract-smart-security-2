'use strict';
const C=ContractCore,$=id=>document.getElementById(id);
const vaultKey='contract-master-2-v1-vault';
let fresh=false, processing=false, revision=0, loadedEnvelope=null, photoURL=null;
const banner=(target,msg,ok=false)=>{const el=$(target);el.textContent=msg;el.className='status '+(ok?'ok':'warn');el.hidden=false;};
function resetReview(){ $('confirmed').checked=false;sync(); }
function sync(){const ready=!processing&&fresh&&$('result').value.trim()&&$('confirmed').checked;
  ['copyText','copyPrompt','downloadText','saveVault'].forEach(id=>$(id).disabled=!ready);
  const button=$('run');button.disabled=processing||!$('source').value.trim();
  button.textContent=processing?'正在遮蔽…':fresh?'重新執行個資遮蔽':'執行個資遮蔽';
  button.classList.toggle('is-processing',processing);
  $('resultPanel').setAttribute('aria-busy',String(processing));$('result').readOnly=processing;
}
function stale(){revision++;fresh=false;$('result').value='';$('count').textContent='—';$('riskCount').textContent='—';$('detected').replaceChildren();$('riskResults').replaceChildren();$('emptyRisk').hidden=false;$('emptyRisk').textContent='尚未初篩。';$('resultHint').textContent='請重新執行遮蔽，避免使用舊結果。';resetReview();}
$('source').addEventListener('input',()=>{stale();banner('inputStatus','原文已變更，請重新執行個資遮蔽。');});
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
async function run(){
  const source=$('source').value;if(processing||!source.trim())return;
  if(new TextEncoder().encode(source).length>110000){banner('inputStatus','文字過長，請縮短至約 35,000 個中文字以下。');return;}
  processing=true;stale();const currentRevision=revision;
  banner('inputStatus','正在本機比對個資規則…',true);
  $('inputStatus').className='status pending';
  $('resultHint').textContent='正在處理合約…';
  try{
    // 留出短暫的介面回饋時間，讓本機快速運算仍看得見處理狀態。
    await new Promise(resolve=>setTimeout(resolve,320));
    if(revision!==currentRevision||$('source').value!==source)return;
    const r=C.redact(source);$('result').value=r.text;$('count').textContent=r.total;$('detected').replaceChildren();
    for(const rule of C.rules){const el=document.createElement('span');el.className='chip '+(r.counts[rule.id]?'hit':'');el.textContent=rule.label+' '+r.counts[rule.id];$('detected').append(el);}
    const summary=r.total?'遮蔽完成，共命中 '+r.total+' 筆個資。':'遮蔽完成，這組規則未命中個資。';
    $('resultHint').textContent=summary+' 請逐字人工核對，仍可能有漏判。';
    fresh=true;renderRisks(r.text);resetReview();banner('inputStatus','✓ '+summary+' 未送出任何網路請求。',true);
    const panel=$('resultPanel'), reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    panel.querySelector('h2').scrollIntoView({behavior:reduced?'auto':'smooth',block:window.matchMedia('(max-width:800px)').matches?'start':'nearest',inline:'nearest'});
    if(!reduced&&panel.animate)panel.animate([{boxShadow:'0 0 0 4px rgba(23,99,73,.30)'},{boxShadow:'0 0 0 0 rgba(23,99,73,0)'}],{duration:1200,easing:'ease-out'});
  }catch(e){
    stale();banner('inputStatus','處理失敗，請重新執行。');
  }finally{
    processing=false;sync();
  }
}
function loadSample(){
  $('source').value=C.sample;stale();banner('inputStatus','已載入虛構範例，請按下「執行個資遮蔽」。',true);
}
$('run').addEventListener('click',run);
$('sample').addEventListener('click',loadSample);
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
// Interactive training uses only the built-in synthetic contract; all state is local.
const LAB_PW='demo-contract-2026', LAB_WRONG='wrong-demo-2026';
let labOriginal=null, labActive=null, labBusy=false, labSeq=0;
function labLog(action,message,ok){
  const li=document.createElement('li'),label=document.createElement('strong');
  label.textContent=ok?'#'+(++labSeq)+'｜驗證結果':'#'+(++labSeq)+'｜拒絕／風險';
  if(!ok)label.className='reject';
  li.append(label,document.createTextNode(action+'：'+message));
  $('labLog').prepend(li);while($('labLog').children.length>20)$('labLog').lastChild.remove();
  $('labEmpty').hidden=true;
}
function labScan(masked){
  const payload=masked?C.redact(C.sample).text:C.sample;
  const count=C.redact(payload).total;
  $(masked?'labMaskedCount':'labRawCount').textContent=count;
  $('labPayload').textContent=payload;
  const message=masked?'遮蔽版本：這組規則命中 '+count+' 筆。請注意仍可能漏判。':'原始版本：掃描命中 '+count+' 筆，直接分享可能暴露個資。';
  banner('labScanStatus',message,masked&&count===0);
  labLog(masked?'掃描遮蔽版本':'掃描原始合約','命中 '+count+' 筆個資規則',masked&&count===0);
}
$('scanRaw').onclick=()=>labScan(false);
$('scanMasked').onclick=()=>labScan(true);
$('scanMiss').onclick=()=>{
  const r=C.redact('王小明昨天簽了合約。');
  banner('labMissStatus','實際命中 '+r.total+' 筆；句中存在虛構姓名但未被這組規則標示。這就是漏判，仍需人工複核。');
  labLog('漏判案例','實際命中 '+r.total+' 筆；無姓名標籤仍可能漏判',false);
};
function labSync(){
  const ready=!!labActive&&!labBusy,changed=!!labOriginal&&!!labActive&&labActive.data!==labOriginal.data;
  $('labEncrypt').disabled=labBusy;
  ['labCorrect','labWrong','labDecrypt'].forEach(id=>$(id).disabled=!ready);
  $('labTamper').disabled=!ready||changed;$('labRestore').disabled=!ready||!changed;
  $('labReset').disabled=labBusy;
  $('labCipher').value=labActive?JSON.stringify(labActive,null,2):'';
  $('labCipherState').textContent=labBusy?'正在運算…':!labActive?'尚未加密':changed?'密文已竄改':'原始加密封包';
  $('labCipherState').className='tag '+(labBusy||!labActive?'neutral':changed?'red':'green');
}
function labClearPlain(){$('labPlain').hidden=true;$('labPlain').textContent='';}
$('labEncrypt').onclick=async()=>{
 if(labBusy)return;labBusy=true;labClearPlain();labSync();
 banner('labCryptoStatus','正在使用 Web Crypto 建立加密封包…',true);
 try{
   const text=C.redact(C.sample).text;
   const envelope=await C.encrypt(text,LAB_PW);
   labOriginal={...envelope};labActive={...envelope};
   const serialized=JSON.stringify(envelope);
   const hasPlain=serialized.includes('自動續約')||serialized.includes('【虛構測試合約】');
   banner('labCryptoStatus','加密成功。封包含隨機 salt、IV 及密文。'+(hasPlain?'偵測到明文，須進一步檢查。':'未找到指定的合約明文字詞。'),!hasPlain);
   labLog('產生加密封包','AES-256-GCM 實際加密完成；新 salt 與 IV',!hasPlain);
 }catch(e){banner('labCryptoStatus',e.message);labLog('建立封包',e.message,false);}
 finally{labBusy=false;labSync();}
};
$('labTamper').onclick=()=>{
 if(!labActive||labBusy||labActive.data!==labOriginal.data)return;
 const before=labActive.data[0],after=before==='A'?'B':'A';
 labActive={...labActive,data:after+labActive.data.slice(1)};
 labClearPlain();labSync();banner('labCryptoStatus','已將密文 Base64 第一個字元由 '+before+' 改成 '+after+'。現在請以正確測試密碼解密。');
 labLog('模擬竄改','已改動密文 1 個字元；尚待驗證',false);
};
$('labRestore').onclick=()=>{
 if(!labOriginal||labBusy)return;labActive={...labOriginal};labClearPlain();labSync();
 banner('labCryptoStatus','已還原原本的加密封包，可再次驗證。',true);labLog('還原密文','還原記憶體中的原始封包',true);
};
$('labCorrect').onclick=()=>{$('labPassword').value=LAB_PW;};
$('labWrong').onclick=()=>{$('labPassword').value=LAB_WRONG;};
$('labDecrypt').onclick=async()=>{
 if(!labActive||labBusy)return;
 const password=$('labPassword').value, changed=labActive.data!==labOriginal.data;
 labBusy=true;labClearPlain();labSync();
 banner('labCryptoStatus','正在驗證密文與密碼…',true);
 const title='解密驗證（'+(changed?'竄改密文':'原始密文')+'）';
 try{
   const restored=await C.decrypt(labActive,password);
   const matches=restored===C.redact(C.sample).text;
   $('labPlain').textContent=restored;$('labPlain').hidden=false;
   banner('labCryptoStatus',matches?'解密成功！還原內容與加密前一致。':'解密完成，但還原內容與預期不符。',matches);
   labLog(title,matches?'解密成功，還原內容一致':'還原內容不一致',matches);
 }catch(e){
   banner('labCryptoStatus','解密拒絕：密碼不正確或密文完整性驗證失敗。未顯示明文。');
   labLog(title,'Web Crypto 拒絕解密，未取得明文',false);
 }finally{labBusy=false;labSync();}
};
$('labReset').onclick=()=>{
 labOriginal=null;labActive=null;labSeq=0;labClearPlain();labSync();
 $('labRawCount').textContent='—';$('labMaskedCount').textContent='—';
 $('labPayload').textContent='尚未掃描';$('labPayloadDetails').open=false;
 $('labMissStatus').hidden=true;$('labPassword').value=LAB_PW;
 banner('labScanStatus','請選擇要檢查的版本。',true);
 banner('labCryptoStatus','先產生加密封包，再測試密碼與竄改行為。',true);
 $('labLog').replaceChildren();$('labEmpty').hidden=false;
};
labSync();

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
vaultBadge();loadSample();
