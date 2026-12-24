import { z } from "zod";

// No server imports here: used by the API routes and by the client component.
// viewer: sees the organization and its members
// editor: can also change the name and description
// owner:  can also invite people, change roles and remove members

export const INVITE_ROLES = ["editor", "viewer"] as const; // ownership is never given by invitation
export type OrgRole = "owner" | (typeof INVITE_ROLES)[number];

const RANK = new Map<string, number>([["viewer", 0], ["editor", 1], ["owner", 2]]);

/** True when `role` is at least `min`. A role we do not know has no rights. */
export const hasOrgRole = (role: string, min: OrgRole) => (RANK.get(role) ?? -1) >= RANK.get(min)!;

export const inviteRoleSchema = z.enum(INVITE_ROLES, "Role must be editor or viewer");

export const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email address")),
  role: inviteRoleSchema,
});

export const orgSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(255, "Name must be less than 255 characters"),
  description: z.string().trim().max(1000, "Description must be less than 1000 characters").optional(),
});
