import { test, expect } from "@playwright/test";

// An address that does not exist must answer 404 (not 200, not 500) and show app/not-found.tsx.
const UNKNOWN = ["/this-route-does-not-exist", "/x/y/z", "/blog/no-such-post", "/blog/no-such-post/extra"];

for (const path of UNKNOWN) {
  test(`${path} is a real 404 with the custom page`, async ({ page }) => {
    const response = await page.goto(path);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  });
}

test("an unknown API route is a 404, not a 500", async ({ request }) => {
  expect((await request.get("/api/no-such-route")).status()).toBe(404);
});
