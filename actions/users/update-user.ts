'use server';

import { db } from '@/lib/db';
import { requirePermission } from '@/lib/auth-helpers';
import { hashPassword } from 'better-auth/crypto';
import { isAllowedPassword, PASSWORD_RULE } from '@/lib/password-policy';
import { canAssignRole, isLastSuperAdmin } from '@/lib/permissions';
import { auditLogger, AuditEventType } from '@/lib/security/audit-logger';

interface UpdateAdminInput {
  id: string;
  name: string;
  email: string;
  phone?: string;
  emailVerified?: boolean;
  password?: string;
  role?: string;
  isAdmin?: boolean;
}

export async function updateAdmin(data: UpdateAdminInput) {
  // Check permission to update admins
  const session = await requirePermission("user", "update");

  const { id, name, phone, emailVerified, password, role, isAdmin } = data;
  const email = data.email?.trim().toLowerCase(); // Better Auth looks up the lowercase address at login

  // Validate required fields
  if (!id || !name || !email) {
    return { error: 'ID, name, and email are required' };
  }

  // Before anything is saved
  if (password && password.trim() !== '' && !isAllowedPassword(password)) {
    return { error: PASSWORD_RULE };
  }

  try {
    // Check if admin exists
    const existingAdmin = await db.user.findUnique({
      where: { id },
    });

    if (!existingAdmin) {
      return { error: 'Admin not found' };
    }

    // Privilege-escalation guards (see lib/permissions.ts)
    // Changing the email or password of someone with more access than your own would take over their account
    if (id !== session.user.id && !(await canAssignRole(session.user.id, existingAdmin.roleId))) {
      auditLogger.logSecurity(
        AuditEventType.USER_DATA_ACCESS_ATTEMPT,
        `User ${session.user.id} attempted to update user ${id} without permission`,
        { userId: session.user.id, metadata: { targetUserId: id } }
      );
      return { error: 'Forbidden: You cannot edit a user with more access than your own' };
    }

    const newRoleId = role === undefined ? existingAdmin.roleId : role && role !== 'user' ? role : null;
    const roleChanged = newRoleId !== existingAdmin.roleId;
    const adminChanged = isAdmin !== undefined && isAdmin !== existingAdmin.isAdmin;
    if ((roleChanged || adminChanged) && !(await canAssignRole(session.user.id, newRoleId))) {
      auditLogger.logSecurity(
        AuditEventType.USER_DATA_ACCESS_ATTEMPT,
        `User ${session.user.id} attempted to assign role/admin rights they do not hold to user ${id}`,
        { userId: session.user.id, metadata: { targetUserId: id, roleId: newRoleId } }
      );
      return { error: 'Forbidden: You cannot grant a role with more access than your own' };
    }

    if ((roleChanged || isAdmin === false) && (await isLastSuperAdmin(id))) {
      return { error: 'The last Super Admin must keep admin access and the Super Admin role' };
    }

    // Check if email is already used by another admin
    const duplicateAdmin = await db.user.findFirst({
      where: {
        AND: [
          { id: { not: id } },
          { email },
        ],
      },
    });

    if (duplicateAdmin) {
      return { error: 'An admin with this email already exists' };
    }

    // Prepare update data
    const updateData: Record<string, string | boolean | null | undefined> = {
      name,
      email,
      phone: phone === undefined ? existingAdmin.phone : phone || null, // empty text removes the number
      emailVerified: emailVerified ?? existingAdmin.emailVerified,
    };

    // Update role if provided
    if (role !== undefined) {
      updateData.roleId = role && role !== 'user' ? role : null;
    }

    // Update isAdmin if provided
    if (isAdmin !== undefined) {
      updateData.isAdmin = isAdmin;
    }

    // Update admin
    const admin = await db.user.update({
      where: { id },
      data: updateData,
    });

    // Sessions keep their old rights for up to 7 days, so end them when the login, the rights or the email change.
    // An admin editing their own record keeps the session they are using.
    const revokeSessions = () =>
      db.session.deleteMany({
        where: { userId: id, ...(id === session.user.id ? { NOT: { token: session.session.token } } : {}) },
      });
    if (roleChanged || adminChanged || email !== existingAdmin.email) await revokeSessions();

    // Update password if provided using better-auth password hashing
    if (password && password.trim() !== '') {
      try {
        // Use better-auth's hashPassword to properly hash the password
        const hashedPassword = await hashPassword(password);

        // Find or create the password account
        const account = await db.account.findFirst({
          where: {
            userId: id,
            providerId: 'credential',
          },
        });

        if (account) {
          await db.account.update({
            where: { id: account.id },
            data: { password: hashedPassword },
          });
        } else {
          await db.account.create({
            data: {
              userId: id,
              accountId: id, // Better Auth only signs in a credential account whose accountId is the user id
              providerId: 'credential',
              password: hashedPassword,
            },
          });
        }
        await revokeSessions();
      } catch (error) {
        console.error('Error updating password:', error);
        return { error: 'Failed to update password' };
      }
    }

    return { success: 'Admin updated successfully', admin };
  } catch (error: unknown) {
    console.error(error);
    return { error: 'Failed to update admin' };
  }
}
