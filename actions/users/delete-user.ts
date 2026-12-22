'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth-helpers';
import { canAssignRole, isSuperAdmin } from '@/lib/permissions';

export async function deleteUser(id: string) {
  // Check permission to delete users
  const session = await requirePermission("user", "delete");

  if (!id) {
    return { error: 'User ID is required' };
  }

  try {
    // Check if user exists
    const existingUser = await db.user.findUnique({
      where: { id },
    });

    if (!existingUser) {
      return { error: 'User not found' };
    }

    // Cannot delete a user whose role holds more access than yours (Super Admin included)
    if (!(await canAssignRole(session.user.id, existingUser.roleId))) {
      return { error: 'Forbidden: You cannot delete a user with more access than your own' };
    }

    // The last Super Admin can never be deleted
    if (await isSuperAdmin(id)) {
      const superAdmins = await db.user.count({
        where: { isAdmin: true, role: { name: 'Super Admin' } },
      });
      if (superAdmins <= 1) {
        return { error: 'Cannot delete the last Super Admin' };
      }
    }

    // Prevent deleting the currently logged-in user
    if (session.user.id === id) {
      return { error: 'You cannot delete your own account' };
    }

    // Delete user (this will cascade delete sessions and accounts due to schema)
    await db.user.delete({
      where: { id },
    });

    return { success: 'User deleted successfully' };
  } catch (error: unknown) {
    console.error(error);
    return { error: 'Failed to delete user: ' + String(error) };
  }
}
