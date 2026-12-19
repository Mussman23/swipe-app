/**
 * swipe UI standards — automated checks.
 * Every test title starts with the rule ID from the design system's "UI standards" section.
 * Rules marked "review" there have no test here; they are checked by a person.
 */
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { open, TOKENS, INTERACTIVE, TARGET_MIN, TEXT_FLOOR, RUNNING_TEXT_FLOOR, FONTS, tokenColours, norm } from "./helpers";

test.describe("A · Accessibility", () => {
  test("A1 no WCAG 2.2 A/AA violations (axe), light and dark device setting", async ({ browser }) => {
    for (const colorScheme of ["light", "dark"] as const) {
      const ctx = await browser.newContext({ colorScheme, viewport: { width: 412, height: 915 } });
      const page = await ctx.newPage();
      await open(page);
      const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      expect(r.violations.map((v) => `${colorScheme}: ${v.id} (${v.nodes.length}) ${v.nodes[0].target}`)).toEqual([]);
      await ctx.close();
    }
  });

  test("A2 every tap target is at least 44×44 (24×24 where marked data-ds-target=24)", async ({ page }) => {
    await open(page);
    const bad = await page.evaluate(([sel, min]) => {
      return [...document.querySelectorAll<HTMLElement>(sel as string)]
        .filter((el) => el.offsetParent !== null || getComputedStyle(el).position === "fixed")
        .filter((el) => !el.closest('[aria-hidden="true"]'))
        .map((el) => {
          const r = el.getBoundingClientRect();
          const floor = el.closest('[data-ds-target="24"]') ? 24 : (min as number);
          return { t: (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height), floor };
        })
        .filter((x) => x.w > 0 && (x.w < x.floor - 0.5 || x.h < x.floor - 0.5));
    }, [INTERACTIVE, TARGET_MIN]);
    expect(bad).toEqual([]);
  });

  test("A3 keyboard focus is visible: solid outline of 2px or more", async ({ page }) => {
    await open(page);
    const misses: string[] = [];
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press("Tab");
      const f = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        if (!el || el === document.body) return null;
        const s = getComputedStyle(el);
        return { t: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30), style: s.outlineStyle, w: parseFloat(s.outlineWidth) };
      });
      if (f && (f.style === "none" || f.style === "auto" || f.w < 2)) misses.push(`${f.t} (${f.style} ${f.w}px)`);
    }
    expect(misses).toEqual([]);
  });

  test("A5 no interactive element inside another", async ({ page }) => {
    await open(page);
    const nested = await page.evaluate((sel) =>
      [...document.querySelectorAll(sel)].filter((el) => el.querySelector(sel)).map((el) => el.outerHTML.slice(0, 80)), INTERACTIVE);
    expect(nested).toEqual([]);
  });

  test("A6 nothing animates under reduced motion", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    await open(page);
    const moving = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("*")].filter((el) => {
        const s = getComputedStyle(el);
        const tr = s.transitionDuration.split(",").some((d) => parseFloat(d) > 0) && s.transitionProperty !== "none";
        const an = s.animationName !== "none" && parseFloat(s.animationDuration) > 0;
        return tr || an;
      }).map((el) => el.className || el.tagName));
    expect(moving).toEqual([]);
    await ctx.close();
  });

  test("A7 text is 11px or larger; running text 12px or larger", async ({ page }) => {
    await open(page);
    const small = await page.evaluate(([floor, runFloor]) => {
      const out: string[] = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const n = w.currentNode as Text, txt = n.textContent!.trim(), el = n.parentElement!;
        if (!txt || el.closest("svg, script, style, [aria-hidden='true']")) continue;
        if (!(el.offsetParent || getComputedStyle(el).position === "fixed")) continue;
        const px = parseFloat(getComputedStyle(el).fontSize);
        const need = txt.length > 24 ? (runFloor as number) : (floor as number);
        if (px < need) out.push(`${px}px "${txt.slice(0, 30)}"`);
      }
      return out;
    }, [TEXT_FLOOR, RUNNING_TEXT_FLOOR]);
    expect(small).toEqual([]);
  });

  test("A8 zoom is allowed (no user-scalable=no, no maximum-scale below 5)", async ({ page }) => {
    await open(page);
    const vp = (await page.getAttribute('meta[name="viewport"]', "content")) ?? "";
    expect(vp).not.toMatch(/user-scalable\s*=\s*(no|0)/i);
    const m = vp.match(/maximum-scale\s*=\s*([\d.]+)/i);
    if (m) expect(Number(m[1])).toBeGreaterThanOrEqual(5);
  });

  test("A9 text inputs use 16px or more (no iOS zoom on focus)", async ({ page }) => {
    await open(page);
    const small = await page.$$eval("input:not([type=checkbox]):not([type=radio]), textarea, select", (els) =>
      els.filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16).map((e) => e.outerHTML.slice(0, 60)));
    expect(small).toEqual([]);
  });

  test("A10 every svg is either hidden from assistive tech or labelled", async ({ page }) => {
    await open(page);
    const bad = await page.$$eval("svg", (els) =>
      els.filter((s) => !s.closest('[aria-hidden="true"]') && !(s.getAttribute("role") === "img" && (s.getAttribute("aria-label") || s.querySelector("title"))))
        .map((s) => (s.parentElement?.className || s.parentElement?.tagName) + ""));
    expect(bad).toEqual([]);
  });
});

test.describe("L · Layout", () => {
  for (const width of [360, 390, 440]) {
    test(`L1 no sideways scroll at ${width}px`, async ({ browser }) => {
      const ctx = await browser.newContext({ viewport: { width, height: 800 }, isMobile: true, hasTouch: true });
      const page = await ctx.newPage();
      await open(page);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(sw).toBeLessThanOrEqual(width);
      await ctx.close();
    });
  }

  test("L2 on a desktop window every control stays inside the centred 440px frame", async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    const page = await ctx.newPage();
    await open(page);
    const out = await page.evaluate((sel) => {
      const lo = (innerWidth - 440) / 2 - 1, hi = (innerWidth + 440) / 2 + 1;
      return [...document.querySelectorAll<HTMLElement>(sel)]
        .filter((el) => el.offsetParent || getComputedStyle(el).position === "fixed")
        .filter((el) => { // horizontal scrollers (carousels, chip rows) clip their own overflow
          for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return false;
          return true; })
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width && (r.left < lo || r.right > hi); })
        .map((el) => (el.textContent || "").trim().slice(0, 30));
    }, INTERACTIVE);
    expect(out).toEqual([]);
    await ctx.close();
  });

  test("L3 tab bar: 3 to 5 labelled items, exactly one current", async ({ page }) => {
    await open(page);
    const nav = page.locator("nav:visible").last();
    test.skip((await nav.count()) === 0, "screen has no tab bar (flow step)");
    const items = nav.locator("button, a");
    const n = await items.count();
    expect(n).toBeGreaterThanOrEqual(3);
    expect(n).toBeLessThanOrEqual(5);
    expect(await nav.locator('[aria-current="page"]').count()).toBe(1);
    for (let i = 0; i < n; i++) expect((await items.nth(i).innerText()).trim().length).toBeGreaterThan(1);
  });

  test("L4 fixed bottom bars respect the home-indicator safe area", async ({ page }) => {
    await open(page);
    const css = await page.$$eval("style", (s) => s.map((x) => x.textContent).join("\n"));
    expect(css).toContain("env(safe-area-inset-bottom)");
    expect(await page.getAttribute('meta[name="viewport"]', "content")).toContain("viewport-fit=cover");
  });
});

test.describe("V · Visual", () => {
  test("V1 every painted colour is a token", async ({ page }) => {
    await open(page);
    // An opt-in dark theme (html[data-theme=dark], chosen by the person) is checked against the dark token values.
    const theme = (await page.evaluate(() => document.documentElement.dataset.theme)) === "dark" ? "dark" : "light";
    const allowed = [...tokenColours(theme)];
    const raw = await page.evaluate(() => {
      const out: [string, string][] = [];
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        if (el.closest("svg") || el.tagName === "SCRIPT") continue;
        const s = getComputedStyle(el);
        const props: [string, string][] = [["background", s.backgroundColor]];
        if (el.textContent!.trim()) props.push(["color", s.color]);
        for (const side of ["Top", "Right", "Bottom", "Left"])
          if (parseFloat((s as any)[`border${side}Width`]) > 0 && (s as any)[`border${side}Style`] !== "none") props.push(["border", (s as any)[`border${side}Color`]]);
        for (const [p, v] of props) out.push([`${p} ${v} on .${el.className || el.tagName}`, v]);
      }
      return out;
    });
    const bad = [...new Set(raw.filter(([, v]) => !allowed.includes(norm(v))).map(([d]) => d))];
    expect(bad).toEqual([]);
  });

  test("V2 only Inter Tight and Inter", async ({ page }) => {
    await open(page);
    const fams = await page.evaluate(() => [...new Set([...document.querySelectorAll<HTMLElement>("body *")]
      .filter((e) => !e.closest("svg") && e.textContent!.trim()).map((e) => getComputedStyle(e).fontFamily.split(",")[0].replace(/["']/g, "").trim().toLowerCase()))]);
    expect(fams.filter((f) => !FONTS.includes(f))).toEqual([]);
  });

  test("V3 no shadows and no gradients", async ({ page }) => {
    await open(page);
    const bad = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((e) => !e.closest("svg"))
      .filter((e) => { const s = getComputedStyle(e); return s.boxShadow !== "none" || s.textShadow !== "none" || /gradient/.test(s.backgroundImage); })
      .map((e) => e.className || e.tagName));
    expect(bad).toEqual([]);
  });

  test("V4 stays light when the device is in dark mode (dark only when the person chose it)", async ({ browser }) => {
    const ctx = await browser.newContext({ colorScheme: "dark", viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    await open(page);
    const s = await page.evaluate(() => {
      const frame = (document.querySelector("[data-ds-frame]") ?? document.querySelector("header")!.parentElement)!;
      return { chosen: document.documentElement.dataset.theme === "dark", scheme: getComputedStyle(document.documentElement).colorScheme, bg: getComputedStyle(frame).backgroundColor, ink: getComputedStyle(document.body).color };
    });
    const theme = s.chosen ? "dark" : "light";
    expect(s.scheme).toContain(theme);
    const tok = (n: string) => norm(TOKENS.color.tokens.find((t: any) => t.name === n).value[theme]);
    expect(norm(s.bg)).toBe(tok("bg"));
    expect(norm(s.ink)).toBe(tok("ink"));
    await ctx.close();
  });

  test("V5 citron is never a text colour on a light ground", async ({ page }) => {
    await open(page);
    const bad = await page.evaluate(() => {
      const lum = (c: string) => { const n = c.match(/[\d.]+/g)!.map(Number); return (0.2126 * n[0] + 0.7152 * n[1] + 0.0722 * n[2]) / 255; };
      const ground = (el: HTMLElement | null): string => {
        for (; el; el = el.parentElement) { const b = getComputedStyle(el).backgroundColor; if (!/rgba\(0, 0, 0, 0\)/.test(b)) return b; }
        return "rgb(255, 255, 255)";
      };
      return [...document.querySelectorAll<HTMLElement>("body *")]
        .filter((e) => !e.closest("svg") && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()))
        .filter((e) => getComputedStyle(e).color === "rgb(226, 242, 107)" && lum(ground(e)) > 0.5)
        .map((e) => e.textContent!.trim().slice(0, 30));
    });
    expect(bad).toEqual([]);
  });
});

test.describe("C · Content", () => {
  test("C1 English page, sentence-case headings and buttons", async ({ page }) => {
    await open(page);
    expect(await page.getAttribute("html", "lang")).toMatch(/^en/);
    // Phrase level: each text run inside a heading or button, not addresses or meta in <small>.
    const extra = (await page.evaluate(() => document.querySelector('meta[name="ds-proper-nouns"]')?.getAttribute("content") ?? "")).split(",").map((x) => x.trim()).filter(Boolean);
    const NAMES = new RegExp("^(" + ["SwipeFinance", "SwipeInvest", "SwipeCrypto", "Bitcoin", "Ethereum", "Tether", "Kadıköy", "Şişli", "Moda", "Home", "Work", "I", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December", ...extra].join("|") + ")$");
    const phrases = await page.evaluate(() => {
      const out: string[] = [];
      for (const host of document.querySelectorAll("h1, h2, h3, button, [role=heading]")) {
        const w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
        while (w.nextNode()) {
          const el = w.currentNode.parentElement!;
          if (el.closest("svg, small, [aria-hidden='true']")) continue;
          const t = w.currentNode.textContent!.trim();
          if (t) out.push(t);
        }
        const l = host.getAttribute("aria-label");
        if (l) out.push(l.replace(/^\d+ of \d+:\s*/, ""));
      }
      return out;
    });
    const offenders = phrases.filter((t) => {
      const words = t.split(/\s+/).filter((w) => /^[A-Za-zÇĞİÖŞÜçğıöşü]/.test(w));
      return words.slice(1).some((w) => /^[A-ZÇĞİÖŞÜ][a-zçğıöşü]/.test(w) && !NAMES.test(w.replace(/[^\wÇĞİÖŞÜçğıöşü]/g, ""))) || words.some((w) => w.length > 3 && w === w.toUpperCase() && !NAMES.test(w.replace(/[^\wÇĞİÖŞÜçğıöşü]/g, "")));
    });
    expect(offenders).toEqual([]);
  });

  test("C2 no emoji in the interface", async ({ page }) => {
    await open(page);
    const txt = await page.evaluate(() => document.body.innerText);
    expect(txt.match(/\p{Extended_Pictographic}/gu) ?? []).toEqual([]);
  });

  test("C3 lira amounts are written ₺1,234 (symbol first, no space, comma thousands)", async ({ page }) => {
    await open(page);
    const txt = await page.evaluate(() => document.body.innerText);
    expect(txt).not.toMatch(/\d\s?(TL|TRY)\b/);
    expect(txt.match(/₺[ \u00a0]+\d|\d[ \u00a0]*₺|₺\d{4,}/g) ?? []).toEqual([]);
  });

  test("C4 sample values are labelled as samples", async ({ page }) => {
    await open(page);
    expect(await page.evaluate(() => document.body.innerText)).toMatch(/example values|sample/i);
  });
});

test.describe("F · Money and crypto", () => {
  test("F1 every crypto entry point, or the screen it sits on, shows a visible risk line of 12px or more", async ({ page }) => {
    await open(page);
    // Entry points lead to crypto; answers in a questionnaire (role=radio) do not.
    const entries = page.locator(INTERACTIVE).filter({ hasText: /crypto|bitcoin/i }).and(page.locator(':not([role="radio"])'));
    const n = await entries.count();
    test.skip(n === 0, "no crypto entry point on this screen");
    // v3: a screen-level risk line ([data-ds-risk]) covers every crypto entry on that screen.
    const banner = page.locator("[data-ds-risk]:visible").filter({ hasText: /you can lose/i });
    if ((await banner.count()) > 0) {
      expect(parseFloat(await banner.first().evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12);
      return;
    }
    for (let i = 0; i < n; i++) {
      const risk = entries.nth(i).getByText(/you can lose|lose (all|some of) (your|the) money/i);
      await expect(risk).toBeVisible();
      expect(parseFloat(await risk.evaluate((e) => getComputedStyle(e).fontSize))).toBeGreaterThanOrEqual(12);
    }
  });

  test("F2 no promises of returns or safety", async ({ page }) => {
    await open(page);
    const txt = await page.evaluate(() => document.body.innerText);
    expect(txt).not.toMatch(/guarantee|risk[- ]free|no risk|can't lose|cannot lose|sure profit|get rich/i);
  });
});

test.describe("P · Patterns", () => {
  test("P1 bottom sheet: modal dialog, focus moves in, stays in, Escape closes and returns focus", async ({ page }) => {
    await open(page);
    const trigger = page.locator('[aria-haspopup="dialog"]:visible').first();
    test.skip((await trigger.count()) === 0, "no bottom sheet on this screen");
    await trigger.click();
    const dialog = page.locator('[role="dialog"][aria-modal="true"]');
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press("Tab");
      expect(await dialog.evaluate((d) => d.contains(document.activeElement)), `focus left the sheet after ${i + 1} Tab`).toBe(true);
    }
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeInViewport(); // closed sheets slide off-screen or are removed
    expect(await trigger.evaluate((t) => t === document.activeElement)).toBe(true);
  });

  test("P2 carousel: labelled slides and dots, arrow keys move, focus pauses autoplay", async ({ page }) => {
    await open(page);
    const car = page.locator('[aria-roledescription="carousel"]:visible');
    test.skip((await car.count()) === 0, "no carousel on this screen");
    const slides = car.locator('[aria-roledescription="slide"]');
    expect(await slides.count()).toBeGreaterThan(1);
    const dots = car.locator("[aria-current]");
    expect(await dots.count()).toBe(await slides.count());
    const scroller = slides.first().locator("..");
    await slides.first().focus();
    const x0 = await scroller.evaluate((s) => s.scrollLeft);
    await page.waitForTimeout(5600);
    expect(await scroller.evaluate((s) => s.scrollLeft), "autoplay moved while a slide had focus").toBe(x0);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(700);
    expect(await scroller.evaluate((s) => s.scrollLeft)).toBeGreaterThan(x0);
  });

  test("P3 carousel does not autoplay under reduced motion", async ({ browser }) => {
    const ctx = await browser.newContext({ reducedMotion: "reduce", viewport: { width: 412, height: 915 } });
    const page = await ctx.newPage();
    await open(page);
    const slide = page.locator('[aria-roledescription="carousel"]:visible [aria-roledescription="slide"]');
    test.skip((await slide.count()) === 0, "no carousel on this screen");
    const s = slide.first().locator("..");
    const x0 = await s.evaluate((e) => e.scrollLeft);
    await page.waitForTimeout(5600);
    expect(await s.evaluate((e) => e.scrollLeft)).toBe(x0);
    await ctx.close();
  });

  test("P4 toasts are announced (role=status) and stay at least 4 seconds", async ({ page }) => {
    await open(page);
    const status = page.locator('[role="status"]');
    expect(await status.count()).toBeGreaterThan(0);
    const raiser = page.locator("[data-msg]:visible");
    test.skip((await raiser.count()) === 0, "nothing on this screen raises a toast");
    await raiser.first().click();
    await page.waitForTimeout(3600);
    expect(await status.first().evaluate((e) => parseFloat(getComputedStyle(e).opacity))).toBeGreaterThan(0.9);
  });

  test("P5 the chosen address survives a reload", async ({ page }) => {
    await open(page);
    const trig = page.locator('[aria-haspopup="dialog"]:visible').first();
    test.skip((await trig.count()) === 0 || (await page.locator('[role="dialog"] [role="radio"]').count()) === 0, "no address picker on this screen");
    await trig.click();
    const opt = page.locator('[role="radio"]').first();
    const name = (await opt.locator("b").innerText()).trim();
    await opt.click();
    await page.reload();
    await expect(page.locator('[aria-haspopup="dialog"]:visible').first()).toContainText(name);
  });
});

test.describe("Q · Performance", () => {
  test("Q1 LCP under 2.5 s and CLS under 0.1 on the reference phone", async ({ page }) => {
    await open(page);
    await page.waitForTimeout(1500);
    const m = await page.evaluate(() => new Promise<{ lcp: number; cls: number }>((res) => {
      let lcp = 0, cls = 0;
      new PerformanceObserver((l) => l.getEntries().forEach((e) => (lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
      new PerformanceObserver((l) => l.getEntries().forEach((e: any) => { if (!e.hadRecentInput) cls += e.value; })).observe({ type: "layout-shift", buffered: true });
      setTimeout(() => res({ lcp, cls }), 300);
    }));
    expect(m.lcp).toBeLessThan(2500);
    expect(m.cls).toBeLessThan(0.1);
  });
});
