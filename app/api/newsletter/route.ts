import { db } from "@/lib/db";
import { isFeatureOn } from "@/lib/features";
import { newsletterEmailSchema } from "@/lib/newsletter";
import { getClientIdentifier, rateLimit } from "@/lib/security/rate-limiter";

export async function POST(request: Request) {
  if (!(await isFeatureOn("newsletter"))) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  const limit = await rateLimit(`newsletter:${getClientIdentifier(request.headers)}`, { limit: 5, windowSeconds: 3600 });
  if (!limit.success) {
    return Response.json({ error: "Too many requests. Please try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const email = newsletterEmailSchema.safeParse((body as { email?: unknown } | null)?.email);
  if (!email.success) {
    return Response.json({ error: "Please enter a valid email address." }, { status: 422 });
  }

  // A repeat email gets the same answer as a new one, so the form cannot be used to find out who is subscribed.
  await db.newsletterSubscriber.createMany({ data: [{ email: email.data }], skipDuplicates: true });
  return Response.json({ success: true });
}
