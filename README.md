# Storefront Lab

以 [Fake Store API](https://fakestoreapi.com/) 為資料來源的 Nuxt 4 示範商店：商品、購物車、登入、結帳與 API 操作台，支援繁中／英文與深色模式。不會付款或出貨。

線上版：<https://nuxt-fakestoreapi.worksbyaaron.com>

## 開發

需要 Node.js `24.24.0`（其他可用版本見 `package.json` 的 `engines`）與 npm `12.2.1` 以上。

```bash
npm install -g npm@12.2.3
npm ci
npm run dev
```

Windows 若升級後 `npm --version` 沒變，改用：`npm.cmd install --global npm@12.2.3 --prefix (Split-Path (Get-Command node.exe).Source)`

| 指令 | 用途 |
| --- | --- |
| `npm run verify` | 程式碼檢查、型別檢查、離線測試、安全稽核 |
| `npm run format` | 用 ESLint 與 Prettier 自動修正 |
| `npm run test:e2e` | Playwright，需先 `npm run build`；設 `E2E_CHANNEL=chrome` 可用本機 Chrome，版面測試另需 `playwright install webkit` |
| `npm run build` / `npm start` | Node 建置與啟動 |
| `npm run build:cloudflare` | 測試後輸出 Cloudflare Pages 的 `dist` |

## 環境變數

本機複製 `.env.example` 為 `.env`；正式環境由平台提供，不讀 `.env`。

| 變數 | 用途 |
| --- | --- |
| `NUXT_PUBLIC_I18N_BASE_URL` | 公開網址 |
| `NUXT_FAKE_STORE_API_BASE` | 上游 API，預設 `https://fakestoreapi.com` |
| `NUXT_SESSION_PASSWORD` | Session 加密金鑰，至少 32 字元；未設定時登入只在單一執行個體有效 |

## 部署

Cloudflare Pages 從 `main` 自動部署：build command `npm run build:cloudflare`，output `dist`。production 與 preview 都要開啟 `nodejs_compat` 並設定 `NUXT_SESSION_PASSWORD`。沒有純靜態版本。

## 動畫

- GSAP、Lenis、p5 只能在 `app/motion/` 裡 import，否則會被打包進主程式。元件改用 `v-reveal`、`useGsap()`、`scrollPageTo()`。
- 三者都在頁面可互動後才下載，「減少動態」時不下載；p5 只用在桌機首頁。
- `config/p5-offline.ts` 移除 p5 對外部 CDN 的請求；p5 改版對不上時建置會失敗。
- 授權聲明在 `public/licenses/`。

## 維護

- 更新套件：`npm update --save --min-release-age=3`，避開剛發布的版本。
- 不要升主版本：`h3` 1（Nitro 2）、`typescript` 6（`vue-tsc`）、`@types/node` 24（執行環境）。
- 不要移除 `overrides` 的 `minimatch`、`node-forge`、`tar`：上層套件的版本範圍含已知漏洞。
- CI 會擋下未核准的安裝腳本；升級 esbuild 後執行 `npm install-scripts approve esbuild` 與 `npm install-scripts prune`。
- 上游未修的漏洞可放補丁到 `patches/`，並登記在 `package.json` 的 `patchedDependencies` 與 `scripts/security-patches.json`。
