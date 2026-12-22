'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/prisma';
import { requirePermission } from '@/lib/auth-helpers';
import { CONTACT_STATUSES } from '@/lib/contact-status';

export async function updateContactStatus(id: string, status: string) {
  await requirePermission('contact', 'update');
  if (!(CONTACT_STATUSES as readonly string[]).includes(status)) return;

  await prisma.contactSubmission.update({ where: { id }, data: { status } });
  revalidatePath('/enquiries');
  revalidatePath('/dashboard');
}
