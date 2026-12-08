# 比價島 Price Island

個人商品追蹤與比價網站，正式網址：
https://price-island-tw-1103.sahua992001.chatgpt.site/

## 目前功能

- 整理 PChome、momo、Yahoo 購物、酷澎與蝦皮的商品報價，依價格列出前十筆。
- 所有使用者都由「更新價格」手動查詢；登入、切換商品、新增商品與儲存條件不會自動查價。
- 比價條件包含商品名稱、包含詞、排除詞與最低／最高價格（含上下限，可單邊留空）。舊目標價沿用為最高價格。
- 活動紀錄依時間由新到舊，只保留最新 50 筆；舊備份仍可匯入。
- 庫存分成有貨、缺貨、未確認。PChome 主商品購買區的「有貨通知我」視為缺貨，缺貨報價可由紅字「缺貨」頁籤查看，不參與前十名。
- PChome、momo、Yahoo 購物讀取公開搜尋結果；酷澎與蝦皮可能限制自動查詢，失敗時可前往搜尋並手動收錄。

## 儲存與登入

首頁不需要 ChatGPT 驗證。未登入資料保存在該網站來源的瀏覽器 localStorage。
使用者以 Google 登入並授權 `drive.appdata` 後，商品、報價與活動保存在各自的 Google Drive 應用程式資料夾，網站不使用 D1 或 R2 儲存這些個人資料。
Drive 存取權杖僅存在頁面記憶體；Firebase ID Token 用於後端驗證查價身分。

Firebase 專案為 `price-island`。`client/firebase-web-config.json` 是公開前端設定，不可放入服務帳戶私鑰、OAuth client secret 或個人存取權杖。

## 本機開發

需要 Node.js >=22.13.0 與 Git。依 Sites skill 執行安裝、預覽、建置及發布流程。

```sh
npm run install:ci
npm run dev
```

正式建置會先執行 `scripts/build-drive-client.mjs`。產物在 `dist/`，不提交產物、依賴、憑證或工具狀態。

## 專案與發布

- Sites 專案：`appgprj_6ae9511061d881919f6f6f875ced1a83`
- 託管設定：`.openai/hosting.json`，維持同一專案及既有 public 存取設定。
- 部署由 Sites source helper 同步 Git、建置及封裝，再使用原生 Sites 發布工具發布。
- 新網址與 Google 外部設定查核紀錄見 [操作與設定](docs/operations.md)。
- 舊 `workers.dev` 是另一份獨立部署，本專案發布不會自動更新它。

舊網址來源的 localStorage 不會隨改網址自動搬移；可在舊網址匯出 JSON，再在新網址匯入。相同 Google 帳號的 Drive 資料仍屬相同應用程式。

## 從 GitHub 部署至 Cloudflare Workers

遷移分支 `migration/cloudflare` 已與獨立的 `price-island-preview` Worker 連接。首次建置成功後，可從 [比價島預覽](https://price-island-preview.price-island-tw-1103.workers.dev/) 開啟。上面的 ChatGPT Sites 網址與發布流程是舊環境記錄。

1. 使用 Node.js 22.13 以上，執行 `npm ci`。
2. 執行 `npm run dev` 進行本機開發，或用 `npm run deploy:dry-run` 檢查建置與部署設定。
3. 將 Cloudflare Workers Builds 連接至此 repo 的遷移分支。使用 `npm run build` 做建置，`npx wrangler deploy` 做部署。先在預覽 Worker 核對功能。
4. 將預覽網域加入既有 Firebase 授權網域，並檢查 Google API 金鑰的 HTTP 參照網址限制。用同一 Google 帳號核對舊 Drive 清單、手動查價和訪客流程，再決定正式切換。

本分支沿用 Firebase 專案與 Drive 應用程式資料格式。舊來源的訪客清單請先匯出 JSON，再至預覽站匯入。
