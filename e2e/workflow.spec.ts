import { expect, test, type Page } from "@playwright/test";

const DEMO = "Hi, I need a modern website for my small clothing business. It should look good on mobile and have a contact section. We may need online payments later. Can you finish it quickly?";
const CHANGE = "Can we also add an admin dashboard, product inventory and payment integration?";
/** Clicks again if the page moved: after a reload the browser restores the scroll position, and an instant click can miss. */
const tab = async (page: Page, name: string) => {
  const target = page.getByRole("tab", { name, exact: true });
  await expect(async () => {
    await target.click();
    await expect(target).toHaveAttribute("aria-selected", "true", { timeout: 500 });
  }).toPass({ timeout: 10_000 });
};
const noSidewaysScroll = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

async function analyse(page: Page, text = DEMO) {
  await page.goto("/app/new");
  await page.getByLabel("Client request").fill(text);
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("heading", { name: "Scope clarity" })).toBeVisible({ timeout: 100_000 });
}

test("full journey: vague request to protected scope", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await analyse(page);

  // Score and critical gaps
  const score = Number(await page.getByTestId("score").textContent());
  expect(score).toBeGreaterThan(0);
  expect(score).toBeLessThan(85);
  await expect(page.getByRole("region", { name: "Settle these before you quote" }).getByRole("listitem").first()).toContainText("Critical");
  await noSidewaysScroll(page);

  // Evidence
  await page.getByRole("button", { name: /^See the client's words/ }).first().click();
  await expect(page.locator("mark[data-active]").first()).toBeInViewport();
  await noSidewaysScroll(page);

  // Brief
  await tab(page, "Brief");
  const timeline = page.getByLabel("Timeline, line 1");
  await expect(timeline).toHaveValue("To be confirmed");
  await timeline.fill("Launch on 1 June");
  await page.getByRole("checkbox").first().check();
  await noSidewaysScroll(page);

  // Questions and message
  await tab(page, "Client");
  const message = page.getByLabel("Message to the client", { exact: true }).and(page.locator("textarea"));
  await page.getByLabel("Question 1", { exact: true }).fill("Which pages do you need?");
  await expect(message).toHaveValue(/1\. Which pages do you need\?/);
  await page.getByRole("button", { name: "Remove question 1", exact: true }).click();
  await expect(message).not.toHaveValue(/Which pages do you need\?/);
  await page.getByLabel("Friendly").check();
  await expect(message).toHaveValue(/^Hi there/);
  await message.fill("My own message");
  await page.getByRole("button", { name: "Copy message" }).click();
  await expect(page.getByText("Copied to clipboard.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("My own message");
  await noSidewaysScroll(page);

  // Saved across a reload
  await page.reload();
  await tab(page, "Client");
  await expect(message).toHaveValue("My own message");
  await tab(page, "Brief");
  await expect(timeline).toHaveValue("Launch on 1 June");
  await expect(page.getByRole("checkbox").first()).toBeChecked();

  // Scope version 1, then a new client message
  await tab(page, "Scope changes");
  await page.getByRole("button", { name: "Save as version 1" }).click();
  await expect(page.getByRole("heading", { name: "Agreed scope, version 1" })).toBeVisible();
  await page.getByLabel("New client message", { exact: true }).and(page.locator("textarea")).fill(CHANGE);
  await page.getByRole("button", { name: "Compare with scope" }).click();
  const changes = page.getByRole("region", { name: "Detected changes" });
  await expect(changes.locator("[data-classification=new]").first()).toBeVisible({ timeout: 100_000 });
  await expect(changes.getByRole("listitem").filter({ has: page.getByRole("heading", { name: /payment/i }) })).toContainText("never agreed");
  await expect(changes.locator("blockquote, mark").first()).toBeVisible();
  await noSidewaysScroll(page);

  // The reply has to be read before it can be copied
  const copyReply = page.getByRole("button", { name: "Copy reply" });
  await expect(copyReply).toBeDisabled();
  await page.getByLabel("I have read this reply and want to use it").check();
  await copyReply.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("not part of the scope we agreed");

  // Version 2 keeps version 1
  await changes.getByLabel("The client and I agreed this change").first().check();
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Save as version 2" }).click();
  await expect(page.getByRole("heading", { name: "Agreed scope, version 2" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Scope history" })).toContainText("Version 1");

  // Estimate
  await tab(page, "Estimate");
  await page.getByRole("spinbutton", { name: /^Hours for/ }).first().fill("10");
  await page.getByLabel("Hourly rate").fill("50");
  await page.getByLabel("Buffer, %").fill("20");
  await expect(page.getByTestId("total")).toHaveText("USD 600.00");
  await noSidewaysScroll(page);

  // Export
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download Markdown" }).click()]);
  expect(file.suggestedFilename()).toBe("briefready-draft.md");
  const text = (await (await file.createReadStream()).toArray()).join("");
  expect(text).toContain("- Launch on 1 June");
  expect(text).toContain("## Version 2");
});

test("without a review store, the client answers with a code", async ({ page, context }) => {
  await page.route("**/links", (r) => r.fulfill({ status: 501, json: { error: "off" } }));
  await page.goto("/app/new");
  await page.getByRole("link", { name: "Open the example project" }).click();
  await expect(page.getByText("Example project", { exact: true })).toBeVisible();
  await tab(page, "Client");
  await page.getByRole("button", { name: "Create review link" }).click();
  const link = await page.getByLabel("Review link").inputValue();

  const client = await context.newPage();
  const sent: string[] = [];
  client.on("request", (r) => sent.push(r.url() + (r.postData() ?? "")));
  await client.goto(link);
  await expect(client.getByRole("region", { name: "Proposed brief" })).toContainText("To be confirmed");
  await client.getByLabel("I want changes").check();
  await client.getByLabel("Your name").fill("Asha");
  await client.getByLabel("What should change?").fill("Add opening hours");
  await client.getByRole("button", { name: "Create my response" }).click();
  const code = await client.getByLabel("Your response code").inputValue();
  await noSidewaysScroll(client);
  expect(sent.join()).not.toContain(new URL(link).hash.slice(1, 60));

  await page.getByLabel("Response code").fill("wrong");
  await page.getByRole("button", { name: "Record response" }).click();
  await expect(page.getByText("This is not a valid response code.")).toBeVisible();
  await page.getByLabel("Response code").fill(code);
  await page.getByRole("button", { name: "Record response" }).click();
  await expect(page.getByText("Changes requested by Asha")).toBeVisible();
  await expect(page.getByText("Add opening hours", { exact: true })).toBeVisible();
});

test("live review: the client answers on another device and it arrives by itself", async ({ page, browser, request }) => {
  test.skip((await request.get(`/links?ids=${"A".repeat(22)}`)).status() === 501, "No review store is connected there.");
  await page.goto("/app/project?id=example");
  await tab(page, "Client");
  await page.getByRole("button", { name: "Create review link" }).click();
  const copy = page.getByRole("listitem", { name: "Shared copy 1" });
  await expect(copy).toContainText("Waiting for an answer");
  const link = (await copy.getByRole("link", { name: "Open" }).getAttribute("href"))!;
  expect(link).toMatch(/\/review\?id=[\w-]{22}#[\w-]{43}$/);
  await noSidewaysScroll(page);

  // A separate browser: no shared storage. The key must never leave it.
  const device = await browser.newContext({ viewport: { width: 375, height: 740 } });
  const client = await device.newPage();
  const sent: string[] = [];
  client.on("request", (r) => sent.push(r.url() + (r.postData() ?? "")));
  await client.goto(link);
  await expect(client.getByRole("region", { name: "Proposed brief" })).toContainText("Website");
  await client.getByRole("button", { name: /^Comment on: Contact section: / }).click();
  await client.getByLabel(/^Your comment on: Contact section: /).fill("With a map please");
  await client.getByRole("button", { name: "Done" }).click();
  await client.getByLabel("I want changes").check();
  await client.getByLabel("Your name").fill("Asha");
  await noSidewaysScroll(client);
  await client.getByRole("button", { name: "Send my answer" }).click();
  await expect(client.getByText("Your answer was sent")).toBeVisible();
  expect(sent.join()).not.toContain(link.split("#")[1]);
  expect(sent.join()).not.toContain("With a map");

  // It arrives without any action, also in the bell when the user is elsewhere
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(page.getByText("Changes requested", { exact: true })).toBeVisible({ timeout: 40_000 });
  await page.getByRole("banner").getByLabel("Notifications: 1 waiting").click();
  await page.getByRole("link", { name: /Asha asked for changes/ }).click();
  await expect(copy).toContainText("Changes requested by Asha");
  await expect(copy).toContainText("With a map please");
  await expect(page.getByRole("banner").getByLabel("Notifications: none")).toBeVisible();

  // A new copy, approved. Changing the brief afterwards is pointed out
  await page.getByRole("button", { name: "Create review link" }).click();
  const second = page.getByRole("listitem", { name: "Shared copy 2" });
  await client.goto((await second.getByRole("link", { name: "Open" }).getAttribute("href"))!);
  await client.getByLabel("I approve this scope").check();
  await client.getByLabel("Your name").fill("Asha");
  await client.getByRole("button", { name: "Send my answer" }).click();
  await expect(client.getByText("Your answer was sent")).toBeVisible();
  await expect(second).toContainText("Approved by Asha", { timeout: 40_000 });
  await expect(second).not.toContainText("You changed the brief");
  await tab(page, "Brief");
  await page.getByLabel("Timeline, line 1").fill("Launch on 1 June");
  await tab(page, "Client");
  await expect(second).toContainText("You changed the brief after sharing this copy");

  // A cancelled link stops working at once
  page.once("dialog", (d) => d.accept());
  await second.getByRole("button", { name: "Cancel link" }).click();
  await expect(second).toContainText("Cancelled");
  await client.reload();
  await expect(client.getByRole("heading", { name: "This review link was cancelled" })).toBeVisible();
  await device.close();
});

test("a whole conversation: later messages win", async ({ page }) => {
  await page.goto("/app/new");
  await page.getByRole("button", { name: "WhatsApp chat" }).click();
  const box = page.getByRole("region", { name: "Conversation" });
  await expect(box).toContainText("6 messages found");
  await box.getByLabel("Which sender is you?").selectOption("None, they are all from the client");
  await box.getByLabel("Which sender is you?").selectOption("Yash");
  await noSidewaysScroll(page);
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("heading", { name: "Scope clarity" })).toBeVisible({ timeout: 100_000 });
  await expect(page.getByText(/changed by a later message/)).toBeVisible();
  await tab(page, "Evidence");
  const request = page.getByRole("region", { name: "Original request" });
  await expect(request.getByRole("listitem")).toHaveCount(6);
  await expect(request.getByRole("listitem").nth(2)).toContainText("not used as evidence");
  const findings = page.getByRole("region", { name: "Findings" });
  await findings.getByRole("button", { name: /^(Delivery|Launch|Project)[^]*Message 6, changed/i }).first().click();
  await expect(request).toContainText("From message 6, Meera, 9 Jan 2027, 08:20");
  await expect(request.locator("s")).toContainText("1 March 2027");
  await noSidewaysScroll(page);
  await tab(page, "Brief");
  await expect(page.getByRole("region", { name: "Deliverables checklist" })).not.toContainText(/pricing/i);

  // Two people in a chat: the user has to say who they are
  await page.goto("/app/new");
  await page.getByLabel("Client request").fill("10 January 2027, Asha: We need a logo.\n11 January 2027, Ben: Sure!");
  await expect(page.getByRole("button", { name: "Analyse request" })).toBeDisabled();
  await page.getByLabel("Read this as one message instead").check();
  await expect(page.getByRole("button", { name: "Analyse request" })).toBeEnabled();
});

test("the user corrects the AI and keeps their own edits", async ({ page }) => {
  await page.goto("/app/project?id=example");
  await tab(page, "Brief");
  await page.getByLabel("Timeline, line 1").fill("Launch on 1 June");
  await tab(page, "Evidence");
  const findings = page.getByRole("region", { name: "Findings" });
  await findings.getByRole("button", { name: /Contact section/ }).click();
  await page.getByRole("button", { name: "Correct this" }).click();
  const form = page.getByRole("form", { name: "Correct: Contact section" });
  await form.getByLabel("Client’s words").fill("a contact page");
  await form.getByRole("button", { name: "Save correction" }).click();
  await expect(form.getByRole("alert")).toContainText("not in the client's message");
  await form.getByLabel("Client’s words").fill("have a contact section");
  await form.getByLabel("What the client decided").selectOption({ label: "Unclear: only being considered" });
  await form.getByLabel("Question for the client").fill("Do you need a contact section now?");
  await noSidewaysScroll(page);
  await form.getByRole("button", { name: "Save correction" }).click();
  await expect(findings.getByRole("button", { name: /Contact section/ })).toContainText("Corrected by you");

  await page.getByRole("button", { name: "Add a missed point" }).click();
  const add = page.getByRole("form", { name: "Add a missed point" });
  await add.getByLabel("Name").fill("Price list");
  await add.getByRole("button", { name: "Add point" }).click();
  await expect(findings.getByRole("button", { name: /Price list/ })).toContainText("Added by you");
  await page.reload();

  await tab(page, "Brief");
  await expect(page.getByLabel("Timeline, line 1")).toHaveValue("Launch on 1 June");
  await expect(page.getByLabel("Features, line 1")).toHaveValue(/Price list \(added by the freelancer/);
  const items = page.getByRole("region", { name: "Deliverables checklist" }).getByLabel("Checklist item");
  await expect(items).toHaveCount(2);
  await tab(page, "Client");
  await expect(page.getByRole("textbox", { name: "Message to the client", exact: true })).toHaveValue(/Do you need a contact section now\?/);

  await tab(page, "Evidence");
  await findings.getByRole("button", { name: /Contact section/ }).click();
  await page.getByRole("button", { name: "Undo my correction" }).click();
  await page.getByRole("button", { name: "Take it out" }).click();
  await page.getByRole("button", { name: "Bring back Contact section" }).click();
  await tab(page, "Brief");
  await expect(items).toHaveCount(3);
});

test("scoping tools: settle points, confirm assumptions, price a change", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/app/new");
  await page.getByRole("link", { name: "Open the example project" }).click();

  // Readiness follows the points the user settles; the clarity score does not move
  const readiness = page.getByTestId("readiness");
  const score = await page.getByTestId("score").textContent();
  await expect(readiness).toHaveText("Not ready to quote");
  for (const box of await page.getByRole("checkbox", { name: /^Settled:/ }).all()) await box.check();
  await expect(readiness).toHaveText("Nearly ready to quote");
  await expect(page.getByTestId("score")).toHaveText(score!);
  await noSidewaysScroll(page);
  await page.getByRole("button", { name: "Open the brief" }).click();

  // Assumptions, exclusions and dependencies
  const boundaries = page.getByRole("region", { name: "Assumptions, exclusions and dependencies" });
  await expect(boundaries.locator("[data-confirmed=true]")).toHaveCount(0);
  await boundaries.getByRole("button", { name: /^Confirm: Online payments/ }).click();
  await boundaries.getByRole("button", { name: /^Remove: The delivery date/ }).click();
  await boundaries.getByRole("button", { name: "Add to dependencies" }).click();
  await boundaries.getByRole("group", { name: "Dependencies" }).getByRole("textbox").last().fill("Product photos by 1 March");
  await expect(boundaries.locator("[data-confirmed=true]")).toHaveCount(2);

  // When each item is done
  const website = page.getByRole("group", { name: "Done when: Website" });
  await expect(website.getByRole("textbox").last()).toHaveValue(/on a phone/);
  await website.getByRole("button", { name: "Remove check 1 for Website" }).click();
  await website.getByRole("button", { name: "Add a check for Website" }).click();
  await website.getByRole("textbox").last().fill("Loads in the shop on a slow connection");
  await noSidewaysScroll(page);
  await page.reload();
  await tab(page, "Brief");
  await expect(website.getByRole("textbox").last()).toHaveValue("Loads in the shop on a slow connection");

  // The client sees both, with open lines marked
  await page.route("**/links", (r) => r.fulfill({ status: 501, json: { error: "off" } }));
  await tab(page, "Client");
  await page.getByRole("button", { name: "Create review link" }).click();
  const client = await context.newPage();
  await client.goto(await page.getByLabel("Review link").inputValue());
  const shared = client.getByRole("region", { name: "Proposed brief" });
  await expect(shared).toContainText("Loads in the shop on a slow connection");
  await expect(shared).toContainText("Product photos by 1 March");
  await expect(shared).toContainText("(not confirmed yet)");
  await noSidewaysScroll(client);

  // A confirmed exclusion is part of version 1
  await tab(page, "Scope changes");
  await expect(page.getByLabel(/^Status of scope item/).filter({ has: page.locator("option:checked", { hasText: "Not included" }) })).toHaveCount(1);
  await page.getByRole("button", { name: "Save as version 1" }).click();
  await page.getByRole("button", { name: "Use the example message" }).click();
  await page.getByRole("button", { name: "Compare with scope" }).click();

  // Extra time and cost come only from the user's numbers
  const impact = page.getByRole("region", { name: "Effect on time and cost" });
  const copy = impact.getByRole("button", { name: "Copy change proposal" });
  await expect(impact).toBeVisible({ timeout: 100_000 });
  await expect(copy).toBeDisabled();
  await impact.getByLabel(/^Extra hours for/).first().fill("12");
  await impact.getByLabel("Your hourly rate, USD").fill("40");
  await expect(page.getByTestId("extra-cost")).toHaveText("USD 480.00");
  await expect(page.getByTestId("extra-days")).toHaveText("About 2 working days");
  await expect(impact).toContainText("Pending");
  await copy.click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain("Extra cost: USD 480.00");
  await expect(page.getByRole("heading", { name: "Agreed scope, version 1" })).toBeVisible();
  await noSidewaysScroll(page);
});

test("a project type adds questions but confirms nothing", async ({ page }) => {
  await page.goto("/app/new");
  await page.getByLabel("Client request").fill("We need an app for our library members.");
  await page.getByLabel("Project type (optional)").selectOption({ label: "Mobile app" });
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("region", { name: "Settle these before you quote" })).toContainText("Android, iPhone or both", { timeout: 100_000 });
  await tab(page, "Evidence");
  await page.getByLabel("Status").selectOption("confirmed");
  await expect(page.getByRole("region", { name: "Findings" })).not.toContainText("Android");
});

test("a provider failure keeps the text and can be retried", async ({ page }) => {
  await page.route("**/api/analyze", (r) => r.fulfill({ status: 503, json: { error: "We couldn't analyse this right now." } }), { times: 1 });
  await page.goto("/app/new");
  await expect(page.getByRole("button", { name: "Analyse request" })).toBeDisabled();
  await page.getByLabel("Client request").fill("Build a <b>modern</b> website.");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "right now" })).toBeVisible();
  await expect(page.getByLabel("Client request")).toHaveValue("Build a <b>modern</b> website.");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByRole("heading", { name: "Scope clarity" })).toBeVisible({ timeout: 100_000 });
  await tab(page, "Evidence");
  // The pasted markup is shown as text, not rendered.
  await expect(page.getByRole("region", { name: "Original request" })).toContainText("<b>modern</b>");
});

test("examples fill the box, filters work, projects can be reopened, moved and deleted", async ({ page }) => {
  await page.goto("/app/new");
  for (const name of ["Clothing shop", "Consulting firm", "Bakery orders"]) {
    await page.getByRole("button", { name, exact: true }).click();
    await expect(page.getByLabel("Client request")).not.toHaveValue("");
  }
  await noSidewaysScroll(page);
  await page.getByRole("link", { name: "Open the example project" }).click();

  // Opening a project moves focus to its heading, then arrow keys move between tabs
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await page.getByRole("tab", { name: "Overview" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Evidence" })).toBeFocused();
  await page.getByLabel("Status").selectOption("missing");
  const findings = page.getByRole("region", { name: "Findings" });
  await expect(findings.getByRole("heading", { name: /Confirmed/ })).toHaveCount(0);
  await findings.getByRole("button", { name: /Budget/ }).click();
  await expect(page.getByRole("region", { name: "Original request" })).toContainText("None. The request does not answer this.");
  await expect(page.getByText("None. The request does not answer this.")).toBeInViewport();
  await page.getByText("We may need online payments later.", { exact: true }).click();
  await expect(page.getByRole("region", { name: "Original request" }).getByRole("heading", { name: "Online payments" })).toBeVisible();

  await page.getByText("More", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Delete project" })).toBeInViewport({ ratio: 1 });
  await noSidewaysScroll(page);
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download project file" }).click()]);
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await page.getByLabel("Import project file").setInputFiles({ name: "p.json", mimeType: "application/json", buffer: Buffer.concat(await (await file.createReadStream()).toArray()) });
  await expect(page.getByText("Example project", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  const open = page.getByRole("link", { name: "View details: Example: clothing shop" });
  await expect(open).toHaveCount(2);
  const remove = async (answer: "accept" | "dismiss") => {
    page.once("dialog", (d) => d[answer]());
    await page.getByLabel("More actions: Example: clothing shop").first().click();
    await page.getByRole("button", { name: "Delete project" }).click();
  };
  await remove("dismiss");
  await expect(open).toHaveCount(2);
  await remove("accept");
  await expect(open).toHaveCount(1);
  await expect(page.getByText("Project deleted.")).toBeVisible();

  // Opening the other one must not bring the deleted one back
  await open.click();
  await expect(page.getByRole("tab", { name: "Overview" })).toBeVisible();
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  await expect(open).toHaveCount(1);
  await page.reload();
  await expect(open).toHaveCount(1);
});

for (const [name, width, height] of [["small phone", 320, 640], ["tablet", 768, 1024], ["laptop", 1366, 768], ["large monitor", 1920, 1080]] as const) {
  test(`fits a ${name}`, async ({ page }, info) => {
    test.skip(info.project.name !== "desktop", "Sizes are set here, so one browser project is enough.");
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await noSidewaysScroll(page);
    for (const path of ["/app", "/app/scopes", "/app/settings", "/app/new"]) {
      await page.goto(path);
      await noSidewaysScroll(page);
    }
    await page.getByRole("link", { name: "Open the example project" }).click();
    for (const t of ["Overview", "Evidence", "Brief", "Client", "Scope changes", "Estimate", "History"]) {
      await tab(page, t);
      await noSidewaysScroll(page);
    }
  });
}

test("the firewall's own 429 reply is shown as a message", async ({ page }) => {
  await page.route("**/api/*", (r) => r.fulfill({ status: 429, json: { error: { code: "429", message: "Too Many Requests", id: "x" } } }));
  await page.goto("/app/new");
  await page.getByLabel("Client request").fill("Build a website.");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByText("Please wait up to 10 minutes")).toBeVisible();
  await expect(page.getByLabel("Client request")).toHaveValue("Build a website.");
  await page.getByRole("link", { name: "Open the example project" }).click();
  await tab(page, "Scope changes");
  await page.getByRole("button", { name: "Save as version 1" }).click();
  await page.getByRole("button", { name: "Use the example message" }).click();
  await page.getByRole("button", { name: "Compare with scope" }).click();
  await expect(page.getByRole("tabpanel").getByText("Please wait up to 10 minutes")).toBeVisible();
});

test("dashboard, saved scopes, notifications and settings work together", async ({ page }) => {
  await page.goto("/app");
  await expect(page.getByRole("heading", { name: "No projects yet" })).toBeVisible();

  // Settings: a name, a rate for new projects, and a dark page that stays dark
  await page.getByRole("navigation", { name: "App" }).getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Your name").fill("Asha");
  await page.getByLabel("Hourly rate").fill("40");
  await page.getByRole("button", { name: "Dark", exact: true }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByLabel("Your name")).toHaveValue("Asha");
  await page.getByRole("button", { name: "Switch between light and dark" }).click();
  await expect(page.locator("html")).not.toHaveAttribute("data-theme", "dark");

  // A new project uses them, and appears on the dashboard
  await page.getByRole("navigation", { name: "App" }).getByRole("link", { name: "New project" }).click();
  await page.getByLabel("Client request").fill("We need a website for our bakery with a contact form.");
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("heading", { name: "Clarification questions" })).toBeVisible({ timeout: 100_000 });
  await noSidewaysScroll(page);
  await tab(page, "Estimate");
  await expect(page.getByRole("tabpanel").getByLabel("Hourly rate")).toHaveValue("40");

  // The open section is in the address, so a refresh keeps it
  await page.reload();
  await expect(page.getByRole("tab", { name: "Estimate" })).toHaveAttribute("aria-selected", "true");

  // An agreed scope, then a request outside it
  await tab(page, "Scope changes");
  await page.getByRole("button", { name: "Save as version 1" }).click();
  await page.getByLabel("New client message", { exact: true }).and(page.locator("textarea")).fill("Please also add an admin dashboard.");
  await page.getByRole("button", { name: "Compare with scope" }).click();
  await expect(page.locator("[data-classification=new]").first()).toBeVisible({ timeout: 100_000 });
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  const creep = page.getByRole("region", { name: "Scope creep" });
  await expect(page.getByText("Change waiting", { exact: true })).toBeVisible();
  await expect(creep).toContainText("1 project has requests outside the agreed scope");
  await noSidewaysScroll(page);
  await page.getByRole("banner").getByLabel("Notifications: 1 waiting").click();
  await page.getByRole("link", { name: /1 scope change waiting/ }).click();
  await page.getByRole("button", { name: "Keep version 1 as it is" }).click();
  await expect(page.getByText("You kept version 1.")).toBeVisible();

  await page.getByRole("navigation", { name: "App" }).getByRole("link", { name: "Saved scopes" }).click();
  await expect(page.getByRole("link", { name: /^Check a message: / })).toBeVisible();
  await page.getByRole("navigation", { name: "App" }).getByRole("link", { name: "Dashboard" }).click();
  await expect(creep).toContainText("No scope creep detected");
  await expect(page.getByRole("banner").getByLabel("Notifications: none")).toBeVisible();

  await page.goto("/app/project?id=gone");
  await expect(page.getByRole("heading", { name: "This project is not in this browser" })).toBeVisible();
});

test("history, version fingerprints and the status filter", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/app/project?id=example");
  await tab(page, "Scope changes");
  await page.getByRole("button", { name: "Save as version 1" }).click();
  await page.getByRole("button", { name: "Copy for the client" }).click();
  const sent = await page.evaluate(() => navigator.clipboard.readText());
  expect(sent).toMatch(/Fingerprint: ([0-9a-f]{4} ){3}[0-9a-f]{4}/);

  await tab(page, "History");
  await expect(page.getByRole("region", { name: "Project history" }).getByRole("heading", { level: 3 })).toHaveText(["Request received and analysed", "Scope version 1 saved"]);
  const prints = page.getByRole("region", { name: "Version fingerprints" });
  await expect(prints).toContainText("Unchanged since it was saved");
  await page.getByLabel("Check a fingerprint").fill(sent);
  await expect(prints.getByRole("status")).toContainText("This is version 1");
  await page.getByLabel("Check a fingerprint").fill("0000 1111 2222 3333");
  await expect(prints.getByRole("status")).toContainText("matches no version");
  await noSidewaysScroll(page);

  // The printed report has the same record and none of the app around it
  await page.emulateMedia({ media: "print" });
  await expect(page.getByText("BriefReady project report")).toBeVisible();
  await expect(page.getByRole("heading", { name: /UTC: Scope version 1 saved/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: "History" })).toBeHidden();
  await page.emulateMedia({ media: "screen" });

  // Editing the saved copy behind the app's back shows up
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("briefready:project:"))!;
    const project = JSON.parse(localStorage.getItem(key)!);
    project.baselines[0].items[0].title = "Website and online shop";
    localStorage.setItem(key, JSON.stringify(project));
  });
  await page.reload();
  await expect(prints).toContainText("Changed after it was saved");

  // A second project with another status brings up the filter
  await page.goto("/app/new");
  await page.getByRole("button", { name: "Bakery orders" }).click();
  await page.getByRole("button", { name: "Analyse request" }).click();
  await expect(page.getByRole("heading", { name: "Scope clarity" })).toBeVisible({ timeout: 100_000 });
  await page.getByRole("link", { name: "Back to dashboard" }).click();
  const rows = page.getByRole("link", { name: /^View details/ });
  await expect(rows).toHaveCount(2);
  await expect(page.getByText("Client’s date: 15 March 2027")).toBeVisible();
  await page.getByRole("button", { name: "Scope agreed (1)" }).click();
  await expect(rows).toHaveCount(1);
  await page.getByRole("button", { name: "All (2)" }).click();
  await expect(rows).toHaveCount(2);
  await noSidewaysScroll(page);
});

test("the home page explains the app and Get started leads to it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("clear project scopes");
  for (const name of ["Overview", "Evidence", "Brief", "Client", "Scope changes", "Estimate"]) {
    await tab(page, name);
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    const image = page.getByRole("tabpanel").getByRole("img");
    await expect.poll(() => image.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
  }
  await page.getByText("Can it be wrong?").click();
  await expect(page.getByText("A real quote can still be misunderstood")).toBeVisible();
  await expect(page.getByText("You do not need an account either")).toBeHidden();
  const lastStep = page.getByRole("heading", { name: /Protect the scope/ });
  await lastStep.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(page.getByText("Two weeks later, the client writes").filter({ visible: true })).toBeInViewport();
  await noSidewaysScroll(page);
  await page.getByRole("banner").getByRole("link", { name: "Get started" }).click();
  await expect(page).toHaveURL(/\/app\/new$/);
  await expect(page.getByLabel("Client request")).toBeEnabled();
  await page.getByRole("link", { name: "BriefReady home" }).click();
  await expect(page.getByRole("banner").getByRole("link", { name: "Get started" })).toBeVisible();
});
