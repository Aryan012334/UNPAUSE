import { chromium, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";

const BASE = process.env.BASE_URL ?? "http://127.0.0.1:3000";
const EMAIL = process.env.DEMO_EMAIL ?? "demo@unpause.local";
const PASSWORD = process.env.DEMO_PASSWORD ?? "demo-pass-1234";
mkdirSync("demo-shots", { recursive: true });

const iPhone = devices["iPhone 13"];

const browser = await chromium.launch();

async function shoot(name, contextOpts, viewport, url, { tapSelectors = [], wait = 1200 } = {}) {
  const context = await browser.newContext({
    ...contextOpts,
    viewport,
    baseURL: BASE,
  });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(wait);
    for (const sel of tapSelectors) {
      try {
        await page.locator(sel).first().click({ timeout: 3000 });
        await page.waitForTimeout(800);
      } catch {}
    }
    await page.screenshot({ path: `demo-shots/${name}.png`, fullPage: false });
    console.log(`saved demo-shots/${name}.png`);
  } catch (e) {
    console.log(`FAILED ${name}: ${e.message.split("\n")[0]}`);
  }
  await context.close();
  return;
}

// Try logging in (both desktop and mobile reuse same helper)
async function loggedInShoot(name, viewport, url, opts = {}) {
  const context = await browser.newContext({ viewport, baseURL: BASE, ...iPhone? {} : {} });
  const page = await context.newPage();
  try {
    await page.goto("/login", { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(1000);
    const email = page.locator('input[type="email"], input[name="email"]').first();
    if (await email.count()) {
      await email.fill(EMAIL);
      await page.locator('input[type="password"], input[name="password"]').first().fill(PASSWORD);
      await page.locator('button[type="submit"]').first().click();
      await page.waitForTimeout(2500);
    }
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 45000 });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `demo-shots/${name}.png` });
    console.log(`saved demo-shots/${name}.png`);
  } catch (e) {
    console.log(`FAILED ${name}: ${e.message.split("\n")[0]}`);
  }
  await context.close();
}

// Desktop
await shoot("desktop-home", { isMobile: false, hasTouch: false }, { width: 1440, height: 900 }, "/");
await shoot("desktop-login", { isMobile: false, hasTouch: false }, { width: 1440, height: 900 }, "/login");

// Mobile (simulated phone)
await shoot("mobile-home", { ...iPhone, viewport: iPhone.viewport }, iPhone.viewport, "/");
await shoot("mobile-login", { ...iPhone, viewport: iPhone.viewport }, iPhone.viewport, "/login");

await browser.close();
