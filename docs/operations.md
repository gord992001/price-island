# 操作與設定

同步日期：2026-11-04（Asia/Taipei）。

## 正式來源

| 項目 | 值 |
| --- | --- |
| 網站 | https://price-island-tw-1103.sahua992001.chatgpt.site/ |
| Sites 專案 | appgprj_6ae9511061d881919f6f6f875ced1a83 |
| 存取 | public，首頁不要求 ChatGPT 驗證 |
| Firebase 專案 | price-island |
| Firebase authDomain | price-island.firebaseapp.com |
| Drive 權限 | https://www.googleapis.com/auth/drive.appdata |
| D1／R2 綁定 | null／null |

2026-11-04 由 Sites 來源儲存庫同步雲端版本 15（27760ca96a2402bd11d8c8bd1435678b6d06e81d）到本機；保留該版本的完全手動查價行為。本次更新專案說明及設定紀錄，不改動商品清單或使用者 Drive 檔案。

## Google 網址設定查核

以新正式網址作為 Referer 呼叫 Firebase 公開專案設定端點，回應 HTTP 200，且 authorizedDomains 包含 `price-island-tw-1103.sahua992001.chatgpt.site`。本次不需要擴大權限或修改金鑰限制。

這個查核證實新來源可讀取登入所需的公開設定，未取代完整 Google 登入／Drive 授權測試；本次未重新授權個人 Drive。

未來改網址時，需在 Firebase Authentication 授權網域及 Google Cloud API key 的 HTTP 參照網址限制中檢查新來源，保留精確來源限制與既有 API 限制。不要使用任意子網域或取消限制。

## 資料規則

- 所有價格查詢僅由「更新價格」觸發。
- 最低／最高價格皆為含界限，空值代表該方向不設限。
- 活動紀錄保留最新 50 筆；既有 Drive 歷史備份不會因筆數上限而被刪除。
- 各人 Drive 資料、瀏覽器快取與程式原始碼是不同資料；同步原始碼不代表匯入或覆寫個人資料。
- 更換網站來源後，舊來源的瀏覽器資料需由使用者匯出／匯入；Drive 可由同一 Google 帳號連接。

## 備份與安全

可交付備份僅包含受版本控制的原始碼及公開設定；排除 `.git`、`.env*`、工具憑證、node_modules、localStorage、個人 Drive 檔案與建置快取。

先開啟並同步同一 Sites 儲存庫，再修改／封裝／發布，以免用本機舊版本覆蓋雲端。不要將舊 `work/price-island-google` 的獨立 Workers 專案當成目前 Sites 的來源。
