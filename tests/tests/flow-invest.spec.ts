/**
 * SwipeFinance invest — journey tests for the F6–F12 investing standards.
 * Target: INVEST_URL (default: superapp/swipe-invest.html in project files).
 */
import { test, expect, Page } from "@playwright/test";
import path from "node:path";

const URL = process.env.INVEST_URL ?? "file://" + path.resolve(__dirname, "../../01-prototypes/swipe-invest.html");
// Load from scratch so the page reads the stored state (a same-document hash change would keep the old state).
const go = async (page: Page, hash: string) => { await page.goto("about:blank"); await page.goto(URL + "#" + hash); await page.waitForLoadState("load"); };
const fresh = async (page: Page) => { await page.goto(URL); await page.evaluate(() => localStorage.removeItem("swipe.inv")); };

test.beforeEach(async ({ page }) => { await fresh(page); });

test("INV1 a trade ticket asks for the risk profile first (F12)", async ({ page }) => {
  await go(page, "order/NVDA/buy");
  await expect(page.locator("#h1")).toHaveText("Risk profile");
  for (const k of ["h", "l", "k"]) await page.locator(`[data-rp="${k}"][data-v="2"]`).click();
  await page.locator("#rpGo").click();
  await expect(page.locator("#h1")).toHaveText("Buy NVDA");
});

test("INV2 fractional market buy: estimate, review with fees and FX, then the position grows (F7)", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("swipe.inv", JSON.stringify({ risk: "Balanced" })));
  await go(page, "order/NVDA/buy");
  await page.locator("#oAmt").fill("100");
  await expect(page.locator("#est")).toContainText("Estimated shares");
  await expect(page.locator("#est")).toContainText("In lira");
  await page.locator("#toReview").click();
  const kv = page.locator("dl.kv");
  for (const t of ["Type", "Quantity", "Commission", "Exchange rate used for lira", "Estimated total"]) await expect(kv).toContainText(t);
  await expect(page.getByText(/fill at the next available price/)).toBeVisible();
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv") || "{}").pos?.NVDA?.q ?? 12.5);
  await page.locator("#place").click();
  await expect(page.locator("#h1")).toHaveText("Order placed");
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv")!));
  expect(st.orders[0].s).toBe("NVDA");
  if (st.orders[0].st === "filled") expect(st.pos.NVDA.q).toBeGreaterThan(before);
  else expect(st.orders[0].st).toBe("queued");
});

test("INV3 ticket errors are inline, specific and block review (F7)", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("swipe.inv", JSON.stringify({ risk: "Balanced" })));
  await go(page, "order/NVDA/buy");
  await page.locator("#oAmt").fill("99999");
  await page.locator("#toReview").click();
  await expect(page.locator("#oAmtErr")).toContainText("buying power");
  await expect(page.locator("#oAmt")).toHaveAttribute("aria-invalid", "true");
  await page.locator("#oType").selectOption("limit");
  await page.locator("#oAmt").fill("1");
  await page.locator("#toReview").click();
  await expect(page.locator("#oLimErr")).toHaveText("Enter a limit price.");
  await go(page, "order/THYAO/buy");
  await page.locator("#oAmt").fill("1.5");
  await page.locator("#toReview").click();
  await expect(page.locator("#oAmtErr")).toContainText("whole shares");
});

test("INV4 options stay locked until approval; a wrong quiz answer blocks it (F8)", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("swipe.inv", JSON.stringify({ risk: "Balanced" })));
  await go(page, "chain/NVDA");
  await expect(page.locator(".chainrow")).toHaveCount(0);
  await page.getByRole("button", { name: "Apply for options trading" }).click();
  await page.locator('[data-ap="exp"][data-v="1to3"]').click();
  await page.locator('[data-ap="freq"][data-v="10p"]').click();
  await page.locator("#apNext").click();
  for (const [i, v] of [[0, 1], [1, 1], [2, 2]]) await page.locator(`[data-ap="q${i}"][data-v="${v}"]`).click();
  await page.locator("#apNext").click();
  await expect(page.locator("#apErr")).toContainText("not right");
  await page.locator('[data-ap="q0"][data-v="0"]').click();
  await page.locator("#apNext").click();
  await page.locator("#apNext").click();
  await expect(page.locator("#apErr")).toContainText("risk statement");
  await page.locator("#apAck").check();
  await page.locator("#apNext").click();
  await expect(page.locator("#h1")).toBeFocused();
  await expect(page.getByRole("heading", { level: 2 })).toContainText("level 3");
  await go(page, "chain/NVDA");
  await expect(page.locator(".chainrow").first()).toBeVisible();
});

test("INV5 options order screen shows max loss, max profit, break-even and expiry handling (F9)", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("swipe.inv", JSON.stringify({ risk: "Balanced", lvl: 3 })));
  await go(page, "contract/NVDA/1/lc/150");
  const kv = page.locator("dl.kv").first();
  await expect(kv).toContainText("Maximum loss");
  await expect(kv).toContainText("Maximum profit");
  await expect(kv).toContainText("Unlimited");
  await expect(kv).toContainText("Break-even");
  await expect(page.getByText(/exercised automatically/)).toBeVisible();
  // long call: max loss = premium x 100 + fee
  const lim = parseFloat(await page.locator("#cLim").inputValue());
  const loss = (await kv.locator("div", { hasText: "Maximum loss" }).locator("dd").innerText()).replace(/[^\d.]/g, "");
  expect(Math.abs(parseFloat(loss) - (lim * 100 + 0.65))).toBeLessThan(0.02);
  const svg = page.locator('svg[role="img"][aria-label^="Profit or loss"]');
  await expect(svg).toHaveAttribute("aria-label", /maximum loss/);
  // a credit spread has a capped loss
  await go(page, "contract/NVDA/2/pcs/140");
  await expect(page.locator("dl.kv").first()).not.toContainText("Unlimited");
  await expect(page.locator("dl.kv").first()).toContainText("collateral");
});

test("INV6 futures need approval and a leverage acknowledgement (F8)", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("swipe.inv", JSON.stringify({ risk: "Balanced" })));
  await go(page, "future/XU030F");
  await expect(page.locator("[data-ds-risk]")).toContainText("leverage");
  await page.locator("#futGo").click();
  await expect(page.locator("#futErr")).toContainText("approval");
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.inv")!); s.lvl = 2; s.cashTRY = 8000; localStorage.setItem("swipe.inv", JSON.stringify(s)); });
  await page.reload();
  await page.locator("#futAck").check();
  await page.locator("#futGo").click();
  await expect(page.locator("#futErr")).toContainText("more than your lira cash");
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem("swipe.inv")!); s.cashTRY = 50000; s.futAck = false; localStorage.setItem("swipe.inv", JSON.stringify(s)); });
  await page.reload();
  await page.locator("#futGo").click();
  await expect(page.locator("#futErr")).toContainText("leverage");
  await page.locator("#futAck").check();
  await page.locator("#futGo").click();
  await expect(page.locator("dl.kv")).toContainText("Initial margin held");
});

test("INV7 gains and losses carry a sign, never colour alone (F6)", async ({ page }) => {
  for (const h of ["home", "markets", "stock/TSLA"]) {
    await go(page, h);
    const bad = await page.$$eval(".gain, .loss", (els) => els.filter((e) => (e as HTMLElement).offsetParent && e.textContent!.trim() && !/[+−-]|Unlimited/.test(e.textContent!)).map((e) => e.textContent));
    expect(bad, h).toEqual([]);
  }
});

test("INV8 price alerts validate against the current price and survive a reload", async ({ page }) => {
  await go(page, "alert/NVDA");
  await page.locator("#alV").fill("100");
  await page.locator("#alGo").click();
  await expect(page.locator("#alErr")).toContainText("above the current");
  await page.locator("#alV").fill("160");
  await page.locator("#alGo").click();
  await expect(page.locator("#h1")).toHaveText("Price alerts");
  await page.reload();
  await expect(page.locator("#alList")).toContainText("rises above $160.00");
});

test("INV9 AI summaries say they are generated and not advice (F11)", async ({ page }) => {
  for (const h of ["guide", "stock/NVDA"]) {
    await go(page, h);
    await expect(page.getByText(/generated summary/i).first()).toBeVisible();
    await expect(page.getByText(/not advice/i).first()).toBeVisible();
  }
});

test("INV10 no celebration on trades: no confetti, animation or emoji on the confirmation (F10)", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("swipe.inv", JSON.stringify({ risk: "Balanced" })));
  await go(page, "order/AAPL/buy");
  await page.locator("#oAmt").fill("10");
  await page.locator("#toReview").click();
  await page.locator("#place").click();
  const moving = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#view *")].filter((e) => getComputedStyle(e).animationName !== "none").length);
  expect(moving).toBe(0);
  expect(await page.locator("canvas").count()).toBe(0);
  expect(await page.evaluate(() => document.body.innerText)).not.toMatch(/\p{Extended_Pictographic}|congrat|woo|nailed/iu);
});

/* UX pass (Dec 19): trust, flow, accessibility and product checks */
const PRO = { risk: "Balanced", lvl: 3, opened: true };
const setState = (page: Page, st: object) => page.evaluate((x) => localStorage.setItem("swipe.inv", JSON.stringify(x)), st);

test("INV11 the price chart can be read with the keyboard (P8)", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "stock/NVDA");
  const ch = page.locator("#chart");
  await ch.focus();
  await page.keyboard.press("Home");
  await expect(ch).toHaveAttribute("aria-valuenow", "0");
  const first = await ch.getAttribute("aria-valuetext");
  await page.keyboard.press("ArrowRight");
  await expect(ch).toHaveAttribute("aria-valuenow", "1");
  expect(await ch.getAttribute("aria-valuetext")).not.toBe(first);
  await page.keyboard.press("End");
  await expect(ch).toHaveAttribute("aria-valuenow", "63");
});

test("INV12 the portfolio chart ends at the total shown above it (F14)", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "home");
  const ch = page.locator("#chart");
  await ch.focus();
  await page.keyboard.press("End");
  const vt = (await ch.getAttribute("aria-valuetext"))!;
  const now = (await page.locator("#pxNow").textContent())!.trim();
  expect(vt.endsWith(now)).toBeTruthy();
});

test("INV13 cancelling an open order asks first and can be kept (P9)", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "orderdetail/O-30418");
  await page.locator("#cancelBtn").click();
  await expect(page.locator("#sheet")).toContainText("Cancel this order?");
  await page.locator("#cNo").click();
  await expect(page.locator("#cancelBtn")).toBeVisible();
  await page.locator("#cancelBtn").click();
  await page.locator("#cYes").click();
  await expect(page.locator("#toast")).toContainText("Order cancelled"); // after the server answers
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv")!));
  expect(st.orders.find((o: any) => o.id === "O-30418").st).toBe("cancelled");
});

test("INV14 a new user opens an account (W-8BEN signature must match) before trading (F15)", async ({ page }) => {
  await setState(page, { opened: false });
  await go(page, "order/NVDA/buy");
  await expect(page.locator("#h1")).toHaveText("Open investment account");
  await page.locator('[data-opn="us"][data-v="no"]').click();
  await page.locator("#opNext").click();
  await page.locator("#opName").fill("Ada Yilmaz");
  await page.locator("#opSign").fill("Ada Y");
  await page.locator("#opNext").click();
  await expect(page.locator("#opSignErr")).toBeVisible();
  await page.locator("#opSign").fill("Ada Yilmaz");
  await page.locator("#opNext").click();
  await page.locator("#opNext").click();
  await expect(page.locator("#opErr")).toBeVisible();
  for (const k of ["fw", "risk", "priv"]) await page.locator(`[data-opag="${k}"]`).check();
  await page.locator("#opNext").click();
  await expect(page.getByText("Your account is open")).toBeVisible();
});

test("INV15 trading pauses when prices are not live (F14)", async ({ page }) => {
  await setState(page, { ...PRO, sim: { offline: true, stale: false, halt: false } });
  await go(page, "order/NVDA/buy");
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.locator("#toReview")).toBeDisabled();
});

test("INV16 a limit far through the market is rejected with a reason and an edit path (F14)", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "order/NVDA/buy");
  await page.locator("#oType").selectOption("limit");
  const px = await page.evaluate(() => (window as any).A?.NVDA?.p ?? 0);
  await page.locator("#oLim").fill(String(Math.round((px || 140) * 1.5)));
  await page.locator("#oAmt").fill("1");
  await page.locator("#toReview").click();
  await page.locator("#place").click();
  await expect(page.locator("#h1")).toHaveText("Order rejected");
  await expect(page.getByRole("button", { name: "Edit order" })).toBeVisible();
});

test("INV17 the Max chip fills buying power without going over (P10)", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "order/NVDA/buy");
  await page.locator('[data-quick="max"]').click();
  await page.locator("#toReview").click();
  await expect(page.locator("#h1")).toHaveText("Review order");
});

test("INV18 watchlists: create, reorder and keep after reload", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "watchlists");
  await page.locator("#nwl").fill("Energy");
  await page.locator("#nwlGo").click();
  let st = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv")!));
  expect(Object.keys(st.watchlists)).toContain("Energy");
  await go(page, "watchlists");
  await page.locator('[data-wl="My list"]').first().click();
  const before = (await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv")!))).watchlists["My list"];
  await page.locator('[data-wmove="1|-1"]').click();
  st = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv")!));
  expect(st.watchlists["My list"].slice(0, 2)).toEqual([before[1], before[0]]);
});

test("INV19 dark appearance is opt-in and stays after reload (V4)", async ({ browser }) => {
  const ctx = await browser.newContext({ colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.evaluate(() => localStorage.removeItem("swipe.inv"));
  await go(page, "account");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("light");
  await page.locator('[data-theme-set="dark"]').click();
  await go(page, "home");
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe("dark");
  await ctx.close();
});

/* SwipeCrypto additions (Dec 19): convert, send with address checks, address book */
test("INV20 convert swaps coins in one step and cannot exceed the holding (F16)", async ({ page }) => {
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

test("INV21 send checks the address format, travel-rule name and holds new addresses 24 hours (F16)", async ({ page }) => {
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

test("INV22 receive warns about the network and shows the address", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "receive/USDT");
  await expect(page.getByText(/Coins sent on another network are lost/)).toBeVisible();
  await page.locator('[data-rnet="1"]').click();
  await expect(page.getByText(/on the Ethereum \(ERC-20\) network/)).toBeVisible();
});

test("INV23 an options order fills at the server's price, and the cash comes from the server", async ({ page }) => {
  await setState(page, PRO);
  await go(page, "contract/NVDA/1/lc/150");
  const lim = parseFloat(await page.locator("#cLim").inputValue());
  await page.locator("#optReview").click();
  await page.locator("#place").click();
  await expect(page.getByText("Options order filled")).toBeVisible();
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem("swipe.inv") || "{}"));
  const pos = st.opts.find((o: { k: string }) => o.k === "NVDA|1|lc|150");
  expect(pos).toBeTruthy();
  // the quote on the page and the server's fill come from the same formula
  expect(Math.abs(pos.c - lim)).toBeLessThan(lim * 0.25 + 0.1);
  expect(st.cashUSD).toBeLessThan(1248.3 - 100 * Math.min(pos.c, lim) + 1);
});
