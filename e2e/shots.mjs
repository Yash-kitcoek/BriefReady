// Regenerates docs/screenshots. Usage: node e2e/shots.mjs http://localhost:3100
import { chromium } from "@playwright/test";
const url = process.argv[2];
const b = await chromium.launch({ channel: "chrome" });
await Promise.all([["", 1280, 860], ["mobile-", 390, 844]].map(async ([prefix, width, height]) => {
  const p = await b.newPage({ viewport: { width, height }, reducedMotion: "reduce" });
  const shot = (name) => p.screenshot({ path: `docs/screenshots/${prefix}${name}.png`, fullPage: true });
  await p.goto(url);
  await shot("landing");
  await p.goto(`${url}/app`);
  await p.click("text=Open the example project");
  await shot("overview");
  for (const [label, name] of [["Evidence", "evidence"], ["Brief", "brief"], ["Client", "client"], ["Estimate", "estimate"], ["Scope changes", "scope-start"]]) {
    await p.getByRole("tab", { name: label, exact: true }).click();
    await shot(name);
  }
  await p.click("text=Save as version 1");
  await p.click("text=Use the example message");
  await p.click("text=Compare with scope");
  await p.waitForSelector("[data-classification]");
  await p.waitForTimeout(4500); // the toast has gone
  await shot("scope-changes");
}));
await b.close();

// Section pictures for the home page: src/assets. Rebuild afterwards.
const c = await chromium.launch({ channel: "chrome" });
const page = await c.newPage({ viewport: { width: 1240, height: 1600 }, deviceScaleFactor: 1.5, reducedMotion: "reduce" });
await page.goto(`${url}/app`);
await page.click("text=Open the example project");
for (const [label, name] of [["Overview", "overview"], ["Evidence", "evidence"], ["Brief", "brief"], ["Client", "client"], ["Estimate", "estimate"], ["Scope changes", "scope-changes"]]) {
  await page.getByRole("tab", { name: label, exact: true }).click();
  if (name === "scope-changes") {
    await page.click("text=Save as version 1");
    await page.click("text=Use the example message");
    await page.click("text=Compare with scope");
    await page.waitForSelector("[data-classification]");
    await page.waitForTimeout(4500);
  }
  const target = page.getByRole("tabpanel").locator(name === "scope-changes" ? "section[aria-labelledby=changes-heading]" : "section").first();
  const box = await target.evaluate((e) => ({ x: document.getElementById("tab-panel").getBoundingClientRect().x, y: e.getBoundingClientRect().y + scrollY, w: document.getElementById("tab-panel").offsetWidth }));
  await page.evaluate(() => scrollTo(0, 0));
  await page.addStyleTag({ content: "header{visibility:hidden}" });
  await page.screenshot({ path: `src/assets/${name}.png`, fullPage: true, clip: { x: box.x - 14, y: box.y - 14, width: box.w + 28, height: 600 } });
}
await c.close();
