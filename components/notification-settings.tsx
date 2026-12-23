"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"

/** Marketing emails on/off. Account and billing emails are required and have no switch. */
export function NotificationSettings({ marketingEmails }: { marketingEmails: boolean }) {
  const [enabled, setEnabled] = useState(marketingEmails)
  const [saving, setSaving] = useState(false)

  const change = async (next: boolean) => {
    setEnabled(next)
    setSaving(true)
    try {
      const res = await fetch("/api/user/email-preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ marketingEmails: next }),
      })
      if (!res.ok) throw new Error()
      toast.success(next ? "Marketing emails are on" : "Marketing emails are off")
    } catch {
      setEnabled(!next)
      toast.error("Could not save your preference")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Email preferences</CardTitle>
        <CardDescription>Choose which emails you get from us. Account and billing emails, like login codes and receipts, are always sent.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="marketing-emails">Marketing emails</Label>
            <p className="text-sm text-muted-foreground">News, product updates and offers.</p>
          </div>
          <Switch id="marketing-emails" checked={enabled} disabled={saving} onCheckedChange={change} />
        </div>
      </CardContent>
    </Card>
  )
}
