"use client"

import { useCallback, useEffect, useState } from "react"
import { Building2, Loader2, LogOut, Pencil, Plus, Send, Trash2, Users } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { EmptyState } from "@/components/empty-state"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { hasOrgRole, INVITE_ROLES } from "@/lib/organization-roles"
import { formatDate } from "@/lib/utils"

type OrgMember = {
  id: string
  role: string
  user: { id: string; name: string | null; email: string }
}

type Invitation = { id: string; email: string; role: string; expiresAt: string }

type Organization = {
  id: string
  name: string
  description: string | null
  role: string
  _count: { members: number }
}

async function api(path: string, method = "GET", body?: unknown) {
  const res = await fetch(`/api/organizations${path}`, {
    method,
    ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.")
  return data
}

const showError = (err: unknown) => {
  toast.error(err instanceof Error ? err.message : "Something went wrong. Please try again.")
}

export function OrganizationManager({ userId }: { userId: string }) {
  const [organizations, setOrganizations] = useState<Organization[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)

  const load = useCallback(async () => {
    try {
      setOrganizations((await api("")).organizations)
    } catch (err) {
      showError(err)
    } finally {
      setIsLoading(false)
    }
  }, [])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
  useEffect(() => { load() }, [load])

  const selected = organizations.find((o) => o.id === selectedId) ?? organizations[0]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Organizations</h1>
          <p className="text-muted-foreground mt-2">Work together with your team</p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(!showCreate)}>
          <Plus className="h-4 w-4 mr-2" />
          New Organization
        </Button>
      </div>

      {showCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create Organization</CardTitle>
          </CardHeader>
          <CardContent>
            <OrganizationForm
              submitLabel="Create"
              onCancel={() => setShowCreate(false)}
              onSubmit={async (values) => {
                const { organization } = await api("", "POST", values)
                toast.success("Organization created")
                setShowCreate(false)
                setSelectedId(organization.id)
                await load()
              }}
            />
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : !selected ? (
        <Card>
          <CardContent>
            <EmptyState
              icon={Building2}
              title="No organizations yet"
              description="Create an organization to collaborate with your team."
            />
          </CardContent>
        </Card>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-[1fr_2fr]">
          <div className="space-y-2">
            {organizations.map((org) => (
              <button
                key={org.id}
                type="button"
                aria-pressed={selected.id === org.id}
                onClick={() => setSelectedId(org.id)}
                className={`w-full rounded-lg border bg-card p-4 text-left transition-colors hover:border-primary ${selected.id === org.id ? "border-primary" : ""}`}
              >
                <span className="block font-medium break-words">{org.name}</span>
                <span className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                  <RoleBadge role={org.role} />
                  <Users className="h-3 w-3" />
                  {org._count.members}
                </span>
              </button>
            ))}
          </div>
          <OrganizationDetails key={selected.id} org={selected} userId={userId} onChange={load} />
        </div>
      )}
    </div>
  )
}

const RoleBadge = ({ role }: { role: string }) => (
  <Badge variant={role === "owner" ? "default" : "secondary"} className="text-xs capitalize">{role}</Badge>
)

function OrganizationForm({ initial, submitLabel, onSubmit, onCancel }: {
  initial?: { name: string; description: string | null }
  submitLabel: string
  onSubmit: (values: { name: string; description: string }) => Promise<void>
  onCancel: () => void
}) {
  const [name, setName] = useState(initial?.name ?? "")
  const [description, setDescription] = useState(initial?.description ?? "")
  const [isSaving, setIsSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsSaving(true)
    try {
      await onSubmit({ name, description })
    } catch (err) {
      showError(err)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="org-name">Name</Label>
        <Input id="org-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Acme Inc." minLength={2} maxLength={255} required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="org-desc">Description (optional)</Label>
        <Input id="org-desc" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What does your organization do?" maxLength={1000} />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={isSaving}>{submitLabel}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}

function RoleSelect({ value, onChange, label, disabled }: {
  value: string
  onChange: (role: string) => void
  label: string
  disabled?: boolean
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger className="w-[110px] capitalize" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {INVITE_ROLES.map((role) => (
          <SelectItem key={role} value={role} className="capitalize">{role}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function OrganizationDetails({ org, userId, onChange }: { org: Organization; userId: string; onChange: () => Promise<void> }) {
  const [members, setMembers] = useState<OrgMember[]>([])
  const [invitations, setInvitations] = useState<Invitation[]>([])
  const [email, setEmail] = useState("")
  const [role, setRole] = useState<string>("viewer")
  const [isBusy, setIsBusy] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [removing, setRemoving] = useState<OrgMember | null>(null)

  const isOwner = org.role === "owner"

  const load = useCallback(async () => {
    try {
      const data = await api(`/${org.id}/members`)
      setMembers(data.members)
      setInvitations(data.invitations)
    } catch (err) {
      showError(err)
    }
  }, [org.id])

  // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the request, not during the effect
  useEffect(() => { load() }, [load])

  /** Runs one change, then shows the result and the fresh lists. */
  const run = async (message: string, change: () => Promise<unknown>) => {
    setIsBusy(true)
    try {
      await change()
      toast.success(message)
      return true
    } catch (err) {
      showError(err)
      return false
    } finally {
      setIsBusy(false)
    }
  }

  const invite = async (inviteEmail: string, inviteRole: string) => {
    const ok = await run(`Invitation sent to ${inviteEmail}`, () =>
      api(`/${org.id}/invitations`, "POST", { email: inviteEmail, role: inviteRole }))
    if (ok) await load()
    return ok
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (await invite(email, role)) setEmail("")
  }

  const handleRemove = async (member: OrgMember) => {
    setRemoving(null)
    const isMe = member.user.id === userId
    const ok = await run(isMe ? "You left the organization" : "Member removed", () =>
      api(`/${org.id}/members`, "DELETE", { userId: member.user.id }))
    if (!ok) return
    if (!isMe) await load()
    await onChange()
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1.5">
            <CardTitle className="text-base break-words">{org.name}</CardTitle>
            {org.description && <CardDescription>{org.description}</CardDescription>}
          </div>
          {hasOrgRole(org.role, "editor") && !isEditing && (
            <Button size="sm" variant="outline" onClick={() => setIsEditing(true)}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {isEditing && (
          <OrganizationForm
            initial={org}
            submitLabel="Save"
            onCancel={() => setIsEditing(false)}
            onSubmit={async (values) => {
              await api(`/${org.id}`, "PATCH", values)
              toast.success("Organization saved")
              setIsEditing(false)
              await onChange()
            }}
          />
        )}

        {isOwner && (
          <form onSubmit={handleInvite} className="space-y-2">
            <Label htmlFor="invite-email">Invite someone by email</Label>
            <div className="flex flex-wrap gap-2">
              <Input
                id="invite-email"
                type="email"
                className="min-w-[180px] flex-1"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                required
              />
              <RoleSelect value={role} onChange={setRole} label="Role for the invitation" />
              <Button type="submit" disabled={isBusy}>
                <Send className="mr-2 h-4 w-4" />
                Invite
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Viewers see the organization. Editors can also change its name and description.
            </p>
          </form>
        )}

        <section className="space-y-3">
          <h2 className="text-sm font-medium">Members</h2>
          <ul className="divide-y rounded-lg border">
            {members.map((m) => {
              const isMe = m.user.id === userId
              return (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{m.user.name || m.user.email}{isMe && " (you)"}</p>
                    <p className="truncate text-xs text-muted-foreground">{m.user.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isOwner && m.role !== "owner" ? (
                      <RoleSelect
                        value={m.role}
                        label={`Role of ${m.user.email}`}
                        disabled={isBusy}
                        onChange={async (newRole) => {
                          await run("Role changed", () => api(`/${org.id}/members`, "PATCH", { userId: m.user.id, role: newRole }))
                          await load()
                        }}
                      />
                    ) : (
                      <RoleBadge role={m.role} />
                    )}
                    {m.role !== "owner" && (isOwner || isMe) && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="text-destructive hover:text-destructive"
                        disabled={isBusy}
                        onClick={() => setRemoving(m)}
                        aria-label={isMe ? "Leave organization" : `Remove ${m.user.email}`}
                      >
                        {isMe ? <LogOut className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                      </Button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        {invitations.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium">Pending invitations</h2>
            <ul className="divide-y rounded-lg border">
              {invitations.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{i.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(i.expiresAt) < new Date() ? "Expired" : "Expires"} {formatDate(i.expiresAt)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <RoleBadge role={i.role} />
                    <Button size="sm" variant="outline" disabled={isBusy} onClick={() => invite(i.email, i.role)}>Resend</Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive hover:text-destructive"
                      disabled={isBusy}
                      aria-label={`Cancel invitation for ${i.email}`}
                      onClick={async () => {
                        await run("Invitation cancelled", () => api(`/${org.id}/invitations`, "DELETE", { invitationId: i.id }))
                        await load()
                      }}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </CardContent>

      <AlertDialog open={!!removing} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {removing?.user.id === userId ? `Leave ${org.name}?` : `Remove ${removing?.user.name || removing?.user.email}?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              Access to this organization ends right away. The account itself and its subscription are not changed. A new invitation is needed to come back.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => removing && handleRemove(removing)}>
              {removing?.user.id === userId ? "Leave" : "Remove"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
