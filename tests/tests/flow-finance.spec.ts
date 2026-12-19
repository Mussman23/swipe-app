/**
 * SwipeFinance current account — end-to-end behaviour (B-* banking standards, F3–F5, P1, form rules).
 * Benchmarks: Papara, Enpara, Revolut, Monzo, Wise.
 * Target: FINANCE_URL or ../01-prototypes/swipe-finance.html (no query; tests add ?demo=on where needed)
 */
import { test, expect, Page } from "@playwright/test";
import path from "node:path";

const URL = process.env.FINANCE_URL ?? "file://" + path.resolve(__dirname, "../../01-prototypes/swipe-finance.html");
const fresh = async (page: Page, hash = "", q = "?demo=on") => {
  await page.goto(URL + q + hash);
  await page.evaluate(() => localStorage.clear());
  await page.goto(URL + q + hash);
};
const toast = (page: Page) => page.locator("#toast");

test("FIN1 a new user is sent to account opening; identity number is checked", async ({ page }) => {
  await fresh(page, "#home", "");
  await expect(page).toHaveURL(/#intro$/);
  await page.goto(URL + "#verify");
  await page.fill("#tc", "12345678901");
  await page.click("#vGo");
  await expect(page.locator("#tcErr")).toHaveText(/not valid/);
  await page.fill("#tc", "10000000146");
  await page.click("#vGo");
  await page.click("#vGo");
  await expect(page).toHaveURL(/#ready$/);
});

test("FIN2 send to a new IBAN: bad IBAN and one-word name show inline errors", async ({ page }) => {
  await fresh(page, "#send");
  await page.fill("#nIban", "TR12 3456");
  await page.fill("#nName", "Ayşe");
  await page.click("#nGo");
  await expect(page.locator("#nIbanErr")).toBeVisible();
  await expect(page.locator("#nNameErr")).toBeVisible();
  await page.fill("#nIban", "TR330006100519786457841326");
  await page.fill("#nName", "Ayşe Demir");
  await page.click("#nGo");
  await expect(page).toHaveURL(/#amount\//);
});

test("FIN3 transfer limits, fraud warning on a large new-account transfer, then sent", async ({ page }) => {
  await fresh(page, "#amount/deniz");
  await page.fill("#tAmt", "20000");
  await page.click("#tGo");
  await expect(page.locator("#tAmtErr")).toHaveText(/More than your balance/);
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.fin2") || "{}"); s.bal = {TRY:300000, USD:310.25, EUR:0, XAU:2.35}; localStorage.setItem("swipe.fin2", JSON.stringify(s)); });
  await page.reload();
  await page.fill("#tAmt", "150000");
  await page.click("#tGo");
  await expect(page.locator("#tAmtErr")).toHaveText(/limited to ₺100,000/);
  await page.fill("#tAmt", "20000");
  await page.click("#tGo");
  await expect(page.locator("#sheet .risk.strong")).toBeVisible();
  await page.click("#tYes");
  await expect(page).toHaveURL(/#sent\/deniz\/20000/);
});

test("FIN4 pay a bill: balance goes down, the bill shows paid", async ({ page }) => {
  await fresh(page, "#bill/elec");
  await page.click("#bPay");
  await expect(toast(page)).toContainText("Paid");
  await expect(page.locator("#bPay")).toBeDisabled();
  const bal = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.fin2")!).bal.TRY);
  expect(bal).toBeCloseTo(12480.5 - 684.2, 2);
});

test("FIN5 card freeze toggles and the cards list says frozen", async ({ page }) => {
  await fresh(page, "#card/c1");
  await page.locator('[data-cfreeze="c1"]').click();
  await expect(page.locator('[data-cfreeze="c1"]')).toHaveAttribute("aria-pressed", "true");
  await expect(toast(page)).toContainText("Card frozen");
  await page.goto(URL + "?demo=on#cards");
  await expect(page.getByText("Debit card · frozen")).toBeVisible();
});

test("FIN6 dispute an unknown card payment freezes that card", async ({ page }) => {
  await fresh(page, "#tx/t5");
  await page.locator('[data-dispute="t5"]').click();
  await page.locator('[data-disyes="t5"]').click();
  await expect(page).toHaveURL(/#cards$/);
  await expect(toast(page)).toContainText("Dispute opened");
  const frozen = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.fin2")!).cards[0].frozen);
  expect(frozen).toBe(true);
});

test("FIN7 exchange: risk line visible, over-balance error, then money moves", async ({ page }) => {
  await fresh(page, "#fx");
  await expect(page.locator("[data-ds-risk]")).toBeVisible();
  await page.fill("#fxAmt", "999999");
  await page.click("#fxGo");
  await expect(page.locator("#fxAmtErr")).toHaveText(/More than you have/);
  await page.fill("#fxAmt", "1000");
  await page.click("#fxGo");
  await expect(toast(page)).toContainText("Exchanged");
  const usd = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.fin2")!).bal.USD);
  expect(usd).toBeGreaterThan(310.25 + 23);
});

test("FIN8 savings goal needs a name and a target", async ({ page }) => {
  await fresh(page, "#vaults");
  await page.click("#vgGo");
  await expect(page.locator("#vgNErr")).toBeVisible();
  await page.fill("#vgN", "New car");
  await page.fill("#vgT", "200000");
  await page.click("#vgGo");
  await expect(page.getByText("New car").first()).toBeVisible();
});

test("FIN9 hide balances replaces every amount on home", async ({ page }) => {
  await fresh(page, "#home");
  await expect(page.locator("#view")).toContainText("₺12,480.50");
  await page.getByRole("button", { name: /hide balance/i }).click();
  await expect(page.locator("#view")).not.toContainText("₺12,480.50");
});
