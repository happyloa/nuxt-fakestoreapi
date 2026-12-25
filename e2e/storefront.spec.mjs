import { get } from "node:http";
import { test, expect } from "@playwright/test";

const button = (page, name) =>
  page.getByRole("button", { name, exact: typeof name === "string" }).first();
const follow = (page, name) => page.getByRole("link", { name, exact: true }).first().click();
const main = (page) => page.locator("main");
async function openPage(page, path) {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  // The theme switch is client-only. SSR buttons are visible before hydration.
  await page.locator("header button[aria-pressed]").first().waitFor({ state: "attached" });
}

async function login(page, target = "/account") {
  await openPage(page, "/login?redirect=" + target);
  await button(page, "登入").click();
  // The login URL also ends with the target (?redirect=...), so compare the path.
  await expect(page).toHaveURL((url) => url.pathname === target);
}
// Holds page changes open, as a slow download would, until window.arrived().
const holdNextPage = (page) =>
  page.evaluate(() => {
    const { $router } = document.querySelector("#__nuxt").__vue_app__.config.globalProperties;
    const stop = $router.beforeResolve(() => new Promise((resolve) => (window.arrive = resolve)));
    window.arrived = () => (stop(), window.arrive());
  });
const motionReady = (page) => expect(page.locator("html")).toHaveClass(/lenis/);
test.beforeEach(async ({ page }) => {
  page.setDefaultTimeout(12_000);
  await page.route("https://fakestoreapi.com/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg"/>',
    }),
  );
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (/hydration.*mismatch|Content Security Policy/i.test(message.text()))
      errors.push(message.text());
  });
  page.runtimeErrors = errors;
});
test.afterEach(async ({ page }) => {
  expect(page.runtimeErrors).toEqual([]);
});

test("catalog: stable filters, search, reset, sorting and cached detail", async ({ page }) => {
  await openPage(page, "/cart");
  const gate = Promise.withResolvers();
  await page.route("**/api/catalog", async (route) => {
    await gate.promise;
    await route.continue();
  });
  await follow(page, "選購商品");
  const input = page.getByRole("searchbox");
  try {
    await expect(main(page).locator("[aria-busy=true]")).toBeVisible();
    await expect(input).toBeVisible();
    await input.fill("no-match-999");
  } finally {
    gate.resolve();
  }
  await button(page, "清除篩選").click();
  await page.getByLabel("排序方式").selectOption({ label: "價格由高到低" });
  await expect(page).toHaveURL(/sort=desc/);
  await input.fill("Fjallraven");
  const calls = [];
  page.on("request", (req) => {
    if (/\/api\/(catalog|products\/1)$/.test(req.url())) calls.push(req.url());
  });
  await main(page)
    .getByRole("link", { name: /Fjallraven/ })
    .last()
    .click();
  await expect(button(page, "加入購物車")).toBeVisible();
  await follow(page, "返回商品列表");
  await expect(input).toBeVisible();
  expect(calls).toEqual([]);
});

test("member retry, cache reuse and logout invalidation", async ({ page }) => {
  await login(page);
  let hits = 0;
  await page.route("**/api/playground/users", (route) =>
    ++hits === 1 ? route.fulfill({ status: 502, json: {} }) : route.continue(),
  );
  await follow(page, "會員列表");
  await button(page, "重新載入").click();
  await page.getByRole("searchbox").fill("mor_2314");
  await expect(page.locator('[aria-labelledby="user-list-heading"] ul')).toContainText("mor_2314");
  await page.getByRole("searchbox").fill("David Morrison ");
  await expect(page.locator('[aria-labelledby="user-list-heading"] ul')).toContainText("mor_2314");
  await follow(page, "我的帳號");
  await expect(button(page, "登出帳號")).toBeVisible();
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
  await minus.press("Enter");
  await expect(minus).toBeDisabled();
  await expect(minus).toBeFocused();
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
  await expect(button(page, "登出帳號").or(button(page, "示範結帳"))).toBeVisible();
  // Signing in replaces the login page, so Back does not bounce the visitor to the cart again.
  await expect(page).toHaveURL(/\/cart$/);
  await page.goBack();
  await page.goBack();
  await expect(page).toHaveURL(/\/product\/1$/);
  await follow(page, "購物車 1");
  await button(page, "示範結帳").click();
  await expect(main(page)).toContainText("示範結帳收據");
  const id = await main(page)
    .getByText(/^#demo_/)
    .innerText();
  await follow(page, "我的帳號");
  await expect(main(page)).toContainText(id);
  await expect(main(page)).toContainText("109.95");
  // By keyboard: the checkout toast covers the button for its first seconds.
  await button(page, "登出帳號").press("Enter");
  await expect(page.getByRole("link", { name: "會員登入" }).first()).toBeVisible();
});

test("mobile menu, Escape, theme and language", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page, "/");
  await motionReady(page);
  await page.waitForLoadState("networkidle");
  await expect(page.locator("canvas")).toHaveCount(0);
  await button(page, "選單").click();
  await expect(page.locator("body")).toHaveCSS("overflow-y", "hidden");
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator("body")).not.toHaveCSS("overflow-y", "hidden");
  await button(page, "選單").click();
  await page.getByRole("dialog").getByRole("button", { name: /^EN/ }).click();
  await expect(page).toHaveURL(/\/en\/?$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en$/);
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
  await expect(main(page).getByText("請填寫")).toBeInViewport();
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
  await expect(page.getByLabel("商品名稱")).toBeFocused();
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
  await expect(panel.locator("textarea[readonly]").last()).toHaveValue(/"phone": "02-8888888"/);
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

  // Repeating an action replaces its message instead of piling up copies.
  for (let i = 0; i < 3; i++) await button(page, "加入購物車").click();
  await page.clock.fastForward(1000);
  await expect(page.getByRole("button", { name: "關閉提示" })).toHaveCount(1);
});

test("product query and demo cart CRUD", async ({ page }) => {
  await openPage(page, "/api");
  const panel = page.getByRole("tabpanel");
  await button(page, "送出請求").click();
  await expect(panel).toContainText(/共取得 [0-9]+ 項商品/);
  // Reaching the response by keyboard starts at its first line.
  const response = panel.getByLabel("回應預覽");
  await button(page, "送出請求").press("Tab");
  await expect(response).toBeFocused();
  expect(await response.evaluate((field) => [field.selectionStart, field.scrollTop])).toEqual([
    0, 0,
  ]);
  await page.getByRole("tab").nth(1).click();
  await button(page, "送出請求").click();
  await expect(panel).toContainText(/共取得 [0-9]+ 筆購物車資料/);
  await button(page, "建立資料").click();
  await expect(panel).toContainText(/購物車 #[0-9]+ 建立成功/);
  for (const [action, result] of [
    ["送出更新", "更新成功"],
    ["執行刪除", "已刪除"],
  ]) {
    const form = panel.locator("form").filter({ hasText: action });
    await form.getByLabel("購物車編號").fill("1");
    await button(page, action).click();
    await expect(panel).toContainText("購物車 #1 " + result);
  }
});

test("a wrong password is reported as such, not as an outage", async ({ page }) => {
  await openPage(page, "/login");
  await page.locator("input[autocomplete=current-password]").fill("wrong");
  await button(page, "登入").click();
  await expect(main(page)).toContainText("請確認帳號與密碼");
});

test("typing while the search is written to the URL loses nothing", async ({ page }) => {
  await openPage(page, "/");
  const input = page.getByRole("searchbox");
  // Type the next letter in the same task as the app's own router.replace,
  // before the resulting route change reaches the filters.
  await page.evaluate(() => {
    const replaceState = history.replaceState;
    history.replaceState = function (...args) {
      replaceState.apply(this, args);
      if (!String(args[2]).includes("q=ba") || window.typedLate) return;
      window.typedLate = true;
      const field = document.querySelector("input[type=search]");
      field.value += "g";
      field.dispatchEvent(new Event("input", { bubbles: true }));
    };
  });
  await input.fill("ba");
  await expect(page).toHaveURL(/q=bag$/);
  await expect(input).toHaveValue("bag");
});

test("carts in two open tabs are kept in step", async ({ page, context }) => {
  await openPage(page, "/product/1");
  const other = await context.newPage();
  await openPage(other, "/cart");
  await expect(main(other)).toContainText("購物車是空的");
  await button(page, "加入購物車").click();
  await expect(main(other)).toContainText("Fjallraven Backpack");
  await button(other, /^增加/).click();
  await expect(page.getByRole("link", { name: "購物車 2", exact: true }).first()).toBeVisible();

  // A tab that is behind must not write the older cart back over the newer one.
  await other.evaluate(() => {
    window.cartWrites = 0;
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (...args) {
      window.cartWrites++;
      return setItem.apply(this, args);
    };
  });
  await button(page, "加入購物車").evaluate(async (add) => {
    for (let i = 0; i < 6; i++) {
      add.click();
      await Promise.resolve();
    }
  });
  for (const tab of [page, other]) {
    await expect(tab.getByRole("link", { name: "購物車 8", exact: true }).first()).toBeVisible();
  }
  expect(await other.evaluate(() => window.cartWrites)).toBe(0);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem("storefront-cart-v1"))[0].quantity),
  ).toBe(8);
});

test("items added in another tab during a checkout stay in the cart", async ({ page, context }) => {
  await login(page, "/product/1");
  await button(page, "加入購物車").click();
  await follow(page, "購物車 1");
  const other = await context.newPage();
  await openPage(other, "/product/2");

  const release = Promise.withResolvers();
  await page.route("**/api/demo/orders", async (route) => {
    await release.promise;
    await route.continue();
  });
  const requested = page.waitForRequest("**/api/demo/orders");
  await button(page, "示範結帳").click();
  await requested;
  await button(other, "加入購物車").click();
  await expect(other.getByRole("link", { name: "購物車 2", exact: true }).first()).toBeVisible();
  release.resolve();

  await expect(main(page)).toContainText("示範結帳收據");
  // The receipt lists what was ordered; the new item is still there to buy.
  await expect(button(page, /^增加/)).toBeVisible();
  for (const tab of [page, other]) {
    await expect(tab.getByRole("link", { name: "購物車 1", exact: true }).first()).toBeVisible();
  }
  expect(
    await other.evaluate(() =>
      JSON.parse(localStorage.getItem("storefront-cart-v1")).map((item) => [
        item.id,
        item.quantity,
      ]),
    ),
  ).toEqual([[2, 1]]);
});

test("signing in and out in one tab carries over to the others", async ({ page, context }) => {
  const account = (tab) => tab.getByRole("link", { name: "我的帳號", exact: true }).first();
  const signIn = (tab) => tab.getByRole("link", { name: "會員登入", exact: true }).first();
  const shopping = await context.newPage();
  const waiting = await context.newPage();
  await openPage(shopping, "/product/1");
  await button(shopping, "加入購物車").click();
  await openPage(waiting, "/login?redirect=/users");
  await login(page);

  // A guest's tab can check out at once; a login page moves on to its target.
  await expect(account(shopping)).toBeVisible();
  await expect(waiting).toHaveURL(/\/users$/);
  await expect(main(waiting)).toContainText("mor_2314");
  await follow(shopping, "購物車 1");
  await button(shopping, "示範結帳").click();
  await expect(main(shopping)).toContainText("示範結帳收據");

  await button(page, "登出帳號").press("Enter");
  await expect(signIn(shopping)).toBeVisible();
  await expect(main(shopping)).not.toContainText("示範結帳收據");
  // Members-only pages ask to sign in again.
  await expect(waiting).toHaveURL(/\/login\?redirect=\/users$/);

  // Another account: the other tabs follow it, and the last order is forgotten.
  await openPage(page, "/login");
  await page.locator("input[autocomplete=username]").fill("johnd");
  await button(page, "登入").click();
  await expect(waiting).toHaveURL(/\/users$/);
  await account(shopping).click();
  await expect(main(shopping)).toContainText("johnd");
  await expect(main(shopping)).toContainText("沒有");

  // A failed check changes nothing.
  await context.route("**/api/auth/me", (route) => route.abort());
  const checked = shopping.waitForEvent("requestfailed");
  await page.evaluate(() => localStorage.setItem("storefront-session-changed", "test"));
  await checked;
  await expect(main(shopping)).toContainText("johnd");
});

test("a tab that is still loading catches up with a sign-out elsewhere", async ({
  page,
  context,
}) => {
  await login(page);
  const loading = await context.newPage();
  const scripts = Promise.withResolvers();
  await loading.route("**/_nuxt/*.js", async (route) => {
    await scripts.promise;
    await route.continue();
  });
  await loading.goto("/account", { waitUntil: "commit" });
  await expect(main(loading)).toContainText("mor_2314");
  await button(page, "登出帳號").press("Enter");
  await expect(page.getByRole("link", { name: "會員登入" }).first()).toBeVisible();
  scripts.resolve();
  await expect(loading).toHaveURL(/\/login\?redirect=\/account$/);
});

test("a sign-out elsewhere during a page change applies to the page being opened", async ({
  page,
  context,
}) => {
  await login(page);
  const moving = await context.newPage();
  for (const [from, link, arrival] of [
    ["/cart", "會員列表", /\/login\?redirect=\/users$/],
    ["/account", "購物車 0", /\/cart$/],
  ]) {
    await openPage(moving, from);
    await moving.waitForLoadState("networkidle");
    await holdNextPage(moving);
    await follow(moving, link);
    await moving.waitForFunction(() => window.arrive);
    const checked = moving.waitForResponse("**/api/auth/me");
    await button(page, "登出帳號").press("Enter");
    await checked;
    await moving.evaluate(() => window.arrived());
    await expect(moving).toHaveURL(arrival);
    await login(page);
  }
});

test("submitting the login before the page is ready keeps the return address", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false, locale: "zh-TW" });
  const page = await context.newPage();
  await page.goto(new URL("/login?redirect=/products/new", test.info().project.use.baseURL).href);
  await button(page, "登入").click();
  await expect(page).toHaveURL((url) => url.searchParams.get("redirect") === "/products/new");
  await context.close();
});

test("an expired session at checkout leaves visitors on the page they moved to", async ({
  page,
}) => {
  await login(page);
  await openPage(page, "/product/1");
  await button(page, "加入購物車").click();
  await follow(page, "購物車 1");
  const release = Promise.withResolvers();
  await page.route("**/api/demo/orders", async (route) => {
    await release.promise;
    await route.fulfill({ status: 401, json: {} });
  });
  await button(page, "示範結帳").click();
  await follow(page, "API 操作台");
  await expect(page.getByRole("tab").first()).toBeVisible();
  release.resolve();
  await expect(page.getByRole("link", { name: "會員登入" }).first()).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/api$/);

  // Members-only pages do ask to sign in again.
  await page.context().clearCookies();
  await login(page);
  await follow(page, "購物車 1");
  const expired = Promise.withResolvers();
  await page.unroute("**/api/demo/orders");
  await page.route("**/api/demo/orders", async (route) => {
    await expired.promise;
    await route.fulfill({ status: 401, json: {} });
  });
  await button(page, "示範結帳").click();
  await follow(page, "會員列表");
  await expect(main(page)).toContainText("mor_2314");
  expired.resolve();
  await expect(page).toHaveURL(/\/login\?redirect=\/users$/);
});

test("signing out twice, or moving on meanwhile, does not trap or pull back the visitor", async ({
  page,
}) => {
  await login(page);
  await openPage(page, "/account");
  await page.waitForLoadState("networkidle");
  const answers = [];
  await page.route("**/api/auth/session", async (route) => {
    if (route.request().method() !== "DELETE") return route.continue();
    await new Promise((resolve) => answers.push(resolve));
    await route.fulfill({ json: { authenticated: false } });
  });
  const logout = button(page, "登出帳號");
  await logout.press("Enter");
  await logout.press("Enter");
  await expect.poll(() => answers.length).toBe(2);
  answers.forEach((answer) => answer());
  await expect(page).toHaveURL(/:\d+\/$/);

  // The answers above were simulated, so the session itself is still there.
  await page.context().clearCookies();
  await login(page);
  await logout.press("Enter");
  await expect.poll(() => answers.length).toBe(3);
  await follow(page, "API 操作台");
  await expect(page.getByRole("tab").first()).toBeVisible();
  answers[2]();
  await expect(page.locator("body > [role=status]")).toContainText("登出");
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/api$/);
});

test("a sign-out answer during a page change does not cancel that change", async ({ page }) => {
  await login(page);
  await openPage(page, "/account");
  await page.waitForLoadState("networkidle");
  const answer = Promise.withResolvers();
  await page.route("**/api/auth/session", async (route) => {
    await answer.promise;
    await route.continue();
  });
  await holdNextPage(page);
  await button(page, "登出帳號").press("Enter");
  await follow(page, "API 操作台");
  await page.waitForFunction(() => window.arrive);
  answer.resolve();
  await expect(page.locator("body > [role=status]")).toContainText("登出");
  await page.evaluate(() => window.arrived());
  await expect(page).toHaveURL(/\/api$/);
});

test("a page restored with Back catches up with other tabs", async ({ page, context }) => {
  await login(page);
  await openPage(page, "/account");
  await page.waitForLoadState("networkidle");
  // Firefox does not replay storage events there, so simulate only the restore.
  await page.evaluate(() =>
    window.addEventListener("storage", (event) => event.stopImmediatePropagation(), true),
  );
  await context.clearCookies();
  await page.evaluate(() => {
    const item = { id: 1, title: "Backpack", price: 10, image: "https://fakestoreapi.com/1.jpg" };
    localStorage.setItem("storefront-cart-v1", JSON.stringify([{ ...item, quantity: 3 }]));
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  });
  await expect(page.getByRole("link", { name: "購物車 3", exact: true })).toBeVisible();
  await expect(page).toHaveURL(/\/login\?redirect=\/account$/);
});

test("Back leaves a members-only page after signing out", async ({ page }) => {
  await login(page);
  await openPage(page, "/cart");
  await page.getByRole("link", { name: "我的帳號" }).first().click();
  await button(page, "登出帳號").press("Enter");
  await expect(page).toHaveURL(/:\d+\/$/);
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/\/login\?redirect=\/account$/);
  await expect(button(page, "登入")).toBeVisible();
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/\/cart$/);

  // A link to such a page still keeps the page it was on.
  await follow(page, "會員列表");
  await expect(page).toHaveURL(/\/login\?redirect=\/users$/);
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/\/cart$/);
});

test("on a slow connection, the page chosen last wins over a login redirect", async ({ page }) => {
  const release = Promise.withResolvers();
  let held = false;
  await page.route("**/_nuxt/*.js", async (route) => {
    const response = await route.fetch();
    const code = await response.text();
    // The small chunk that checks the session before a members-only page.
    if (code.length < 2_000 && code.includes("fetchUser")) {
      held = true;
      await release.promise;
    }
    await route.fulfill({ response });
  });
  await openPage(page, "/cart");
  await follow(page, "會員列表");
  await expect.poll(() => held).toBe(true);
  await follow(page, "API 操作台");
  release.resolve();
  await expect(page.getByRole("tab").first()).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/api$/);
});

test("the Chinese home page keeps its language when another page changed the cookie", async ({
  context,
  page,
}) => {
  await page.route("**/_nuxt/*.js", async (route) => {
    const { origin } = new URL(route.request().url());
    await context.addCookies([{ name: "i18n_redirected", value: "en", url: origin }]);
    await route.continue();
  });
  await openPage(page, "/");
  await expect(page).toHaveURL(/:\d+\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await expect(page.getByRole("link", { name: "購物車 0" })).toHaveAttribute("href", "/cart");
});

test("a footer link moves keyboard focus to the new page", async ({ page }) => {
  await openPage(page, "/cart");
  await page.waitForLoadState("networkidle");
  await page.locator("footer").getByRole("link", { name: "API 操作台" }).press("Enter");
  await expect(page).toHaveURL(/\/api$/);
  await expect(page.locator("#main-content")).toBeFocused();
});

test("the login notice in the cart returns to the cart", async ({ page }) => {
  await openPage(page, "/cart");
  await main(page).getByRole("link", { name: "會員登入" }).click();
  await button(page, "登入").click();
  await expect(page).toHaveURL(/\/cart$/);
});

test("retrying the product form's categories shows progress", async ({ page }) => {
  await login(page);
  let answer = Promise.resolve();
  await page.route("**/api/catalog", async (route) => {
    await answer;
    await route.fulfill({ status: 503, json: {} });
  });
  await follow(page, "建立商品");
  const retry = button(page, "重新載入");
  await expect(retry).toBeVisible();
  const held = Promise.withResolvers();
  answer = held.promise;
  await retry.click();
  await expect(retry).toHaveAttribute("aria-busy", "true");
  held.resolve();
  await expect(retry).not.toHaveAttribute("aria-busy", "true");
  await expect(main(page)).toContainText("載入");
});

test("a half-filled product survives a sign-out in another tab", async ({ page, context }) => {
  await login(page, "/products/new");
  const title = page.getByLabel("商品名稱");
  await title.fill("Half done");
  const other = await context.newPage();
  await openPage(other, "/account");
  await other.waitForLoadState("networkidle");
  await button(other, "登出帳號").press("Enter");
  await expect(page).toHaveURL(/\/login\?redirect=\/products\/new$/);
  await button(page, "登入").click();
  await expect(title).toHaveValue("Half done");

  // Another member starts with an empty form.
  await context.clearCookies();
  await page.evaluate(() =>
    window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
  );
  await expect(page).toHaveURL(/\/login\?redirect=\/products\/new$/);
  await page.locator("input[autocomplete=username]").fill("johnd");
  await button(page, "登入").click();
  await expect(title).toHaveValue("");
});

test("a replaced page change does not leave its language behind", async ({ page }) => {
  await openPage(page, "/cart");
  const language = page.locator("html");
  await button(page, /^EN/).click();
  await expect(language).toHaveAttribute("lang", "en-US");
  await button(page, /^繁中/).click();
  await expect(page).toHaveURL(/:\d+\/cart$/);
  await expect(language).toHaveAttribute("lang", "zh-TW");
  const release = Promise.withResolvers();
  let held = 0;
  await page.route("**/en/messages.json", async (route) => {
    held++;
    await release.promise;
    await route.continue();
  });
  await page.evaluate(() => history.back());
  await expect.poll(() => held).toBe(1);
  await page.evaluate(() => history.back());
  await page.waitForTimeout(200);
  const loaded = page.waitForResponse("**/en/messages.json");
  release.resolve();
  await loaded;
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/:\d+\/cart$/);
  await expect(language).toHaveAttribute("lang", "zh-TW");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("購物車");
});

test("switching language keeps the page that is being opened, and capitals in the address", async ({
  page,
}) => {
  await openPage(page, "/cart");
  await page.waitForLoadState("networkidle");
  await holdNextPage(page);
  await follow(page, "API 操作台");
  await page.waitForFunction(() => window.arrive);
  await page.evaluate(() => (window.arrive = undefined));
  await button(page, /^EN/).click();
  await page.waitForFunction(() => window.arrive);
  await page.evaluate(() => window.arrived());
  await expect(page).toHaveURL(/\/en\/api$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");

  await openPage(page, "/EN/api");
  await follow(page, "Cart 0");
  await expect(page).toHaveURL(/\/en\/cart$/);
  await page.evaluate(() => history.back());
  await expect(page.getByRole("tab").first()).toBeVisible();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/\/EN\/api$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en-US");
});

test("a slow answer does not wipe the next product", async ({ page }) => {
  await login(page, "/products/new");
  await page.getByLabel("商品名稱").fill("First");
  await page.getByLabel("價格").fill("42");
  await page.getByLabel("商品描述").fill("Text");
  await page.getByLabel("圖片").fill("https://example.com/a.png");
  await page.getByRole("combobox").selectOption({ index: 1 });
  const release = Promise.withResolvers();
  await page.route("**/api/playground/products", async (route) => {
    await release.promise;
    await route.continue();
  });
  await button(page, "送出建立").click();
  await follow(page, "購物車 0");
  await follow(page, "建立商品");
  await page.getByLabel("商品名稱").fill("Next");
  release.resolve();
  await expect(page.locator("body > [role=status]")).toContainText("First");
  await expect(page.getByLabel("商品名稱")).toHaveValue("Next");
});

for (const next of ["", "Next"])
  test(`a slow answer does not take the focus from the next product ${next}`, async ({ page }) => {
    await login(page, "/products/new");
    await page.getByLabel("商品名稱").fill("First");
    await page.getByLabel("價格").fill("42");
    await page.getByLabel("圖片").fill("https://example.com/a.png");
    await page.getByRole("combobox").selectOption({ index: 1 });
    const text = page.getByLabel("商品描述");
    await text.fill("Text");
    const release = Promise.withResolvers();
    await page.route("**/api/playground/products", async (route) => {
      await release.promise;
      await route.continue();
    });
    await button(page, "送出建立").click();
    await text.focus();
    if (next) await text.fill(next);
    release.resolve();
    await expect(page.locator("body > [role=status]")).toContainText("First");
    await expect(text).toBeFocused();
    await expect(text).toHaveValue(next);
  });

test("the catalogue link opens a new tab with Ctrl", async ({ context, page }) => {
  await openPage(page, "/");
  const link = page.getByRole("link", { name: "瀏覽全部商品" });
  const opened = context.waitForEvent("page");
  await link.click({ modifiers: ["ControlOrMeta"] });
  await (await opened).close();
  await expect(page.locator("#catalog-heading")).not.toBeFocused();
  await link.click();
  await expect(page.locator("#catalog-heading")).toBeFocused();
});

test("a damaged language cookie does not break the site", async ({ context, page }) => {
  const url = test.info().project.use.baseURL;
  await context.addCookies([{ name: "i18n_redirected", value: "%E0%A4%A", url }]);
  await openPage(page, "/cart");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-TW");
  await expect(main(page)).toContainText("購物車是空的");
});

test("the API console clears old results on a field error and names what it updated", async ({
  page,
}) => {
  await openPage(page, "/en/api");
  const card = (title) =>
    page
      .getByRole("article")
      .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  const query = card("Query products");
  await query.getByLabel("Limit").fill("1");
  await query.getByRole("button").click();
  await expect(query).toContainText("Fetched 1 product.");
  await query.getByLabel("Limit").fill("");
  await query.getByRole("button").click();
  await expect(query).toContainText("Fill in or select");
  await expect(query).not.toContainText("Fetched");
  await expect(query.locator("textarea")).toHaveCount(0);

  const update = card("Update product");
  await update.getByLabel("Product ID").fill("1");
  await update.locator("textarea").fill('{"price": 5}');
  await update.getByRole("button").click();
  await expect(page.locator("body > [role=status]")).toContainText("Product #1 updated.");
});

test("printed pages keep the header, notices and buttons out of the text", async ({ page }) => {
  await openPage(page, "/product/1");
  await button(page, "加入購物車").click();
  await expect(page.locator("body > [role=status] > div")).toBeVisible();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("header").first()).toHaveCSS("position", "static");
  await expect(page.locator("body > [role=status]")).toBeHidden();
});

test("a cancelled login stays put, and a failed language switch keeps the page readable", async ({
  page,
}) => {
  const release = Promise.withResolvers();
  await page.route("**/api/auth/session", async (route) => {
    await release.promise;
    await route.continue();
  });
  await openPage(page, "/login");
  const requested = page.waitForRequest("**/api/auth/session");
  await button(page, "登入").click();
  await requested;
  await follow(page, "API 操作台");
  await expect(page.getByRole("tab").first()).toBeVisible();
  release.resolve();
  await expect(page.getByRole("link", { name: "我的帳號" }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/api$/);

  await page.route("**/_i18n/**", (route) => route.fulfill({ status: 503 }));
  await button(page, /^EN/).click();
  await expect(page.getByText("載入資料失敗，請稍後再試。")).toBeVisible();
  await expect(page).toHaveURL(/\/api$/);
  await page.unroute("**/_i18n/**");
  await button(page, /^EN/).click();
  await expect(page).toHaveURL(/\/en\/api$/);
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeAttached();
});

test("pages announce the translations early and leave unseen photos alone", async ({ request }) => {
  for (const [path, language] of [
    ["/", "zh-TW"],
    ["/en", "en"],
  ]) {
    const html = await (
      await request.get(path, { headers: { "accept-language": language } })
    ).text();
    // Built from an internal constant of the i18n module, which an update could change.
    const messages = html.match(/<link rel="preload" as="fetch" href="([^"]+)"/)?.[1];
    expect(messages).toContain("/messages.json");
    expect(Object.keys(await (await request.get(messages)).json())).toHaveLength(1);
    expect(html).not.toMatch(/<link rel="prefetch"[^>]+\.webp/);
  }
});

test("filters do not scroll the page after the skip link was used", async ({ page }) => {
  await openPage(page, "/");
  await motionReady(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
  const search = page.locator("#catalog input").first();
  await search.focus();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(0);
  await search.fill("bag");
  await expect(page).toHaveURL(/\?q=bag$/);
  await page.waitForTimeout(500);
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(50);
});

test("content reveals on scroll and scrolling survives filters and navigation", async ({
  page,
}) => {
  // Short enough that the only product card starts below the fold.
  await page.setViewportSize({ width: 1280, height: 600 });
  await openPage(page, "/");
  await motionReady(page);
  const card = page.locator("#catalog article").first();
  await expect(card).toHaveCSS("opacity", "0");
  await expect(page.locator("canvas")).toHaveCount(1);
  await expect(page.locator(".halftone")).toHaveCount(0);

  // A category link filters the catalogue and still scrolls down to it.
  await page.getByRole("link", { name: /男裝/ }).first().click();
  await expect(page).toHaveURL(/category=/);
  await expect(page.locator("#catalog")).toBeInViewport();
  await expect
    .poll(() =>
      page.locator("#catalog").evaluate((el) => Math.round(el.getBoundingClientRect().top)),
    )
    .toBe(80);
  await expect(card).toHaveCSS("opacity", "1");
  await expect(card).not.toHaveAttribute("data-reveal");

  // Wheel inertia must not carry over to the next page.
  await page.mouse.move(600, 300);
  await page.mouse.wheel(0, 900);
  await follow(page, "會員登入");
  await expect(page).toHaveURL(/login$/);
  await page.waitForTimeout(600);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await expect(page.locator("canvas")).toHaveCount(0);
});

test("keys take over from wheel inertia, and removed sketches are freed", async ({
  page,
  context,
}) => {
  await openPage(page, "/");
  await motionReady(page);
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, 200);
  await page.keyboard.press("End");
  const bottom = () =>
    page.evaluate(() => Math.round(document.documentElement.scrollHeight - innerHeight - scrollY));
  await expect.poll(bottom).toBeLessThan(2);
  await page.waitForTimeout(300);
  expect(await bottom()).toBeLessThan(2);

  for (let visit = 0; visit < 3; visit++) {
    await expect(page.locator("canvas")).toHaveCount(1);
    await follow(page, "會員登入");
    await expect(page.locator("canvas")).toHaveCount(0);
    await follow(page, "選購商品");
  }
  await follow(page, "會員登入");
  await expect(page.locator("canvas")).toHaveCount(0);
  const devtools = await context.newCDPSession(page);
  const liveCanvases = async () => {
    await devtools.send("HeapProfiler.collectGarbage");
    const { result } = await devtools.send("Runtime.evaluate", {
      expression: "HTMLCanvasElement.prototype",
    });
    const { objects } = await devtools.send("Runtime.queryObjects", {
      prototypeObjectId: result.objectId,
    });
    const { result: length } = await devtools.send("Runtime.callFunctionOn", {
      objectId: objects.objectId,
      functionDeclaration: "function () { return this.length; }",
    });
    await devtools.send("Runtime.releaseObject", { objectId: objects.objectId });
    return length.value;
  };
  await expect.poll(liveCanvases).toBeLessThan(2);
});

test("visitors who prefer reduced motion get no animation code", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 600 });
  const styles = [];
  let bytes = 0;
  page.on("response", async (response) => {
    if (response.url().endsWith(".css")) styles.push(response.url());
    if (response.url().endsWith(".js")) bytes = Math.max(bytes, (await response.body()).length);
  });
  await openPage(page, "/");
  await page.waitForLoadState("networkidle");
  await expect(page.locator("#catalog article").first()).toHaveCSS("opacity", "1");
  await expect(page.locator("canvas")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveClass(/lenis/);
  // p5 is the largest chunk by far; the entry comes second.
  expect(bytes).toBeLessThan(400_000);
  expect(styles.filter((url) => url.includes("engine"))).toEqual([]);
  await page.getByRole("link", { name: "瀏覽全部商品" }).click();
  await expect(page.locator("#catalog")).toBeInViewport();
});

test("malformed product ids and trailing slashes are handled consistently", async ({ request }) => {
  expect((await request.get("/api/products/1")).status()).toBe(200);
  for (const id of ["1%20", "-1", "1."]) {
    expect((await request.get("/api/products/" + id)).status(), id).toBe(400);
  }
  expect(await (await request.get("/cart/")).text()).toContain('content="noindex, follow"');
});

test("a product page says so when the upstream is down", async ({ request }) => {
  const response = await request.get("/product/500", { headers: { "Accept-Language": "zh-TW" } });
  expect(response.status()).toBe(503);
  expect(await response.text()).toContain("重新載入");
});

test("the home page follows the visitor's language and stays Chinese for crawlers", async () => {
  // Node's fetch always adds Accept-Language, so use the plain HTTP client.
  const visit = (language) =>
    new Promise((resolve, reject) => {
      get(
        new URL("/", test.info().project.use.baseURL),
        { headers: language ? { "Accept-Language": language } : {} },
        (response) => {
          response.resume();
          resolve([response.statusCode, response.headers.location]);
        },
      ).on("error", reject);
    });
  expect(await visit()).toEqual([200, undefined]);
  expect(await visit("zh-TW")).toEqual([200, undefined]);
  expect(await visit("en-US")).toEqual([302, "/en"]);
  expect(await visit("fr-FR")).toEqual([302, "/en"]);
});
