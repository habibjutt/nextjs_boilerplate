// Product changelog shown at /changelog. Newest first. Edit this file when you ship.
export const changelog: Array<{ version: string; date: string; title: string; changes: string[] }> = [
  {
    version: "1.1.0",
    date: "2026-12-22",
    title: "Sign in with Google and verified emails",
    changes: [
      "Sign in or sign up with Google",
      "Email verification with a 6-digit code before first sign-in",
      "Invoices and receipts on the billing page",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-01-01",
    title: "Initial release",
    changes: ["Accounts, subscriptions, blog and admin dashboard"],
  },
]
