// End-to-end smoke test: loads the unpacked extension in Chromium (Playwright), serves a mock
// Grameenphone number page, and exercises the live panel, popup and dashboard.
// Usage: node scripts/e2e.mjs [screenshotDir]   (requires Playwright to be installed)
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const errors = [];
const check = (ok, msg) => { if (!ok) throw new Error("E2E: " + msg); console.log("  ✓ " + msg); };

const BASE = ["01744423423", "01366622622", "01712344321", "01798121212", "01755512345", "01390817264", "01344622423", "01700000000", "01788123456", "01309876543"];
const batch = k => BASE.map(n => k ? n.slice(0, 5) + String((Number(n.slice(5)) + 111111 * k) % 1000000).padStart(6, "0") : n);
const page = k => `<!doctype html><html><head><title>GP Buy SIM</title><style>body{font:16px system-ui;padding:30px;background:#f6f7f9}label{display:block;padding:10px;margin:6px 0;background:#fff;border-radius:8px;width:320px}</style></head>
<body><header><nav>Contact 01700000001</nav></header><h1>Choose your number</h1><div id="list">${batch(k).map(n => `<label><input type="radio" name="sim" value="${n}"> ${n}</label>`).join("")}</div>
<button id="more" type="button">Get new numbers</button>
<script>document.getElementById('more').onclick=()=>location.reload();</script></body></html>`;

const ctx = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), "gpn-e2e-")), {
  headless: true, channel: "chromium", viewport: { width: 1360, height: 900 },
  args: [`--disable-extensions-except=${root}`, `--load-extension=${root}`]
});
try {
  let [sw] = ctx.serviceWorkers();
  if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 15000 });
  const id = new URL(sw.url()).host;
  console.log("Extension loaded: " + id);
  ctx.on("page", p => p.on("pageerror", e => errors.push(p.url() + " → " + e.message)));

  let served = 0;
  await ctx.route("https://www.grameenphone.com/**", r => r.fulfill({ contentType: "text/html", body: page(served++) }));

  await new Promise(r => setTimeout(r, 1500));
  check(ctx.pages().some(p => p.url().includes("dashboard.html#welcome")), "welcome dashboard opened on install");

  // 1. Live panel on the mock shop page.
  const shop = await ctx.newPage();
  shop.on("pageerror", e => errors.push("shop → " + e.message));
  await shop.goto("https://www.grameenphone.com/shop/devices/sim/buynow/382");
  await shop.waitForSelector("#gpn-live-panel", { state: "attached", timeout: 10000 });
  await shop.waitForTimeout(2500);
  const outlined = await shop.$$eval("label", ls => ls.filter(l => l.style.outline).length);
  check(outlined >= 5, "live panel highlights golden numbers on the page (" + outlined + ")");
  if (shots) await shop.screenshot({ path: join(shots, "live-panel.png") });
  await shop.click("#more");
  await shop.waitForTimeout(3000);

  // 2. Dashboard: archive, studio worker, drawer, analyzer, theme.
  const dash = await ctx.newPage();
  await dash.goto(`chrome-extension://${id}/src/dashboard/dashboard.html`);
  await dash.waitForFunction(() => /Archive refreshed/.test(document.getElementById("status").textContent), null, { timeout: 15000 });
  const stored = await dash.$eval("#stats .stat b", b => Number(b.textContent.replace(/\D/g, "")));
  check(stored >= 15, "archive holds both observed batches (" + stored + ")");
  if (await dash.isVisible("#dismissWelcome")) await dash.click("#dismissWelcome");
  if (shots) await dash.screenshot({ path: join(shots, "dashboard-overview.png") });
  await dash.selectOption("#prefix", "active");
  await dash.click("#generate");
  await dash.waitForFunction(() => /theoretical candidates/.test(document.getElementById("generatedSummary").textContent), null, { timeout: 15000 });
  check(/39,060 theoretical/.test(await dash.$eval("#generatedSummary", e => e.textContent)), "Pattern Studio worker generated all active-series candidates");
  // Template library: enable the 6-digit endings family for one series.
  await dash.selectOption("#prefix", "013");
  await dash.click("#patterns .tgroup:nth-child(2) legend button:has-text('All')");
  check(/up to 439,300 candidates/.test(await dash.$eval("#estimate", e => e.textContent)), "template library estimate updates (" + await dash.$eval("#estimate", e => e.textContent) + ")");
  await dash.click("#generate");
  await dash.waitForFunction(() => /^4\d\d,\d{3} theoretical/.test(document.getElementById("generatedSummary").textContent), null, { timeout: 30000 });
  check(true, "library generation: " + await dash.$eval("#generatedSummary", e => e.textContent));
  await dash.$eval("#targets", e => e.scrollIntoView());
  await dash.waitForTimeout(300);
  if (shots) await dash.screenshot({ path: join(shots, "dashboard-studio.png") });
  await dash.$eval("#numbers", e => e.scrollIntoView());
  await dash.click("#rows tr");
  await dash.waitForSelector("#drawer:not([hidden])");
  check(/\d{3} \d{2} \d{3} \d{3}/.test(await dash.$eval("#dNumber", e => e.textContent)), "detail drawer opens with score breakdown");
  await dash.click("#dActions button:nth-child(2)");
  await dash.waitForTimeout(300);
  if (shots) await dash.screenshot({ path: join(shots, "dashboard-drawer.png") });
  await dash.keyboard.press("Escape");
  // CSV history import (v1.3.0 export format) merges without losing existing records.
  dash.once("dialog", d => d.accept());
  const csv = process.env.GPN_E2E_CSV ? readFileSync(process.env.GPN_E2E_CSV) : Buffer.from("\ufeff\"Number\",\"Shop\",\"Score\",\"Patterns\",\"First seen\",\"Last seen\",\"Source\"\r\n" +
    "\"'01325446644\",\"Grameenphone\",\"55\",\"\",\"2026-11-30T08:04:35.841Z\",\"2026-11-30T08:39:30.966Z\",\"https://www.grameenphone.com/shop/devices/sim/buynow/382\"\r\n" +
    "\"'01890325523\",\"Robi\",\"25\",\"\",\"2026-11-30T08:46:14.117Z\",\"2026-11-30T08:46:14.117Z\",\"https://www.robi.com.bd/en/sim-services\"\r\n");
  await dash.setInputFiles("#restoreFile", { name: "gpn-history.csv", mimeType: "text/csv", buffer: csv });
  await dash.waitForFunction(() => /Imported CSV/.test(document.getElementById("status").textContent), null, { timeout: 15000 });
  const after = await dash.$eval("#stats .stat b", b => Number(b.textContent.replace(/\D/g, "")));
  check(after > stored, "CSV history import merged into the archive (" + stored + " → " + after + "): " + await dash.$eval("#status", e => e.textContent));
  await dash.fill("#anInput", "Sale: 01912-345678, ০১৮৮৮৪২৩৪২৩ and +880 1555 121212 call now");
  await dash.click("#anRun");
  check((await dash.$$("#anRows tr")).length === 3, "quick analyzer extracts 3 numbers incl. Bangla digits");
  await dash.click("#themeBtn");
  check(await dash.evaluate(() => document.documentElement.dataset.theme) === "light", "theme switches to light");
  await dash.$eval("#overview", e => e.scrollIntoView());
  await dash.waitForTimeout(300);
  if (shots) await dash.screenshot({ path: join(shots, "dashboard-light.png") });
  await dash.click("#themeBtn"); await dash.click("#themeBtn");
  check(await dash.evaluate(() => document.documentElement.dataset.theme) === "dark", "theme cycles back to dark");

  // 3. Popup (opened as a tab at popup size).
  const pop = await ctx.newPage();
  await pop.setViewportSize({ width: 720, height: 600 });
  await pop.goto(`chrome-extension://${id}/src/popup/popup.html`);
  await pop.fill("#input", "01744423423 01712345678 01366622622 01922222222 +8801344622423");
  await pop.click("#paste");
  const count = await pop.$eval("#count", e => e.textContent);
  check(/^[1-9]\d* results/.test(count), "popup analyzes a pasted list (" + count + ")");
  if (shots) await pop.screenshot({ path: join(shots, "popup.png") });
  await pop.click(".tabs button[data-view=saved]");
  check(Number(await pop.$eval("#savedCount", e => e.textContent)) >= 1, "shortlist shared between dashboard and popup");
  await pop.click(".tabs button[data-view=generate]");
  await pop.click("#generateBtn");
  check(/5,580|39,060/.test(await pop.$eval("#count", e => e.textContent)), "popup generator runs");

  check(errors.length === 0, "no page errors" + (errors.length ? ":\n" + errors.join("\n") : ""));
  console.log("E2E PASSED");
} finally { await ctx.close(); }
