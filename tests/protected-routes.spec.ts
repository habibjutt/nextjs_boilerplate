import { test, expect } from "@playwright/test";

// A visitor who is not logged in is sent to /login and told which page to come back to.
// The path is the page's own URL, so these also prove proxy.ts hands it to the layouts.
const PROTECTED = [
  "/profile",
  "/billing",
  "/billing?plan=pro",
  "/dashboard",
  "/users",
  "/emails",
  "/enquiries",
  "/plans",
  "/settings",
];

for (const path of PROTECTED) {
  test(`${path} sends an anonymous visitor to login and remembers the page`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?callbackUrl=${encodeURIComponent(path).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`));
    await expect(page.getByText("Welcome back")).toBeVisible();
  });
}

test("a public page stays public", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page).not.toHaveURL(/\/login/);
});
