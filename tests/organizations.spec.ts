import { test, expect as baseExpect, type Browser, type Page } from "@playwright/test";

const expect = baseExpect.configure({ timeout: 60_000 }); // the dev server compiles a page on first use

// The whole invitation flow in a real browser. Needs the local stack (npm run docker:up, docker:dev can be too slow) with
// FEATURE_ORGANIZATIONS="true"; codes and invitation links are read from the bundled Mailpit.
const MAIL = process.env.MAILPIT_URL ?? "http://localhost:8025";
const PASSWORD = "Test-password-123";
const run = Date.now().toString(36);
const address = (who: string) => `org-${who}-${run}@example.com`;
const ORG = `Acme ${run}`;

/** Text of the newest email to this address whose subject matches. */
async function mail(page: Page, to: string, subject: RegExp): Promise<string> {
  let text = "";
  await expect(async () => {
    const found = await (await page.request.get(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    const hit = found.messages.find((m: { Subject: string }) => subject.test(m.Subject));
    expect(hit, `email to ${to}`).toBeTruthy();
    const message = await (await page.request.get(`${MAIL}/api/v1/message/${hit.ID}`)).json();
    text = message.HTML;
  }).toPass({ timeout: 20_000 });
  return text;
}

const inviteLink = async (page: Page, to: string) =>
  (await mail(page, to, /invited you to/)).match(/href="[^"]*(\/organizations\/invite\/[a-f0-9]{64})"/)![1];

/** Fills the sign up form that is open, then the emailed code. */
async function signUp(page: Page, who: string) {
  // Before React attaches to the form, the browser would submit it as a plain GET
  await page.waitForFunction(() => Object.keys(document.querySelector("#confirm-password")?.closest("form") ?? {}).some((k) => k.startsWith("__reactProps")));
  await page.getByLabel("Full Name").fill(`Org ${who}`);
  await page.getByLabel("Email", { exact: true }).fill(address(who));
  await page.locator("#password").fill(PASSWORD);
  await page.locator("#confirm-password").fill(PASSWORD);
  await page.locator('form button[type="submit"]').first().click();
  await expect(page).toHaveURL(/\/verify-email/);
  const code = (await mail(page, address(who), /./)).replace(/<style[\s\S]*?<\/style>/g, "").match(/>\s*(\d{6})\s*</)![1];
  await page.getByLabel("Verification code").fill(code);
  await page.getByRole("button", { name: "Verify email" }).click();
  await expect(page).not.toHaveURL(/\/verify-email/);
}

const newPage = async (browser: Browser) => (await browser.newContext()).newPage();

async function invite(owner: Page, who: string, role: "editor" | "viewer") {
  await owner.getByLabel("Invite someone by email").fill(address(who));
  await owner.getByLabel("Role for the invitation").click();
  await owner.getByRole("option", { name: role }).click();
  await owner.getByRole("button", { name: "Invite", exact: true }).click();
  await expect(owner.getByLabel(`Cancel invitation for ${address(who)}`)).toBeVisible();
}

test("an owner invites a new user as editor and an existing customer as viewer", async ({ browser, request }) => {
  test.setTimeout(300_000);
  test.skip((await request.get("/api/organizations")).status() === 404, "FEATURE_ORGANIZATIONS is off");

  // An existing customer, signed up before any invitation
  const viewer = await newPage(browser);
  await viewer.goto("/signup");
  await signUp(viewer, "viewer");

  // The owner is a normal user, not an admin
  const owner = await newPage(browser);
  await owner.goto("/signup?callbackUrl=%2Forganizations");
  await signUp(owner, "owner");
  await expect(owner).toHaveURL(/\/organizations$/);
  await owner.getByRole("button", { name: "New Organization" }).click();
  await owner.getByLabel("Name", { exact: true }).fill(ORG);
  await owner.getByRole("button", { name: "Create", exact: true }).click();
  await invite(owner, "editor", "editor");
  await invite(owner, "viewer", "viewer");

  // Someone without an account: email link > login > sign up > code > back at the invitation
  const editor = await newPage(browser);
  const editorLink = await inviteLink(editor, address("editor"));
  await editor.goto(editorLink);
  await expect(editor).toHaveURL(/\/login\?callbackUrl=/);
  await editor.getByRole("link", { name: "Sign up", exact: true }).click();
  await signUp(editor, "editor");
  await expect(editor).toHaveURL(new RegExp(`${editorLink}$`));

  // A forwarded link does not work for another account
  await viewer.goto(editorLink);
  await expect(viewer.getByText("This invitation is for another account")).toBeVisible();

  await editor.getByRole("button", { name: "Accept invitation" }).click();
  await expect(editor).toHaveURL(/\/organizations$/);
  await expect(editor.getByRole("button", { name: "Edit", exact: true })).toBeVisible();
  await expect(editor.getByLabel("Invite someone by email")).toHaveCount(0);

  // The existing customer finds the invitation in the app, no email needed
  await viewer.goto("/organizations");
  await viewer.getByRole("link", { name: "View invitation" }).click();
  await viewer.getByRole("button", { name: "Accept invitation" }).click();
  await expect(viewer).toHaveURL(/\/organizations$/);
  await expect(viewer.getByText(address("owner"))).toBeVisible();
  await expect(viewer.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);

  // A used link cannot be used again
  await editor.goto(editorLink);
  await expect(editor.getByText("This invitation is not valid")).toBeVisible();

  // The API enforces the same rules as the screen
  const { organizations } = await (await owner.request.get("/api/organizations")).json();
  const org = `/api/organizations/${organizations[0].id}`;
  const { members } = await (await owner.request.get(`${org}/members`)).json();
  const id = (who: string) => members.find((m: { user: { email: string } }) => m.user.email === address(who)).user.id;
  const status = async (page: Page, method: string, path: string, data?: unknown) =>
    (await page.request.fetch(org + path, { method, data })).status();
  const someone = { email: "someone@example.com", role: "viewer" };

  expect(await status(viewer, "PATCH", "", { name: "Hacked" })).toBe(403);
  expect(await status(editor, "PATCH", "", { name: `${ORG} Ltd` })).toBe(200);
  for (const page of [viewer, editor]) {
    expect(await status(page, "POST", "/invitations", someone)).toBe(403);
    expect(await status(page, "PATCH", "/members", { userId: id("viewer"), role: "editor" })).toBe(403);
    expect(await status(page, "DELETE", "/members", { userId: id("owner") })).toBe(403);
  }
  expect(await status(owner, "POST", "/invitations", { ...someone, role: "owner" })).toBe(400);
  expect(await status(owner, "POST", "/invitations", { email: address("viewer").toUpperCase(), role: "editor" })).toBe(409);
  expect(await status(owner, "DELETE", "/members", { userId: id("owner") })).toBe(404);
  const outsider = await newPage(browser);
  expect(await status(outsider, "GET", "/members")).toBe(401);

  // Change a role and remove a member on the screen
  await owner.reload();
  await owner.getByLabel(`Role of ${address("viewer")}`).click();
  await owner.getByRole("option", { name: "editor" }).click();
  await expect(owner.getByText("Role changed")).toBeVisible();
  expect(await status(viewer, "PATCH", "", { name: ORG })).toBe(200);
  await owner.getByLabel(`Remove ${address("viewer")}`).click();
  await owner.getByRole("button", { name: "Remove", exact: true }).click();
  await expect(owner.getByText("Member removed")).toBeVisible();
  expect(await status(viewer, "GET", "/members")).toBe(403);

  // Resend replaces the old link, decline and cancel end an invitation
  await invite(owner, "viewer", "viewer");
  const oldLink = await inviteLink(viewer, address("viewer"));
  await owner.getByRole("button", { name: "Resend" }).click();
  await expect(async () => expect(await inviteLink(viewer, address("viewer"))).not.toBe(oldLink)).toPass({ timeout: 20_000 });
  await expect(owner.getByRole("button", { name: "Resend" })).toBeEnabled();
  await viewer.goto(oldLink);
  await expect(viewer.getByText("This invitation is not valid")).toBeVisible();
  await viewer.goto(await inviteLink(viewer, address("viewer")));
  await viewer.getByRole("button", { name: "Decline" }).click();
  await expect(viewer).toHaveURL(/\/organizations$/);
  await expect(viewer.getByText("No organizations yet")).toBeVisible();

  await owner.reload();
  await expect(owner.getByText("Pending invitations")).toHaveCount(0);
  await invite(owner, "viewer", "viewer");
  await owner.getByLabel(`Cancel invitation for ${address("viewer")}`).click();
  await expect(owner.getByText("Invitation cancelled")).toBeVisible();
  expect((await (await owner.request.get(`${org}/members`)).json()).invitations).toEqual([]);

  // Leave
  await editor.goto("/organizations");
  await editor.getByLabel("Leave organization").click();
  await editor.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(editor.getByText("No organizations yet")).toBeVisible();
});
