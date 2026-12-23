import { prisma } from "@/lib/prisma";
import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { CheckCircle2, XCircle, Clock, Mail } from "lucide-react";
import { confirmEmailChange } from "./actions";

export const dynamic = 'force-dynamic';

interface VerifyEmailChangePageProps {
  searchParams: Promise<{ token?: string; status?: string }>;
}

type VerificationResult =
  | { status: "confirm"; token: string; newEmail: string }
  | { status: "success" }
  | { status: "expired" }
  | { status: "invalid" };

// Read only: the email is changed by confirmEmailChange when the person presses the button
const lookupToken = async (token: string): Promise<VerificationResult> => {
  const request = await prisma.emailChangeRequest.findUnique({ where: { token } });
  if (!request) return { status: "invalid" };
  if (request.expiresAt < new Date()) return { status: "expired" };
  return { status: "confirm", token, newEmail: request.newEmail };
};

export default async function VerifyEmailChangePage({
  searchParams,
}: VerifyEmailChangePageProps) {
  const { token, status } = await searchParams;

  let result: VerificationResult;

  if (status === "success" || status === "expired" || status === "invalid") {
    result = { status };
  } else if (!token) {
    result = { status: "invalid" };
  } else {
    result = await lookupToken(token);
  }

  return (
    <div className="flex min-h-screen flex-col">
      <Header />
      <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
        {result.status === "confirm" && (
          <>
            <Mail className="h-16 w-16 text-primary" aria-hidden="true" />
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                Confirm Email Change
              </h1>
              <p className="text-muted-foreground max-w-md mx-auto">
                Change your account email to <strong>{result.newEmail}</strong>? You will be signed out
                everywhere and must sign in again with the new address.
              </p>
            </div>
            <form action={confirmEmailChange} className="flex gap-3">
              <input type="hidden" name="token" value={result.token} />
              <Button type="submit">Confirm change</Button>
              <Button asChild variant="outline">
                <Link href="/">Cancel</Link>
              </Button>
            </form>
          </>
        )}

        {result.status === "success" && (
          <>
            <CheckCircle2
              className="h-16 w-16 text-green-500"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                Email Changed Successfully
              </h1>
              <p className="text-muted-foreground max-w-md mx-auto">
                Your email has been updated. For your security you were signed out
                everywhere. Sign in again with your new email address.
              </p>
            </div>
            <div className="flex gap-3">
              <Button asChild>
                <Link href="/login">Sign in</Link>
              </Button>
            </div>
          </>
        )}

        {result.status === "expired" && (
          <>
            <Clock className="h-16 w-16 text-amber-500" aria-hidden="true" />
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                Link Expired
              </h1>
              <p className="text-muted-foreground max-w-md mx-auto">
                This verification link has expired. Please request a new email
                change from your profile settings.
              </p>
            </div>
            <div className="flex gap-3">
              <Button asChild variant="outline">
                <Link href="/profile">Go to Profile</Link>
              </Button>
            </div>
          </>
        )}

        {result.status === "invalid" && (
          <>
            <XCircle
              className="h-16 w-16 text-destructive"
              aria-hidden="true"
            />
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight">
                Invalid Link
              </h1>
              <p className="text-muted-foreground max-w-md mx-auto">
                This verification link is invalid or has already been used.
                Please request a new email change from your profile settings.
              </p>
            </div>
            <div className="flex gap-3">
              <Button asChild variant="outline">
                <Link href="/">Go Home</Link>
              </Button>
              <Button asChild>
                <Link href="/profile">Go to Profile</Link>
              </Button>
            </div>
          </>
        )}
      </main>
      <Footer />
    </div>
  );
}
