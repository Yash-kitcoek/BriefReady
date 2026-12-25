import { expect, test, type Page } from "@playwright/test";

async function analyseExample(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Use an example" }).click();
  await page.getByRole("button", { name: "Analyse" }).click();
  await expect(page.getByRole("heading", { name: /\d+ confirmed, \d+ unclear, \d+ missing/ })).toBeVisible({ timeout: 40_000 });
}

test("paste, analyse, trace evidence, edit and copy", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await analyseExample(page);

  await page.getByRole("button", { name: /^Show in request/ }).first().click();
  await expect(page.locator("mark[data-active]").first()).toBeInViewport();

  const timeline = page.getByLabel("Timeline, line 1");
  await expect(timeline).toHaveValue("To be confirmed");
  await timeline.fill("Launch on 1 June");
  await page.getByRole("checkbox").first().check();
  await page.getByLabel("Question 1", { exact: true }).fill("When do you launch?");
  await page.getByRole("button", { name: "Copy all", exact: true }).click();
  await expect(page.getByText("Copied to clipboard.")).toBeVisible();
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("- Launch on 1 June");
  expect(copied).toContain("- [x] ");
  expect(copied).toContain("1. When do you launch?");
  await expect(timeline).toHaveValue("Launch on 1 June");

  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Markdown" }).click()]);
  expect(file.suggestedFilename()).toBe("briefready-draft.md");

  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  page.once("dialog", (d) => d.dismiss());
  await page.getByRole("button", { name: "New review" }).click();
  await expect(timeline).toHaveValue("Launch on 1 June");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "New review" }).click();
  await expect(page.getByLabel("Project request")).toHaveValue("");
});

test("a provider failure keeps the text and can be retried", async ({ page }) => {
  await page.route("**/api/analyze", (r) => r.fulfill({ status: 503, json: { error: "We couldn't analyse this request right now." } }), { times: 1 });
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Analyse" })).toBeDisabled();
  await page.getByLabel("Project request").fill("Build a <b>modern</b> website.");
  await page.getByRole("button", { name: "Analyse" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "right now" })).toBeVisible();
  await expect(page.getByLabel("Project request")).toHaveValue("Build a <b>modern</b> website.");
  await page.getByRole("button", { name: "Try again" }).click();
  // The pasted markup is shown as text, not rendered.
  await expect(page.getByRole("region", { name: "Original request" })).toContainText("<b>modern</b>", { timeout: 40_000 });
});

test("filters findings by status", async ({ page }) => {
  await analyseExample(page);
  await page.getByLabel("Status").selectOption("missing");
  const findings = page.getByRole("region", { name: "Findings" });
  await expect(findings.getByRole("heading", { name: /Missing/ })).toBeVisible();
  await expect(findings.getByRole("heading", { name: /Confirmed/ })).toHaveCount(0);
  await expect(findings.locator("blockquote")).toHaveCount(0);
});
