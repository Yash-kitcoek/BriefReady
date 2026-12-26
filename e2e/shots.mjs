// Regenerates docs/screenshots. Usage: node e2e/shots.mjs http://localhost:3100
import { chromium } from "@playwright/test";
const url = process.argv[2];
const b = await chromium.launch({ channel: "chrome" });
await Promise.all([["", 1280, 860], ["mobile-", 390, 844]].map(async ([prefix, width, height]) => {
  const p = await b.newPage({ viewport: { width, height } });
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
