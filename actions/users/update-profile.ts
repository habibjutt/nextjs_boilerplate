'use server';

import { db } from '@/lib/db';
import { getSession } from '@/lib/auth-helpers';
import { revalidatePath } from 'next/cache';
import { profileSchema } from '@/lib/profile-schema';

export async function updateProfile(formData: FormData) {
  const session = await getSession();
  
  if (!session?.user) {
    return { error: 'Not authenticated' };
  }

  try {
    const parsed = profileSchema.safeParse({
      name: formData.get('name'),
      phone: formData.get('phone'),
    });
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? 'Invalid profile data' };
    }
    const { name, phone } = parsed.data;

    // Phone is optional, so it can be empty
    const phoneValue = phone || null;

    // Email changes are handled via /api/user/email-change for security
    await db.user.update({
      where: { id: session.user.id },
      data: { 
        name,
        phone: phoneValue,
      },
    });

    revalidatePath('/profile');
    
    return { success: true, message: 'Profile updated successfully' };
  } catch (error: unknown) {
    console.error('Failed to update profile:', error);
    return { error: 'Failed to update profile' };
  }
}
