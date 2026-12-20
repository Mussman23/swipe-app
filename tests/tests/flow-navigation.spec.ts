/**
 * Getting back (NAV-*): every screen of every app has a visible way back, sheets have a close button,
 * and the browser's (or phone's) back button goes to the screen before.
 * Targets: SERVICES_URL, FINANCE_URL, INVEST_URL and CRYPTO_URL, all on the same site.
 */
import { test, expect, Page } from "@playwright/test";

const U = { services: process.env.SERVICES_URL, finance: process.env.FINANCE_URL, invest: process.env.INVEST_URL, crypto: process.env.CRYPTO_URL };
test.skip(!U.services || !U.finance || !U.invest || !U.crypto, "needs the four served apps");
const q = { services: "?demo=full", finance: "?demo=on", invest: "?demo=pro", crypto: "?demo=pro" };
type App = keyof typeof U;

const TABS: Record<App, string[]> = {
  services: ["orders", "search", "account"],
  finance: ["home", "payments", "insights", "cards"],
  invest: ["home", "markets", "activity", "account"],
  crypto: ["home", "markets", "activity", "account"],
};
const INNER: Record<App, string[]> = {
  services: ["food", "express", "mhome", "ride", "water", "flowers", "store/b-burger", "cart/b-burger", "addresses", "inbox", "plus", "mfavs", "mcoupons", "xlists", "scheduled"],
  finance: ["send", "amount/elif", "request", "split", "bills", "bill/elec", "qr", "scheduled", "addmoney", "fx", "txs", "vaults", "vault/v1", "card/c1", "profile", "inbox", "verify"],
  invest: ["search", "stock/NVDA", "order/NVDA/buy", "chain/NVDA", "approval", "deposit", "fx", "calendar", "returns", "margin", "watchlists", "alerts", "suitability", "inbox"],
  crypto: ["search", "coin/ETH", "order/ETH/buy", "pick/buy", "send/BTC", "receive/ETH", "convert", "networks", "risks", "whitelist", "stake/ETH", "inbox"],
};
const open = async (page: Page, app: App, hash: string) => {
  await page.goto(U[app] + q[app] + "#" + hash);
  await page.locator("#splash").waitFor({ state: "detached" });
};

for (const app of Object.keys(U) as App[]) {
  test(`NAV1 ${app}: the main screens have an arrow to the swipe home`, async ({ page }) => {
    for (const h of TABS[app]) {
      await open(page, app, h);
      await expect(page.getByRole("link", { name: "Back to swipe home" }), h).toBeVisible();
    }
    await page.getByRole("link", { name: "Back to swipe home" }).click();
    await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/${app}/`));
  });

  test(`NAV2 ${app}: every inner screen has Back, and it returns to the screen before`, async ({ page }) => {
    const start = TABS[app][0];
    await open(page, app, start);
    for (const h of INNER[app]) {
      await page.evaluate((x) => { location.hash = x; }, h);
      await expect(page, h).toHaveURL(new RegExp("#" + h + "$"));
      const back = page.locator("#view").getByRole("button", { name: "Back", exact: true }).or(page.getByRole("link", { name: "Back to swipe home" })).first();
      await expect(back, h).toBeVisible();
      if (await back.evaluate((e) => e.tagName === "A")) await page.goBack(); // a service's own front page: the arrow leads to the swipe home
      else await back.click();
      await expect(page, h).toHaveURL(new RegExp("#" + start + "$"));
    }
  });
}

test("NAV3 a new SwipeFinance user can leave account opening, and step back inside it", async ({ page }) => {
  await page.goto(U.finance + "#home");
  await expect(page).toHaveURL(/#intro$/);
  await page.locator("#splash").waitFor({ state: "detached" });
  await expect(page.getByRole("link", { name: "Back to swipe home" })).toBeVisible();
  await page.locator("#obAg").check();
  await page.locator("#obGo").click();
  await page.locator("#tc").fill("10000000146");
  await page.locator("#vGo").click();
  await expect(page.getByRole("button", { name: "Start video" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("button", { name: "Scan ID card" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/#intro$/);
  await page.getByRole("link", { name: "Back to swipe home" }).click();
  await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
});

test("NAV4 sheets have a close button and close with Escape", async ({ page }) => {
  await page.goto(new URL("/", U.finance!).href);
  const sheet = page.locator("#sheet");
  for (const how of ["button", "Escape"]) {
    await page.locator("#addrBtn").click();
    await expect(sheet).toHaveClass(/on/);
    if (how === "Escape") await page.keyboard.press("Escape");
    else await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).not.toHaveClass(/on/);
  }
  await open(page, "finance", "bills");
  await page.locator("#addBill").click();
  await sheet.getByRole("button", { name: "Close" }).click();
  await expect(sheet).not.toHaveClass(/on/);
});
