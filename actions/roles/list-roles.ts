"use server";

import { db as prisma } from "@/lib/db";
import { checkPermission, requirePermission } from "@/lib/auth-helpers";

export async function listRoles() {
  // Check permission to read roles
  await requirePermission("role", "read");

  try {
    const roles = await prisma.role.findMany({
      orderBy: {
        name: "asc",
      },
      include: {
        rolePermissions: {
          include: {
            permission: true,
          },
        },
      },
    });

    return { success: true, roles };
  } catch (error: unknown) {
    console.error(error);
    return {
      error: "Failed to fetch roles",
      roles: [],
    };
  }
}

/** Role names for the filter and the forms of the users pages. Needs no role:read, and never redirects. */
export async function listRoleNames() {
  if (!(await checkPermission("user", "read")) && !(await checkPermission("role", "read"))) {
    return { error: "You cannot see the roles", roles: [] };
  }

  try {
    const roles = await prisma.role.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, description: true },
    });
    return { roles };
  } catch (error: unknown) {
    console.error(error);
    return { error: "Failed to fetch roles", roles: [] };
  }
}
