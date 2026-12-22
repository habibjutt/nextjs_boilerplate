"use client"

import { useState } from "react"
import { toast } from "sonner"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"

export function DeleteAccountDialog({ hasPassword, blockers }: { hasPassword: boolean; blockers: string[] }) {
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  async function handleDelete(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { error } = await authClient.deleteUser({
      ...(hasPassword ? { password } : {}),
      callbackURL: "/account-deleted",
    })
    setLoading(false)
    if (error) {
      toast.error(error.message || "Could not start account deletion.")
      return
    }
    setSent(true)
    setPassword("")
  }

  return (
    <AlertDialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setSent(false) }}>
      <AlertDialogTrigger asChild>
        <Button variant="destructive" disabled={blockers.length > 0}>Delete my account</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form onSubmit={handleDelete} className="space-y-4">
          <AlertDialogHeader>
            <AlertDialogTitle>{sent ? "Check your email" : "Delete your account?"}</AlertDialogTitle>
            <AlertDialogDescription>
              {sent
                ? "We sent you a confirmation link. Open it (while signed in) within 1 hour to finish deleting your account."
                : "This permanently deletes your profile, API keys and sessions, and cancels any subscription immediately. Payment records may be kept where the law requires. This cannot be undone."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {!sent && hasPassword && (
            <div className="space-y-2">
              <Label htmlFor="delete-password">Confirm your password</Label>
              <Input id="delete-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel type="button">{sent ? "Close" : "Cancel"}</AlertDialogCancel>
            {!sent && (
              <Button type="submit" variant="destructive" disabled={loading || (hasPassword && !password)}>
                {loading ? "Sending…" : "Email me a confirmation link"}
              </Button>
            )}
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  )
}
