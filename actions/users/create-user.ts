'use server';
import { db as prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth-helpers';
import { hashPassword } from 'better-auth/crypto';
import { isAllowedPassword, PASSWORD_RULE } from '@/lib/password-policy';
import { canAssignRole } from '@/lib/permissions';

interface CreateAdminInput {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role?: string;
  isAdmin?: boolean;
}

export async function createAdmin(data: CreateAdminInput) {
  // Check permission to create admins
  const session = await requirePermission("user", "create");

  const { name, phone, password, role = 'user', isAdmin = false } = data;
  const email = data.email?.trim().toLowerCase();

  // Validate required fields
  if (!name || !email || !password) {
    return { error: 'Name, email, and password are required' };
  }

  if (!isAllowedPassword(password)) {
    return { error: PASSWORD_RULE };
  }

  const roleId = role && role !== 'user' ? role : null;
  if (!(await canAssignRole(session.user.id, roleId))) {
    return { error: 'Forbidden: You cannot grant a role with more access than your own' };
  }

  try {
    // Check if user with this email already exists
    const existingUser = await prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      return { error: 'A user with this email already exists' };
    }

    // Hash the password using better-auth's password hashing
    const hashedPassword = await hashPassword(password);

    // Create the user directly in the database with emailVerified: true
    // This bypasses the email verification flow for admin-created users
    const user = await prisma.user.create({
      data: {
        name,
        email,
        phone: phone || null,
        emailVerified: true, // Admin-created users are pre-verified
        roleId,
        isAdmin,
      },
    });

    // Create the credential account for password login
    await prisma.account.create({
      data: {
        userId: user.id,
        accountId: user.id, // Better Auth only signs in a credential account whose accountId is the user id
        providerId: 'credential',
        password: hashedPassword,
      },
    });

    return { success: 'User created successfully', adminId: user.id };
  } catch (error: unknown) {
    console.error(error);
    return { error: 'Failed to create user' };
  }
}
