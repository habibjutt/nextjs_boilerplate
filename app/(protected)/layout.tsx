import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { redirectToLogin } from "@/lib/auth-utils";
import type { Metadata } from "next";

// Private pages must never be indexed
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    return redirectToLogin();
  }

  return <>{children}</>;
}
