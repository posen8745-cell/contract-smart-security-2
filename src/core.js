/* Contract Master 2 — local, deterministic educational privacy prototype. */
(function(root){
  'use strict';
  const rules = [
    {id:'id',label:'身分證字號',pattern: /(?<![A-Za-z0-9])[A-Z][12][0-9]{8}(?![A-Za-z0-9])/gi},
    {id:'phone',label:'手機號碼',pattern: /(?<!\d)(?:\+?886[- ]?9|09)\d{2}[- ]?\d{3}[- ]?\d{3}(?!\d)/g},
    {id:'email',label:'電子郵件',pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g},
    {id:'birthday',label:'出生日期',pattern: /((?:出生日期|出生年月日|生日)[ \t]*[:：][ \t]*)(?:民國[ \t]*)?\d{2,4}[ \t]*(?:年|[\/.-])[ \t]*\d{1,2}[ \t]*(?:月|[\/.-])[ \t]*\d{1,2}[ \t]*日?/g,keep:1},
    {id:'account',label:'金融帳號',pattern: /((?:銀行帳號|匯款帳號|金融帳號|帳戶號碼|信用卡號|帳號)[ \t]*[:：][ \t]*)(?:\d[ -]?){7,19}\d/g,keep:1},
    {id:'name',label:'當事人姓名',pattern: /((?:姓名|簽約人|承租人|聯絡人|甲方|乙方)[ \t]*[:：][ \t]*)[\p{Script=Han}A-Za-z·・．]{2,24}(?=\s|[，。；、,;]|$)/gu,keep:1},
    {id:'address',label:'地址',pattern: /((?:通訊地址|戶籍地址|住址|地址)[ \t]*[:：][ \t]*)[^\n\r；;，,]{3,100}/g,keep:1},
    {id:'landline',label:'聯絡電話',pattern: /((?:聯絡電話|電話|市話)[ \t]*[:：][ \t]*)\(?0\d{1,2}\)?[ -]?\d{3,4}[- ]?\d{3,4}(?:[ \t]*(?:#|分機)[ \t]*\d{1,6})?/g,keep:1},
  ];
  const riskRules = [
    {id:'renew',name:'自動續約／提前通知',level:'注意',terms:['自動續約','自動展延','未於','續約','提前通知'],question:'續約日期、取消期限與取消方式是否清楚？'},
    {id:'fee',name:'費用／違約金',level:'注意',terms:['違約金','手續費','額外費用','滯納金','扣款','罰金'],question:'額外費用、金額與收費條件是否具體？'},
    {id:'cancel',name:'退費／終止契約',level:'注意',terms:['不予退費','不得退費','不得解約','不可退款','提前終止','解約','退費'],question:'是否列明取消、終止及退款條件？'},
    {id:'change',name:'單方面變更',level:'重點確認',terms:['單方面','逕行','不另通知','保留變更','得隨時修改'],question:'變更前是否會通知當事人，能否選擇退出？'},
    {id:'privacy',name:'個資蒐集／第三方提供',level:'重點確認',terms:['個人資料','個資','第三方','提供予','共享資料','資料蒐集'],question:'資料用途、保留期間及提供對象是否明確？'},
    {id:'liability',name:'免責／責任限制',level:'重點確認',terms:['概不負責','免除責任','不負任何','自行承擔','免責'],question:'責任範圍是否清楚，是否需要專業人員進一步確認？'},
  ];
  const normalized = s => String(s||'').normalize('NFKC');
  function redact(input){
    let text=normalized(input);
    const counts=Object.fromEntries(rules.map(r=>[r.id,0]));
    for(const r of rules){
      text=text.replace(r.pattern,(...args)=>{
        const marker=(r.keep?args[r.keep]:'')+'【'+r.label+'已遮蔽】';
        // 已完全遮蔽的欄位不是新的個資命中；其他內容仍依原規則處理。
        if(r.keep&&args[0]===marker)return marker;
        counts[r.id]++;
        return marker;
      });
    }
    return {text,counts,total:Object.values(counts).reduce((a,b)=>a+b,0)};
  }
  function analyze(input){
    const text=normalized(input);
    return riskRules.map(r=>({...r,matches:r.terms.filter(t=>text.includes(t))})).filter(r=>r.matches.length);
  }
  const enc=new TextEncoder(), dec=new TextDecoder('utf-8',{fatal:true});
  const ITER=600000, MAX=120000;
  const b64 = u => {
    let s=''; for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode(...u.subarray(i,i+8192));
    return btoa(s);
  };
  const unb64 = s => {
    if(typeof s!=='string'||s.length>400000||!/^[A-Za-z0-9+/]*={0,2}$/.test(s)) throw Error('無效的加密檔案');
    return Uint8Array.from(atob(s), c=>c.charCodeAt(0));
  };
  function assertCrypto(){if(!globalThis.crypto?.subtle)throw Error('瀏覽器未提供 Web Crypto。請改用 HTTPS 網頁或 localhost。');}
  async function key(password,salt){
    assertCrypto();
    const p=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITER,hash:'SHA-256'},p,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  const aad=enc.encode('contract-master-2:v1:pbkdf2-sha256-600000:aes-gcm-256');
  function validateEnvelope(e){
    if(!e||e.version!==1||e.kdf!=='PBKDF2-SHA256'||e.iterations!==ITER||e.cipher!=='AES-256-GCM')throw Error('不支援的加密檔案版本');
    const salt=unb64(e.salt),iv=unb64(e.iv),data=unb64(e.data);
    if(salt.length!==16||iv.length!==12||data.length<17||data.length>MAX+16)throw Error('加密檔案長度不符');
    return {salt,iv,data};
  }
  async function encrypt(text,password){
    assertCrypto();
    if(typeof password!=='string'||Array.from(password).length<12||password.length>256)throw Error('請設定至少12字元的長密碼（最多256字元）');
    const bytes=enc.encode(String(text));
    if(!bytes.length||bytes.length>MAX)throw Error('文字內容為空或過長');
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
    const k=await key(password,salt);
    const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},k,bytes));
    return {version:1,kdf:'PBKDF2-SHA256',iterations:ITER,cipher:'AES-256-GCM',salt:b64(salt),iv:b64(iv),data:b64(cipher)};
  }
  async function decrypt(e,password){
    const {salt,iv,data}=validateEnvelope(e);
    try{
      const k=await key(String(password),salt);
      return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:aad,tagLength:128},k,data));
    }catch(_){throw Error('無法解鎖：密碼錯誤、檔案損毀或不相容。')}
  }
  const sample='【虛構測試合約】\n姓名：陳測試\n身分證字號：A123456780\n手機：0912-000-000\n電子郵件：student@example.invalid\n地址：測試市範例路99號\n生日：2008/01/01\n銀行帳號：123-456-789012\n\n第一條：會籍到期前30日未通知取消，將自動續約一年。\n第二條：提前解約需支付違約金500元。\n第三條：業者得單方面修改服務內容，不另通知。\n第四條：個人資料可能提供予第三方。\n第五條：退費程序及期限以書面說明為準。';
  const api={rules,riskRules,redact,analyze,encrypt,decrypt,validateEnvelope,sample};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.ContractCore=api;
})(globalThis);
