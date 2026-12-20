import { Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

export const TOKENS = JSON.parse(fs.readFileSync(path.join(__dirname, "tokens.json"), "utf8"));
export const TARGET_MIN = 44;
export const TEXT_FLOOR = 11; // `tag` style
export const RUNNING_TEXT_FLOOR = 12; // any text longer than 24 characters
export const FONTS = ["inter tight", "inter"];

/** Token colours as normalised "r,g,b,a" strings, plus fully transparent. */
export function tokenColours(theme = "light"): Set<string> {
  const out = new Set<string>(["0,0,0,0"]);
  for (const t of TOKENS.color.tokens) out.add(norm(t.value[theme] ?? t.value.light ?? t.value));
  return out;
}

export function norm(c: string): string {
  c = c.trim().toLowerCase();
  if (c.startsWith("#")) {
    let h = c.slice(1);
    if (h.length === 3) h = h.split("").map((x) => x + x).join("");
    const a = h.length === 8 ? +(parseInt(h.slice(6, 8), 16) / 255).toFixed(2) : 1;
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).join(",") + "," + a;
  }
  const n = c.match(/[\d.]+/g)!.map(Number);
  return [n[0], n[1], n[2], n[3] ?? 1].map((x, i) => (i === 3 ? +(+x).toFixed(2) : Math.round(x))).join(",");
}

export const INTERACTIVE =
  'a[href], button, input, select, textarea, [role="button"], [role="radio"], [role="tab"], [role="link"], [role="checkbox"], [role="switch"], [tabindex]:not([tabindex="-1"])';

// The full target, hash included (baseURL resolution would drop "#screen").
export const TARGET = process.env.SWIPE_URL ?? "file://" + path.resolve(__dirname, "../../01-prototypes/swipe-home.html");

export async function open(page: Page) {
  await page.goto(TARGET);
  await page.waitForLoadState("load");
  await page.evaluate(() => (document as any).fonts?.ready);
  // The launch icon covers an app for its first second; check the screen behind it (SWIPE_KEEP_SPLASH=1 checks the icon itself).
  if (!process.env.SWIPE_KEEP_SPLASH) await page.locator("#splash").waitFor({ state: "detached" });
}
