# 比價島｜個人商品追蹤

## 專案入口與約束

Vinext／Cloudflare Worker。`app/route.ts` 提供 `app/ui.html`；`app/api/` 處理查價路由，`lib/prices.ts` 負責平台解析和篩選，`client/drive-store.js` 與 `client/auth-client.js` 負責 Drive／登入。設定與操作細節見 `README.md`、`docs/operations.md`。

維持手動查價、價格上下限、各平台庫存狀態與舊備份相容。未登入資料存瀏覽器，已登入個人資料存 Google Drive appDataFolder，Drive 權杖留在頁面記憶體。純 UI 任務不調整登入、資料格式或平台查詢。

## 開發方式

- 用繁體中文回覆並回報驗證結果。修改文案時沿用介面既有用語。
- 先讀 `git status --short`、入口及相關程式碼。用 `rg` 定位，只讀與任務有關的檔案，避免掃描產物、第三方程式與大型資源。
- 只修改達成需求所需的檔案與程式碼。沿用現有結構、函式與依賴，避免順手重構或全檔格式化。保留既有功能、介面、圖片、音效及其他資源，除非使用者明確要求調整。
- 優先做最小且能覆蓋改動的驗證。純文件改動檢查 `git diff --cached --check`（暫存後）及檔案清單即可。程式改動先跑相關檢查，再按影響範圍擴大測試。沿用已有結果，除非輸入或環境有變動。回報實跑項目、失敗和未測範圍。
- 保留 `.openai/hosting.json` 的專案身分與設定。發布、變更存取設定及執行正式環境資料操作須有對應的使用者指示。

## 專案驗證

查價解析改動先跑 `node tests-prices.mjs`，再按影響補驗價格邊界、庫存與平台查詢失敗。需要本機驗證時依 README 使用 Node.js 22.13+、`npm run install:ci`、`npm run dev`；建置相關變更跑 `npm run build`。以測試資料驗證匯入、查價或登入流程。
