import { test, expect } from "@playwright/test";

const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" }).first();
const follow = (page, name) => page.getByRole("link", { name, exact: true }).first().click();
const main = page => page.locator("main");
async function openPage(page, path) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  // The theme switch is client-only. SSR buttons are visible before hydration.
  await page.locator("header button[aria-pressed]").first().waitFor({ state: "attached" });
}

async function login(page, target = "/account") {
  await openPage(page, "/login?redirect=" + target);
  await button(page, "登入").click();
  await expect(page).toHaveURL(new RegExp(target + "$"));
}
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(12_000);
  if (!process.env.E2E_LIVE) {
    await page.route("https://fakestoreapi.com/**", route => route.fulfill({
      contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    }));
  }
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (/hydration.*mismatch/i.test(message.text())) errors.push(message.text());
  });
  page.runtimeErrors = errors;
});
test.afterEach(async ({ page }) => {
  expect(page.runtimeErrors).toEqual([]);
});

test("catalog: stable filters, search, reset, sorting and cached detail", async ({ page }) => {
  await openPage(page, "/cart");
  const gate = Promise.withResolvers();
  await page.route("**/api/catalog", async route => { await gate.promise; await route.continue(); });
  await follow(page, "選購商品");
  const input = page.getByRole("searchbox");
  try {
    await expect(main(page).locator('[aria-busy=true]')).toBeVisible();
    await expect(input).toBeVisible();
    await input.fill("no-match-999");
  } finally { gate.resolve(); }
  await button(page, "清除篩選").click();
  await page.getByLabel("排序方式").selectOption({ label: "價格由高到低" });
  await expect(page).toHaveURL(/sort=desc/);
  await input.fill("Fjallraven");
  const calls = [];
  page.on("request", req => { if (/\/api\/(catalog|products\/1)$/.test(req.url())) calls.push(req.url()); });
  await main(page).getByRole("link", { name: /Fjallraven/ }).last().click();
  await expect(button(page, "加入購物車")).toBeVisible();
  await follow(page, "返回商品列表");
  await expect(input).toBeVisible();
  expect(calls).toEqual([]);
});

test("member retry, cache reuse and logout invalidation", async ({ page }) => {
  await login(page);
  let hits = 0;
  await page.route("**/api/playground/users", route => ++hits === 1
    ? route.fulfill({ status: 502, json: {} }) : route.continue());
  await follow(page, "會員列表");
  await button(page, "重新載入").click();
  await page.getByRole("searchbox").fill("mor_2314");
  await expect(page.locator('[aria-labelledby="user-list-heading"] ul')).toContainText("mor_2314");
  await follow(page, "我的帳號");
  await follow(page, "會員列表");
  await expect(page.locator('[aria-labelledby="user-list-heading"] ul')).toContainText("mor_2314");
  expect(hits).toBe(2);
  await follow(page, "我的帳號");
  await button(page, "登出帳號").click();
  await follow(page, "會員登入");
  await button(page, "登入").click();
  await expect(button(page, "登出帳號")).toBeVisible();
  await follow(page, "會員列表");
  await expect(page.locator('[aria-labelledby="user-list-heading"] ul')).toContainText("mor_2314");
  expect(hits).toBe(3);
});

test("quantity floor, explicit removal, guest redirect, receipt and logout", async ({ page }) => {
  await openPage(page, "/product/1");
  await button(page, "加入購物車").click();
  await follow(page, "購物車 1");
  const minus = button(page, /^減少/);
  await expect(minus).toBeDisabled();
  await button(page, /^增加/).click();
  await expect(main(page)).toContainText("219.90");
  await minus.click();
  await expect(minus).toBeDisabled();
  await button(page, /^移除/).click();
  await expect(main(page)).toContainText("購物車是空的");
  await openPage(page, "/product/1");
  await button(page, "加入購物車").click();
  await follow(page, "購物車 1");
  await expect(button(page, "示範結帳")).toBeVisible();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("header button[aria-pressed]").first().waitFor({ state: "attached" });
  await button(page, "示範結帳").click();
  await expect(page).toHaveURL(/login.*redirect/);
  await button(page, "登入").click();
  await button(page, "示範結帳").click();
  await expect(main(page)).toContainText("示範結帳收據");
  const id = await main(page).getByText(/^#demo_/).innerText();
  await follow(page, "我的帳號");
  await expect(main(page)).toContainText(id);
  await expect(main(page)).toContainText("109.95");
  await button(page, "登出帳號").click();
  await expect(page.getByRole("link", { name: "會員登入" }).first()).toBeVisible();
});

test("mobile menu, Escape, theme and language", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page, "/");
  await button(page, "選單").click();
  await expect(page.locator("body")).toHaveCSS("overflow-y", "hidden");
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).not.toHaveCSS("overflow-y", "hidden");
  await button(page, "選單").click();
  await page.getByRole("dialog").getByRole("button", { name: /^EN/ }).click();
  await expect(page).toHaveURL(/\/en\/?$/);
  await page.setViewportSize({ width: 1280, height: 850 });
  const theme = page.getByLabel("Dark mode").first();
  await theme.click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await theme.click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
});

test("localized validation and demo product creation", async ({ page }) => {
  await openPage(page, "/login?redirect=/products/new");
  const username = page.locator("input[autocomplete=username]");
  const name = await username.inputValue();
  await username.fill("   ");
  await button(page, "登入").click();
  await expect(username).toBeFocused();
  await expect(username).toHaveAttribute("aria-invalid", "true");
  await username.fill(name);
  await button(page, "登入").click();
  await button(page, "送出建立").click();
  await expect(page.getByLabel("商品名稱")).toBeFocused();
  await page.getByLabel("商品名稱").fill("Demo Cable");
  await page.getByLabel("價格 (USD)").fill("-1");
  await button(page, "送出建立").click();
  await expect(main(page)).toContainText("數值範圍");
  await page.getByLabel("價格 (USD)").fill("14.95");
  await page.getByLabel("商品描述").fill("USB cable");
  await page.getByLabel("圖片網址").fill("ftp://example.com/file");
  await button(page, "送出建立").click();
  await expect(main(page)).toContainText("完整網址");
  await page.getByLabel("圖片網址").fill("https://example.com/cable.png");
  await page.getByLabel("商品分類").selectOption({ index: 1 });
  await button(page, "送出建立").click();
  await expect(page.getByText(/Demo Cable 已成功發佈/)).toBeVisible();
});

test("API tabs, keyboard navigation, JSON errors and partial responses", async ({ page }) => {
  await openPage(page, "/api");
  await button(page, "取得資料").click();
  await expect(main(page)).toContainText("請填寫");
  const tabs = page.getByRole("tab");
  await tabs.first().press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await tabs.nth(1).press("End");
  await expect(tabs.last()).toBeFocused();
  const panel = page.getByRole("tabpanel");
  await button(page, "建立資料").click();
  await expect(panel).toContainText(/會員 #\d+ 建立成功/);
  const update = panel.locator("form").filter({ hasText: "送出更新" });
  await update.getByLabel("會員編號").fill("1");
  await update.getByLabel("方法").selectOption("PATCH");
  const json = update.getByLabel("JSON 內容");
  await json.fill("{");
  await button(page, "送出更新").click();
  await expect(panel).toContainText("無法解析");
  await json.fill('{"phone":"02-8888888"}');
  await button(page, "送出更新").click();
  await expect(panel).toContainText("會員 #1 更新成功");
});

test("toast stays paused while focus or pointer remains inside", async ({ page }) => {
  await openPage(page, "/product/1");
  await page.clock.install();
  await button(page, "加入購物車").click();
  const dismiss = button(page, "關閉提示");
  await dismiss.hover();
  await dismiss.focus();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(30000);
  await expect(dismiss).toBeVisible();
  await dismiss.hover();
  await button(page, "加入購物車").focus();
  await page.clock.fastForward(30000);
  await expect(dismiss).toBeVisible();
  await page.mouse.move(0, 0);
  await page.clock.fastForward(30000);
  await expect(dismiss).toBeHidden();
});

test("product query and demo cart CRUD", async ({ page }) => {
  await openPage(page, "/api");
  const panel = page.getByRole("tabpanel");
  await button(page, "送出請求").click();
  await expect(panel).toContainText(/共取得 [0-9]+ 項商品/);
  await page.getByRole("tab").nth(1).click();
  await button(page, "送出請求").click();
  await expect(panel).toContainText(/共取得 [0-9]+ 筆購物車資料/);
  await button(page, "建立資料").click();
  await expect(panel).toContainText(/購物車 #[0-9]+ 建立成功/);
  for (const [action, result] of [["送出更新", "更新成功"], ["執行刪除", "已刪除"]]) {
    const form = panel.locator("form").filter({ hasText: action });
    await form.getByLabel("購物車編號").fill("1");
    await button(page, action).click();
    await expect(panel).toContainText("購物車 #1 " + result);
  }
});
