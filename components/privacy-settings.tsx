import { prisma } from "@/lib/prisma"
import { getDeletionBlockers } from "@/lib/privacy"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DeleteAccountDialog } from "@/components/delete-account-dialog"

/** Server component: data export + account deletion for the signed-in user. */
export async function PrivacySettings({ userId }: { userId: string }) {
  const [credential, blockers] = await Promise.all([
    prisma.account.findFirst({ where: { userId, providerId: "credential" }, select: { id: true } }),
    getDeletionBlockers(userId),
  ])

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Export your data</CardTitle>
          <CardDescription>Download a copy of everything we store about you as a JSON file. Passwords and secrets are never included.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline"><a href="/api/user/export" download>Download my data</a></Button>
        </CardContent>
      </Card>

      <Card className="border-destructive/40">
        <CardHeader>
          <CardTitle>Delete account</CardTitle>
          <CardDescription>Permanently delete your account and personal data. We will email you a link to confirm.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {blockers.length > 0 && (
            <ul className="list-disc pl-5 text-sm text-destructive">
              {blockers.map((b) => <li key={b}>{b}</li>)}
            </ul>
          )}
          <DeleteAccountDialog hasPassword={!!credential} blockers={blockers} />
        </CardContent>
      </Card>
    </div>
  )
}
