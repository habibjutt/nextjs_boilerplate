import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Layouts cannot see the URL. This hands the requested path to them, so a visitor who
// is not logged in can be sent back here after login (see lib/callback-url.ts).
// It does not check the session: the layouts stay the only place that decides access.
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set("x-return-to", request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

// Only the private areas (the folders in app/(protected)). Public pages and static files are untouched.
export const config = {
  matcher: [
    "/dashboard/:path*", "/profile/:path*", "/billing/:path*", "/payment/:path*", "/account/:path*",
    "/blogs/:path*", "/emails/:path*", "/enquiries/:path*", "/logs/:path*", "/organizations/:path*",
    "/permissions/:path*", "/plans/:path*", "/roles/:path*", "/settings/:path*", "/users/:path*",
  ],
};
