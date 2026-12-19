# 契約智多星 2.0｜個人資安延伸專題

張博程・基隆私立二信高中普通科數理班  
研究原型（2026 年 12 月）・AI 輔助開發

本專題延伸第六屆中學生黑客松團隊作品《契約智多星》的合約閱讀主題，改以個資保護為核心，完成一個獨立的概念驗證版本。不是將原團隊程式碼改版，也沒有變更原團隊作品或競賽獎項。

**只使用虛構資料。不是法律審查、真實個資處理工具或資安認證產品。**

## 開始使用

1. 解壓縮後，以近年版本的瀏覽器開啟根目錄的 `index.html`；預填虛構合約範例，等待使用者手動執行遮蔽。
2. 點擊「執行個資遮蔽」，等候處理回饋及命中筆數，核對遮蔽後文字；勾選人工核對才可複製或加密。
3. 查看合約風險初篩，辨識需進一步確認的條款。
4. 輸入至少 12 字元的測試密碼，儲存加密紀錄；可下載 JSON、匯入後解鎖。請不要使用自己的真實密碼。
5. 展開「資安驗證實驗」，執行 9 項測試。

加密依賴瀏覽器 Web Crypto API，需要 HTTPS 或支援安全內容的本機環境。若離線直接開啟時瀏覽器不支援，可用 Python 啟動本機伺服器：`python -m http.server 8000`，開啟 `http://localhost:8000`。

## 資安實作實驗室（互動操作）
- 模擬分享前掃描原始合約與遮蔽版本，實際比較個資規則命中數。實作時發現已遮蔽地址會被原規則重複計數，已修正完整遮蔽標記的再掃描誤計，並加入回歸測試。
- 檢查無姓名標籤的虛構句子，觀察漏判，理解自動遮蔽的限制。
- 使用實際 Web Crypto 建立封包、觀察 salt / IV / 密文、用正確與錯誤密碼解密。
- 手動將密文的 Base64 第一個字元改動，再用正確密碼驗證，觀察 AES-GCM 拒絕竄改封包；可還原並重試。
- 實際結果顯示於操作紀錄。實驗僅用固定虛構資料，紀錄存在頁面記憶體、不影響保險箱或外部服務。學生仍需親自操作並記錄觀察。

## 系統流程

虛構合約文字 → Unicode 正規化 → 個資規則比對與替換 → 人工複核 → 字詞風險前篩／選擇性手動匯出／本機加密

- 八類個資規則：身分證字號、手機、電子郵件、出生日期、金融帳號、姓名、住址、市話。
- 條款提示依字詞比對，非 AI 模型判斷。未整合外部 AI API；可複製已核對的文字與分析提示，由使用者自行決定是否在其他工具使用。
- 照片只在瀏覽器預覽；須手動轉錄，未完成 OCR。
- Web Crypto API：PBKDF2-SHA256（600,000 次、16 bytes 隨機 salt），AES-256-GCM（12 bytes 隨機 IV）。localStorage 只保存加密封裝，不儲存原合約、明文或密碼。原始文字及解鎖後內容在頁面執行期間仍可被瀏覽器讀取。
- 不可防範裝置受控、惡意瀏覽器擴充套件、頁面遭竄改、弱密碼或人工複核遺漏等風險。

## 程式與測試

| 檔案 | 用途 |
|---|---|
| index.html | 一個檔案即可操作的網頁 |
| src/ui.html | 介面範本 |
| src/core.js | 遮蔽、條款提示與加密核心 |
| src/app.js | 介面及儲存流程 |
| src/privacy.py | Python 個資規則練習及 CLI |
| tests/cases.json | 17 組合成資料與預期結果 |
| tests/test_core.js | JS 自動驗證 |
| tests/test_privacy.py | Python 自動驗證 |
| tests/results-js.json | JS 實際測試結果 |
| docs/資安測試與自主學習報告.md | 研究動機、實驗結果、限制與驗收清單 |

在專題根目錄執行：

```sh
python tests/test_privacy.py
node tests/test_core.js
```

若有安裝 Playwright 與 Chromium，可另行執行 `python tests/test_browser.py` 做額外 UI 自動化測試。本次環境未能啟動該套 Chromium，所以不列為已通過；另於受管瀏覽器開啟頁面，已確認內建測試顯示 9/9。

更新原始碼時，將 core.js 和 app.js 重新嵌入範本：

```sh
python build.py
```

## 放上 GitHub Pages

新建獨立 repository（例如 contract-master-2），將本資料夾內檔案上傳到 main 分支根目錄。到 Settings → Pages，在 Build and deployment 選擇 Deploy from a branch、main 和 /(root)。此分享頁面不要放真實合約或密碼，也不要覆蓋原團隊專案。 

## 來源及貢獻

原始競賽資料僅作為歷史背景：
- [初始提案](https://posen8745-cell.github.io/posen-learning-portfolio/batch-3/evidence/hackathon-initial-proposal.pdf)
- [參與紀錄](https://posen8745-cell.github.io/posen-learning-portfolio/batch-3/evidence/hackathon-personal-story.pdf)

本次 2.0 的規劃、程式初版、測資與測試由 AI 協助完成。學生本人尚應實際操作、理解規則、重寫部分 Python 並記錄自己的修改和測試成果，才能據實列入自主學習。新版本不代表原競賽得獎作品，不可將 AI 產出視為本人獨立程式成果。

參考：
- [MDN Web Crypto API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
- [MDN AesGcmParams](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams)
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)（作為 PBKDF2 參數設計參考，非本系統安全背書）
