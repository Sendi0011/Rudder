import { expect, test } from "@playwright/test";

const uiRoutes = [
  "/",
  "/vaults/",
  "/vaults/0/",
  "/deposits/",
  "/for-curators/",
  "/proof/",
  "/evidence/",
  "/contracts/",
  "/try/",
  "/docs/",
];

test("home exposes the simplified entry points and footer docs link", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Trust the rules, not the manager.");
  await expect(page.getByRole("link", { name: "Try it in two minutes" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Try to break the rules" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Pick a curator" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Read the docs" })).toBeVisible();
});

test("theme toggle cycles and persists the selected theme", async ({ page }) => {
  await page.goto("/");
  const root = page.locator("html");

  await expect(root).not.toHaveAttribute("data-theme");
  await expect(page.getByRole("button", { name: /Theme: Light/ })).toBeVisible();

  await page.getByRole("button", { name: /Theme: Light/ }).click();
  await expect(root).toHaveAttribute("data-theme", "warm");
  await expect(page.getByRole("button", { name: /Theme: Warm/ })).toBeVisible();

  await page.getByRole("button", { name: /Theme: Warm/ }).click();
  await expect(root).toHaveAttribute("data-theme", "dark");

  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: /Theme: Dark/ })).toBeVisible();

  await page.getByRole("button", { name: /Theme: Dark/ }).click();
  await expect(root).not.toHaveAttribute("data-theme");
});

test("home shows sourced numbers without a chart", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Withdrawals that depend on a price feed")).toBeVisible();
  await expect(page.getByText("Limits a curator cannot exceed")).toBeVisible();
  await expect(page.locator("main svg")).toHaveCount(0);
});

test("home pairs problems with solutions and explains the flow", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Delegation should not mean blind trust." })).toBeVisible();
  await expect(page.getByText("Problem", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("Rudder's answer", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "How it works" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deployed addresses" })).toHaveCount(0);

  const problem = page.locator("[data-pair-problem]").first();
  const solution = page.locator("[data-pair-solution]").first();
  const problemBox = await problem.boundingBox();
  const solutionBox = await solution.boundingBox();
  expect(problemBox).toBeTruthy();
  expect(solutionBox).toBeTruthy();
  if (problemBox && solutionBox) {
    expect(Math.abs(problemBox.y - solutionBox.y)).toBeLessThan(4);
    expect(solutionBox.x).toBeGreaterThan(problemBox.x + problemBox.width - 4);
  }
});

test("curators page states the ranking rule in plain language", async ({ page }) => {
  await page.goto("/vaults/");
  await expect(page.getByText("Deposits are displayed but never ranked")).toBeVisible();
  await expect(page.getByText("All scores tied at zero")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Return vs holding" })).toBeVisible();
});

test("proof page offers a signature-free simulation", async ({ page }) => {
  await page.goto("/proof/");
  await expect(page.getByRole("button", { name: "Simulate rebalance" })).toBeVisible();
  await expect(page.getByText("No wallet is connected", { exact: false })).toBeVisible();
});

test("try path includes mint, recorded state and no key input", async ({ page }) => {
  await page.goto("/try/");
  await expect(page.getByRole("button", { name: "Mint", exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Recorded chain state" })).toBeVisible();
  expect(await page.locator('input[type="password"]').count()).toBe(0);
});

test("deposits page asks for a wallet connection", async ({ page }) => {
  await page.goto("/deposits/");
  await expect(page.getByText("Connect a wallet from the header", { exact: false })).toBeVisible();
});

test("pages have one headline, no eyebrow labels and one footer docs link", async ({ page }) => {
  for (const path of uiRoutes) {
    await page.goto(path);
    expect(await page.locator("h1").count()).toBe(1);
    expect(await page.locator(".eyebrow").count()).toBe(0);
    await expect(page.getByRole("link", { name: "Read the docs" })).toHaveCount(1);
  }
});

test("non-docs pages avoid the old jargon", async ({ page }) => {
  for (const path of uiRoutes.filter((route) => !route.startsWith("/docs/"))) {
    await page.goto(path);
    const text = await page.locator("body").innerText();
    expect(text).not.toMatch(/\b(envelope|alpha|guard)\b/i);
  }
});

test("curator wizard and console are reachable from one page", async ({ page }) => {
  await page.goto("/for-curators/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("For curators.");
  await expect(page.getByRole("heading", { name: "Pick your range limits" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Tier 1" })).toBeVisible();
  await expect(page.getByText("These values pass the local checks", { exact: false })).toBeVisible();
  await page.getByRole("tab", { name: "Manage strategies" }).click();
  await expect(page.getByRole("heading", { name: "Strategy controls" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Limits" }).first()).toBeVisible();
});

test("vault table sorts and detail exposes wallet-only actions", async ({ page }) => {
  await page.goto("/vaults/");
  await expect(page.getByRole("columnheader", { name: "Return vs holding" })).toBeVisible();
  await page.getByRole("button", { name: /Fee cap/ }).click();
  await expect(page.locator("th[aria-sort='descending']")).toContainText("Fee cap");
  await page.goto("/vaults/0/");
  await expect(page.getByRole("heading", { name: "Keep the ranking current" })).toBeVisible();
  await page.getByRole("button", { name: "Deposit", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("dialog").getByText("Wallet check")).toBeVisible();
});

test("contracts page exposes state, bindings, owner controls and activity", async ({ page }) => {
  await page.goto("/contracts/");
  await expect(page.getByRole("heading", { name: "Contract state" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Deployed addresses" })).toBeVisible();
  await expect(page.getByText("Owner controls", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Pause state" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "On-chain activity" })).toBeVisible();
  await expect(page.getByText("Changing the factory binding is not offered here", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Refresh activity" })).toBeVisible();
});

test("technical tables explain their headers", async ({ page }) => {
  for (const path of ["/vaults/0/", "/evidence/", "/contracts/"]) {
    await page.goto(path);
    await expect(page.locator("table caption").first()).toBeVisible();
  }
});
