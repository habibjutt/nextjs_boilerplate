'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth-helpers';
import { canAssignRole, isSuperAdmin } from '@/lib/permissions';
import { closeBilling, erasePersonalData } from '@/lib/privacy';
import { auditLogger, AuditEventType } from '@/lib/security/audit-logger';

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

    // The role of the target may not hold more access than the actor has (this covers Super Admin)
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

    // Deleting an owner deletes the organization, also for its other members
    const organizations = await db.organization.findMany({
      where: { ownerId: id, members: { some: { userId: { not: id } } } },
      select: { name: true },
    });
    if (organizations.length > 0) {
      const names = organizations.map((o) => `"${o.name}"`).join(', ');
      return { error: `This user owns ${names} with other members. The owner must remove them first` };
    }

    // Stop Stripe first. If that fails the user stays, or Stripe would keep charging someone we no longer know
    try {
      await closeBilling(id);
    } catch (error) {
      console.error('Could not cancel the Stripe subscription before deletion:', error);
      return { error: 'Could not cancel the subscription in Stripe, so the user was not deleted. Please try again' };
    }

    // Blog posts stay online under the admin who deletes. The rest of the user's rows go with the user (cascade)
    const [posts] = await db.$transaction([
      db.blog.updateMany({ where: { authorId: id }, data: { authorId: session.user.id } }),
      db.user.delete({ where: { id } }),
    ]);

    await erasePersonalData(existingUser);
    auditLogger.logSecurity(AuditEventType.ACCOUNT_DELETED, 'User deleted by an administrator', {
      userId: session.user.id,
      metadata: { targetUserId: id, movedPosts: posts.count },
    });

    return { success: 'User deleted successfully' };
  } catch (error: unknown) {
    console.error(error);
    return { error: 'Failed to delete user' };
  }
}
