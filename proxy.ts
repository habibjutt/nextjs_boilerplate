import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getFeatures } from "@/lib/features";

// Pages and APIs of a module that is switched off (env or the admin Features tab) answer 404.
// Read per request from a 30 second cache, so an admin change shows within about a minute on every instance.
async function disabledPrefixes() {
  const { blog, organizations, apiKeys } = await getFeatures();
  return [
    ...(blog ? [] : ["/blog", "/blogs"]),
    ...(organizations ? [] : ["/organizations", "/api/organizations"]),
    ...(apiKeys ? [] : ["/api/api-keys", "/api/v1"]),
  ];
}

// Layouts cannot see the URL. This hands the requested path to them, so a visitor who
// is not logged in can be sent back here after login (see lib/callback-url.ts).
// It does not check the session: the layouts stay the only place that decides access.
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if ((await disabledPrefixes()).some((p) => path === p || path.startsWith(p + "/"))) {
    if (path.startsWith("/api/")) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.rewrite(new URL("/feature-disabled", request.url));
  }
  const headers = new Headers(request.headers);
  headers.set("x-return-to", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

// The private areas (the folders in app/(protected)) and the modules that can be switched off. Other pages and static files are untouched.
export const config = {
  matcher: [
    "/blog/:path*", "/api/organizations/:path*", "/api/api-keys/:path*", "/api/v1/:path*",
    "/dashboard/:path*", "/profile/:path*", "/billing/:path*", "/payment/:path*", "/account/:path*",
    "/blogs/:path*", "/emails/:path*", "/enquiries/:path*", "/logs/:path*", "/organizations/:path*",
    "/permissions/:path*", "/plans/:path*", "/roles/:path*", "/settings/:path*", "/users/:path*",
  ],
};
