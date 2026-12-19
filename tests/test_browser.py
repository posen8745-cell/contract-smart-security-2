"""Optional Chromium UI checks; requires playwright and chromium."""
from pathlib import Path
import json, tempfile, threading, http.server, functools, os
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
tmp=Path(tempfile.mkdtemp())
handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT))
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/index.html'
checks=[]
def record(name): checks.append(name)
with sync_playwright() as p:
 browser=p.chromium.launch(**({'executable_path':os.environ['CHROMIUM_PATH']} if os.getenv('CHROMIUM_PATH') else {}))
 context=browser.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
 page=context.new_page();errors=[];requests=[]
 page.on('pageerror',lambda error:errors.append(str(error)))
 page.on('request',lambda request:requests.append(request.url))
 page.goto(url)
 assert page.locator('#count').inner_text()=='—'
 assert page.locator('#result').input_value()==''
 assert '已載入虛構範例' in page.locator('#inputStatus').inner_text()
 page.locator('#run').click()
 page.wait_for_function("document.querySelector('#count').textContent==='7'")
 assert '共命中 7 筆個資' in page.locator('#inputStatus').inner_text()
 assert page.locator('#count').inner_text()=='7'
 assert page.locator('#riskCount').inner_text()=='5'
 assert '0912-000-000' not in page.locator('#result').input_value()
 assert page.locator('#copyText').is_disabled()
 record('首頁等待手動執行；7筆遮蔽、5類條款提示；未核對無法匯出')
 page.locator('#scanRaw').click();assert page.locator('#labRawCount').inner_text()=='7'
 page.locator('#scanMasked').click();assert page.locator('#labMaskedCount').inner_text()=='0'
 page.locator('#scanMiss').click();assert '漏判' in page.locator('#labMissStatus').inner_text()
 page.locator('#labEncrypt').click()
 page.wait_for_function("document.querySelector('#labCipherState').textContent==='原始加密封包'")
 original=json.loads(page.locator('#labCipher').input_value())
 page.locator('#labCorrect').click();page.locator('#labDecrypt').click()
 page.wait_for_function("document.querySelector('#labCryptoStatus').textContent.includes('解密成功')")
 assert '自動續約' in page.locator('#labPlain').inner_text()
 page.locator('#labWrong').click();page.locator('#labDecrypt').click()
 page.wait_for_function("document.querySelector('#labCryptoStatus').textContent.includes('解密拒絕')")
 assert not page.locator('#labPlain').is_visible()
 page.locator('#labTamper').click();assert json.loads(page.locator('#labCipher').input_value())['data']!=original['data']
 page.locator('#labCorrect').click();page.locator('#labDecrypt').click()
 page.wait_for_function("document.querySelector('#labCryptoStatus').textContent.includes('解密拒絕')")
 page.locator('#labRestore').click();assert json.loads(page.locator('#labCipher').input_value())==original
 record('互動實驗：原始與遮蔽掃描、漏判、加密、正確／錯誤密碼及竄改拒絕')

 page.screenshot(path=str(ROOT/'tests/desktop.png'),full_page=True)
 page.locator('#confirmed').check()
 page.locator('#password').fill('test-passphrase-2026')
 page.locator('#password2').fill('test-passphrase-2026')
 page.locator('#saveVault').click()
 page.wait_for_function("document.querySelector('#vaultState').textContent.includes('有加密')")
 saved=page.evaluate("localStorage.getItem('contract-master-2-v1-vault')")
 assert saved and '陳測試' not in saved and '自動續約' not in saved and 'test-passphrase' not in saved
 record('本機儲存僅加密封裝，不含測試原文、遮蔽文字或密碼')
 page.locator('#unlockPassword').fill('wrong-passphrase')
 page.locator('#unlockVault').click()
 page.wait_for_function("document.querySelector('#vaultStatus').textContent.includes('無法解鎖')")
 record('錯誤密碼拒絕')
 page.locator('#unlockPassword').fill('test-passphrase-2026')
 page.locator('#unlockVault').click()
 page.wait_for_function("document.querySelector('#vaultStatus').textContent.includes('解鎖成功')")
 assert '自動續約' in page.locator('#result').input_value()
 record('正確密碼還原')
 with page.expect_download() as info: page.locator('#downloadVault').click()
 dl=info.value; exported=tmp/'vault.json';dl.save_as(exported);assert json.loads(exported.read_text())['cipher']=='AES-256-GCM'
 record('加密 JSON 下載')
 page.on('dialog',lambda d:d.accept())
 page.locator('#deleteVault').click()
 assert page.evaluate("localStorage.getItem('contract-master-2-v1-vault')") is None
 page.locator('#importVault').set_input_files(str(exported))
 page.wait_for_function("document.querySelector('#vaultStatus').textContent.includes('加密檔已載入')")
 assert page.evaluate("localStorage.getItem('contract-master-2-v1-vault')") is None
 page.locator('#unlockPassword').fill('test-passphrase-2026')
 page.locator('#unlockVault').click()
 page.wait_for_function("document.querySelector('#vaultStatus').textContent.includes('解鎖成功')")
 record('刪除、匯入和重新解鎖；匯入不自動儲存')
 page.locator('#source').fill('手機：0912-000-000')
 assert page.locator('#result').input_value()=='' and page.locator('#copyText').is_disabled()
 page.locator('#run').click()
 page.wait_for_function("document.querySelector('#count').textContent==='1'")
 assert page.locator('#count').inner_text()=='1'
 page.locator('#confirmed').check();page.locator('#result').fill('修改結果')
 assert page.locator('#copyText').is_disabled()
 record('原文改動清除舊結果；手動修改必須重新核對')
 test_file=tmp/'sample.txt';test_file.write_text('電子郵件：student@example.invalid')
 page.locator('#txtInput').set_input_files(str(test_file));page.locator('#run').click()
 page.wait_for_function("document.querySelector('#count').textContent==='1'")
 assert page.locator('#count').inner_text()=='1'
 record('TXT 本機匯入')
 page.locator('#showTests').click();page.locator('#runTests').click()
 page.wait_for_function("document.querySelector('#testSummary').textContent.includes('9/9')",timeout=12000)
 record('內建自動功能測試 9/9 通過')
 assert all(r.startswith(url.split('/index.html')[0]) for r in requests),requests
 assert not errors,errors
 record('測試過程無外部網路請求及未捕捉 JS 例外')
 phone=browser.new_page(viewport={'width':390,'height':844},device_scale_factor=1)
 phone.goto(url);phone.screenshot(path=str(ROOT/'tests/mobile.png'),full_page=True)
 assert phone.evaluate('document.documentElement.scrollWidth <= innerWidth')
 record('390px 手機介面無水平溢出')
 filepage=browser.new_page();filepage.goto((ROOT/'index.html').as_uri())
 filepage.locator('#run').click()
 filepage.wait_for_function("document.querySelector('#count').textContent==='7'")
 assert filepage.locator('#count').inner_text()=='7'
 record('離線 file:// 開啟與個資遮蔽功能')
 browser.close()
(ROOT/'tests/results-browser.json').write_text(json.dumps({'checks':checks,'status':'passed','browser':'Chromium','note':'僅此測試環境，不代表全面資安審核'},ensure_ascii=False,indent=2))
print('PASS:',len(checks),'browser checks')
server.shutdown()
