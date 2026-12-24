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

// Next.js answers a client navigation (RSC request) without running the layouts, so the page itself must refuse.
test("/dashboard gives no data to an anonymous navigation request", async ({ request }) => {
  const tree = ["", { children: ["(protected)", { children: ["(admin)", { children: ["dashboard", { children: ["__PAGE__", {}, null, "refetch"] }] }] }] }];
  const res = await request.get("/dashboard", {
    headers: { RSC: "1", "Next-Url": "/users", "Next-Router-State-Tree": encodeURIComponent(JSON.stringify(tree)) },
  });
  const body = await res.text();
  expect(body).toContain("NEXT_REDIRECT"); // also proves the page ran, not an error about the headers
  expect(body).not.toContain("Total customers");
});

test("a public page stays public", async ({ page }) => {
  await page.goto("/pricing");
  await expect(page).not.toHaveURL(/\/login/);
});
