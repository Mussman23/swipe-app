/**
 * SwipeCrypto — its own app at /crypto/: home, coin chooser, convert, send, receive, launch screen.
 * Target: CRYPTO_URL, for example http://localhost:8080/crypto/
 */
import { test, expect, Page } from "@playwright/test";

const URL = process.env.CRYPTO_URL ?? "";
test.skip(!URL, "set CRYPTO_URL");
const go = async (page: Page, hash: string) => { await page.goto("about:blank"); await page.goto(URL + "#" + hash); await page.waitForLoadState("load"); };
const PRO = { risk: "Balanced", lvl: 3, opened: true };
const setState = (page: Page, st: object) => page.evaluate((x) => localStorage.setItem("swipe.inv", JSON.stringify(x)), st);

test.beforeEach(async ({ page }) => { await page.goto(URL); await page.evaluate(() => localStorage.removeItem("swipe.inv")); });

test("CRY1 SwipeCrypto opens on its own home, not on a coin, with the risk line (F1)", async ({ page }) => {
  await page.goto("about:blank"); await page.goto(URL);
  await expect(page.locator("#h1")).toHaveText("Home");
  await expect(page.locator(".top .nm")).toHaveText("SwipeCrypto");
  await expect(page.locator("#tabbar button")).toHaveText(["Home", "Markets", "Activity", "Account"]);
  await expect(page.locator("[data-ds-risk]").first()).toBeVisible();
});

test("CRY2 the launch icon shows once when the app opens, and not on reload or inside the app", async ({ page }) => {
  await page.goto("about:blank"); await page.goto(URL, { waitUntil: "commit" });
  await expect(page.locator("#splash.on")).toBeVisible();
  await expect(page.locator("#splash")).toHaveCount(0);
  await page.locator('#tabbar [data-go="markets"]').click();
  await expect(page.locator("#splash")).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#splash")).toHaveCount(0);
});

test("CRY3 Buy asks which coin first", async ({ page }) => {
  await setState(page, PRO); await go(page, "home");
  await page.locator('[data-go="pick/buy"]').click();
  await page.locator('[data-go="order/ETH/buy"]').click();
  await expect(page.locator("#h1")).toHaveText("Buy ETH");
});

test("CRY4 a share opens in SwipeInvest, a coin in SwipeCrypto", async ({ page }) => {
  await go(page, "stock/NVDA"); await expect(page).toHaveURL(/\/invest\/#stock\/NVDA$/);
  await page.goto(URL.replace("/crypto/", "/invest/") + "#coin/ETH"); await expect(page).toHaveURL(/\/crypto\/#coin\/ETH$/);
});

test("CRY5 convert swaps coins in one step and cannot exceed the holding (F16)", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "convert");
  await page.locator("#cvAmt").fill("5");
  await page.locator("#cvGo").click();
  await expect(page.locator("#cvAmtErr")).toContainText("You have");
  await page.locator('[data-cvq="0.5"]').click();
  await page.locator("#cvGo").click();
  await page.locator("#cvYes").click();
  await expect(page.locator("#h1")).toHaveText("Ethereum");
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv")!));
  expect(st.pos.BTC.q).toBeCloseTo(0.00625, 6);
  expect(st.pos.ETH.q).toBeGreaterThan(0.4);
});

test("CRY6 send checks the address format, travel-rule name and holds new addresses 24 hours (F16)", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "send/BTC");
  await page.locator("#sdTo").fill("0x7A3f9c21B84e0D5a6C1b2E3f4A5b6C7d8E9f0A1B");
  await page.locator("#sdAmt").fill("0.001");
  await page.locator('[data-sdwho="person"]').click();
  await page.locator("#sdGo").click();
  await expect(page.locator("#sdToErr")).toHaveText("This is not a valid Bitcoin address.");
  await expect(page.locator("#sdNameErr")).toBeVisible();
  await page.locator("#sdTo").fill("bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq");
  await page.locator("#sdName").fill("Elif Kaya");
  await page.locator("#sdGo").click();
  await expect(page.locator("#sheet")).toContainText("wait 24 hours");
  await page.locator("#sdYes").click();
  await expect(page.locator("#sdAckErr")).toBeVisible();
  await page.locator("#sdAck").check();
  await page.locator("#sdYes").click();
  await expect(page.locator("#toast")).toContainText("Transfer scheduled"); // after the server answers
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv")!));
  expect(st.orders[0].st).toBe("queued");
});

test("CRY7 receive warns about the network and shows the address", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "receive/USDT");
  await expect(page.getByText(/Coins sent on another network are lost/)).toBeVisible();
  await page.locator('[data-rnet="1"]').click();
  await expect(page.getByText(/on the Ethereum \(ERC-20\) network/)).toBeVisible();
});
