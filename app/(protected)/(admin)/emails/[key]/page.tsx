import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth-helpers";
import { getEmailForAdmin } from "@/lib/email/admin";
import { EmailEditor } from "@/components/email-editor";

export const dynamic = "force-dynamic";

export default async function EditEmailPage({ params }: { params: Promise<{ key: string }> }) {
  await requirePermission("email", "update");
  const { key } = await params;
  const email = await getEmailForAdmin(key);
  if (!email) notFound();
  return <EmailEditor email={email} />;
}
