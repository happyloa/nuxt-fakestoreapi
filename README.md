# Storefront Lab

以 [Fake Store API](https://fakestoreapi.com/) 為資料來源的 Nuxt 4 示範商店：商品瀏覽、購物車、示範登入與結帳、API 操作台，支援繁中／英文與深色模式。資料皆為公開假資料，不會付款或出貨。

線上版：<https://nuxt-fakestoreapi.worksbyaaron.com>

## 開發

需要 Node.js `^22.22.3`、`^24.15.0` 或 `>=26`（`.node-version` 固定 `24.24.0`），以及 npm `12.2.1` 以上（原生補丁功能需要）。版本不符時 `engine-strict` 會擋下安裝。

```bash
npm install -g npm@12.2.3
npm ci
npm run dev
```

Windows 若升級後 `npm --version` 沒變，改用：`npm.cmd install --global npm@12.2.3 --prefix (Split-Path (Get-Command node.exe).Source)`

## 指令

| 指令 | 用途 |
| --- | --- |
| `npm test` | 離線測試 |
| `npm run verify` | typecheck + 測試 + 安全稽核 |
| `npm run test:e2e` | 用假上游跑 Playwright；要先 `npm run build`，沒裝 Playwright 瀏覽器可設 `E2E_CHANNEL=chrome` |
| `npm run build` / `npm start` | Node 建置與啟動（`start` 會設定 `NODE_ENV=production`） |
| `npm run build:cloudflare` | 先跑測試，再輸出 Cloudflare Pages 的 `dist` |

## 環境變數

本機可複製 `.env.example` 為 `.env`；Node 正式產物不讀 `.env`，需由執行環境提供。

| 變數 | 用途 |
| --- | --- |
| `NUXT_PUBLIC_I18N_BASE_URL` | 公開網址（canonical、hreflang、分享圖） |
| `NUXT_FAKE_STORE_API_BASE` | 上游 API，預設 `https://fakestoreapi.com` |
| `NUXT_SESSION_PASSWORD` | Session 加密金鑰，至少 32 字元，所有執行個體相同 |

## 部署

Cloudflare Pages 從 `main` 自動部署：build command `npm run build:cloudflare`、output `dist`。production／preview 都要開啟 `nodejs_compat` 並設定 `NUXT_SESSION_PASSWORD`；未設定時登入只在單一執行個體有效。

## 動畫

- GSAP 與 Lenis 集中在 `app/motion/engine.ts`，頁面可互動後才下載；p5 只在 `app/motion/halftone.ts`，只有首頁、只有桌機會載入。不要在其他檔案直接 import 這三個套件，否則會被打包進主程式。
- 元件用 `v-reveal`（捲到時進場）、`useGsap()`（元件內動畫，卸載時自動還原）、`scrollPageTo()`（平滑捲動）；大標題的 `RiseText` 是純 CSS。
- 系統設為「減少動態」時，三個套件都不會下載，內容直接顯示。
- p5 會在載入時向外部 CDN 抓翻譯檔，`config/p5-offline.ts` 在建置時移除；p5 改版若對不上，建置會直接失敗並提示。
- 三個套件的授權聲明放在 `public/licenses/`；p5 是 LGPL-2.1，更新版本時一併確認。

## 限制

- 結帳只在本站回傳收據，不會建立真實訂單。
- Session 是加密 cookie，有效 7 天；登出只清除瀏覽器上的 cookie。
- 購物車存在瀏覽器，最多 50 項、每項 99 件。
- 登入、API 與結帳需要伺服器，沒有純靜態版本。

## 維護

- 刻意保留的主版本：`h3` 1（Nitro 2 需要）、`typescript` 6（`vue-tsc` 需要 `typescript/lib/tsc`）、`@types/node` 24（對應執行環境）。
- `overrides` 中的 `minimatch`、`node-forge`，以及 `@mapbox/node-pre-gyp` 的 `tar`：上層套件的版本範圍含已知漏洞，需保留。
- 更新套件用 `npm update --save --min-release-age=3`，避開剛發布、還沒人驗證過的版本。
- 上游未修的漏洞可用 npm 原生補丁處理：補丁放在 `patches/`，並在 `package.json` 的 `patchedDependencies` 與 `scripts/security-patches.json` 登記版本、advisory 和檔案雜湊，`npm run audit:security` 會檢查補丁是否完整。目前沒有補丁。
- esbuild 安裝腳本採版本白名單，CI 以 `npm ci --strict-allow-scripts` 擋下未核准的安裝腳本；升級後執行 `npm install-scripts approve esbuild` 與 `npm install-scripts prune`。
- 設計變數（顏色、字距、`meta` 小字）集中在 `app/assets/css/tailwind.css`。
