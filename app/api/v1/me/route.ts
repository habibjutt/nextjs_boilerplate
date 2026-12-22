import { NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/api-auth";

// Example of a public API endpoint authenticated with an API key (see lib/api-auth.ts).
//   curl -H "Authorization: Bearer sk_live_..." https://your.app/api/v1/me
export async function GET(request: Request) {
  const auth = await authenticateApiKey(request);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ user: auth.user });
}
