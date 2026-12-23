import { redirect } from "next/navigation";
import { getRedirectUrl } from "@/actions/users/get-redirect-url";
import { safeCallbackUrl } from "@/lib/callback-url";

export default async function CallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  // Back to the page the visitor asked for (checked to stay inside the app), else by admin status
  const { next } = await searchParams;
  redirect(safeCallbackUrl(next) ?? (await getRedirectUrl()));
}
